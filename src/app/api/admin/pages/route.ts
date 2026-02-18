import { ContentFormat, RevisionStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { renderSourceToHtml } from "@/lib/content/render";
import { prisma } from "@/lib/db";
import { canEdit } from "@/lib/rbac";
import { normalizePath } from "@/lib/site";

const createSchema = z.object({
  path: z.string().min(1),
  locale: z.string().min(2).max(10),
  title: z.string().min(1),
  seoTitle: z.string().optional().default(""),
  seoDescription: z.string().optional().default(""),
  format: z.nativeEnum(ContentFormat),
  sourceRaw: z.string(),
  status: z.nativeEnum(RevisionStatus).optional().default(RevisionStatus.draft),
  comment: z.string().optional().default("")
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !canEdit(user.roleNames)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const pages = await prisma.page.findMany({
    orderBy: [{ updatedAt: "desc" }],
    include: {
      locales: {
        include: {
          currentRevision: true
        }
      }
    },
    take: 500
  });

  return NextResponse.json({ pages });
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || !canEdit(user.roleNames)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const payload = parsed.data;
  const path = normalizePath(payload.path);

  const site =
    (await prisma.site.findFirst({ where: { isCanonical: true } })) ??
    (await prisma.site.findFirst());

  if (!site) {
    return NextResponse.json({ error: "No site configured" }, { status: 500 });
  }

  const rendered = renderSourceToHtml(payload.format, payload.sourceRaw);

  const result = await prisma.$transaction(async (tx) => {
    const page = await tx.page.upsert({
      where: {
        siteId_path: {
          siteId: site.id,
          path
        }
      },
      update: {},
      create: {
        siteId: site.id,
        path,
        isLegacy404: false
      }
    });

    const locale = await tx.pageLocale.upsert({
      where: {
        pageId_locale: {
          pageId: page.id,
          locale: payload.locale
        }
      },
      update: {
        title: payload.title,
        slug: path,
        seoTitle: payload.seoTitle,
        seoDescription: payload.seoDescription
      },
      create: {
        pageId: page.id,
        locale: payload.locale,
        title: payload.title,
        slug: path,
        seoTitle: payload.seoTitle,
        seoDescription: payload.seoDescription
      }
    });

    const revision = await tx.pageRevision.create({
      data: {
        pageLocaleId: locale.id,
        format: payload.format,
        sourceRaw: payload.sourceRaw,
        renderedHtml: rendered.renderedHtml,
        renderedText: rendered.renderedText,
        status: payload.status,
        comment: payload.comment,
        editedById: user.id
      }
    });

    await tx.pageLocale.update({
      where: { id: locale.id },
      data: {
        currentRevisionId: revision.id
      }
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "page.create",
        entityType: "page",
        entityId: String(page.id),
        payload: {
          path,
          locale: payload.locale,
          revisionId: revision.id
        }
      }
    });

    return { pageId: page.id, revisionId: revision.id };
  });

  return NextResponse.json(result, { status: 201 });
}