import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { canEdit } from "@/lib/rbac";

type Props = {
  params: Promise<{ id: string; revisionId: string }>;
};

export async function POST(_: Request, { params }: Props) {
  const user = await getCurrentUser();
  if (!user || !canEdit(user.roleNames)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id, revisionId } = await params;
  const pageId = Number(id);
  const targetRevisionId = Number(revisionId);

  const result = await prisma.$transaction(async (tx) => {
    const revision = await tx.pageRevision.findUnique({
      where: { id: targetRevisionId },
      include: { pageLocale: true }
    });

    if (!revision || revision.pageLocale.pageId !== pageId) {
      throw new Error("REVISION_NOT_FOUND");
    }

    await tx.pageLocale.update({
      where: { id: revision.pageLocaleId },
      data: { currentRevisionId: revision.id }
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        action: "page.restore_revision",
        entityType: "page",
        entityId: String(pageId),
        payload: { revisionId: revision.id }
      }
    });

    return { ok: true };
  });

  return NextResponse.json(result);
}