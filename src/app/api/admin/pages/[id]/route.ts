import { ContentFormat, RevisionStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { renderSourceToHtml } from "@/lib/content/render";
import { prisma } from "@/lib/db";
import { canEdit, canManageUsers } from "@/lib/rbac";

const updateSchema = z.object({
  locale: z.string().min(2).max(10),
  title: z.string().min(1),
  seoTitle: z.string().optional().default(""),
  seoDescription: z.string().optional().default(""),
  format: z.nativeEnum(ContentFormat),
  sourceRaw: z.string(),
  status: z.nativeEnum(RevisionStatus).optional().default(RevisionStatus.draft),
  comment: z.string().optional().default("")
});

type Props = {
  params: Promise<{ id: string }>;
};

export async function GET(_: Request, { params }: Props) {
  const user = await getCurrentUser();
  if (!user || !canEdit(user.roleNames)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const pageId = Number(id);

  const page = await prisma.page.findUnique({
    where: { id: pageId },
    include: {
      locales: {
        include: {
          currentRevision: true,
          revisions: {
            include: {
              editedBy: {
                select: { name: true, email: true }
              }
            },
            orderBy: { editedAt: "desc" }
          }
        }
      }
    }
  });

  if (!page) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return NextResponse.json({ page });
}

export async function PATCH(request: Request, { params }: Props) {
  const user = await getCurrentUser();
  if (!user || !canEdit(user.roleNames)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const pageId = Number(id);

  const body = await request.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload", details: parsed.error.flatten() }, { status: 400 });
  }

  const payload = parsed.data;
  const rendered = renderSourceToHtml(payload.format, payload.sourceRaw);

  const result = await prisma.$transaction(async (tx) => {
    const page = await tx.page.findUnique({ where: { id: pageId } });
    if (!page) {
      throw new Error("PAGE_NOT_FOUND");
    }

    const locale = await tx.pageLocale.upsert({
      where: {
        pageId_locale: {
          pageId,
          locale: payload.locale
        }
      },
      update: {
        title: payload.title,
        seoTitle: payload.seoTitle,
        seoDescription: payload.seoDescription
      },
      create: {
        pageId,
        locale: payload.locale,
        title: payload.title,
        slug: page.path,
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
        action: "page.update",
        entityType: "page",
        entityId: String(pageId),
        payload: {
          locale: payload.locale,
          revisionId: revision.id
        }
      }
    });

    return { pageId, revisionId: revision.id };
  });

  return NextResponse.json(result);
}

export async function DELETE(_: Request, { params }: Props) {
  const user = await getCurrentUser();
  if (!user || !canManageUsers(user.roleNames)) {
    return NextResponse.json({ error: "Only admin can delete pages" }, { status: 403 });
  }

  const { id } = await params;
  const pageId = Number(id);

  await prisma.$transaction(async (tx) => {
    await tx.page.delete({ where: { id: pageId } });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "page.delete",
        entityType: "page",
        entityId: String(pageId)
      }
    });
  });

  return NextResponse.json({ ok: true });
}