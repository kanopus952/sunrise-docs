import { RevisionStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canEdit } from "@/lib/rbac";

const schema = z.object({
  locale: z.string().optional(),
  revisionId: z.number().optional()
});

type Props = {
  params: Promise<{ id: string }>;
};

export async function POST(request: Request, { params }: Props) {
  const user = await getCurrentUser();
  if (!user || !canEdit(user.roleNames)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await params;
  const pageId = Number(id);
  const body = await request.json().catch(() => ({}));
  const parsed = schema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const localeCode = parsed.data.locale ?? "ru";

  const result = await prisma.$transaction(async (tx) => {
    const locale = await tx.pageLocale.findUnique({
      where: {
        pageId_locale: {
          pageId,
          locale: localeCode
        }
      },
      include: {
        revisions: {
          orderBy: { editedAt: "desc" }
        }
      }
    });

    if (!locale) {
      throw new Error("LOCALE_NOT_FOUND");
    }

    const revision =
      (parsed.data.revisionId
        ? await tx.pageRevision.findUnique({ where: { id: parsed.data.revisionId } })
        : locale.revisions[0]) ?? null;

    if (!revision) {
      throw new Error("REVISION_NOT_FOUND");
    }

    await tx.pageRevision.update({
      where: { id: revision.id },
      data: { status: RevisionStatus.published }
    });

    await tx.pageLocale.update({
      where: { id: locale.id },
      data: { currentRevisionId: revision.id }
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "page.publish",
        entityType: "page",
        entityId: String(pageId),
        payload: {
          locale: localeCode,
          revisionId: revision.id
        }
      }
    });

    return { revisionId: revision.id };
  });

  return NextResponse.json(result);
}