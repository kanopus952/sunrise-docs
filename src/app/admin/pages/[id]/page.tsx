import { notFound } from "next/navigation";
import { AdminPageEditor } from "@/components/admin-page-editor";
import { prisma } from "@/lib/db";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function AdminPageEdit({ params }: Props) {
  const { id } = await params;
  const pageId = Number(id);

  const page = await prisma.page.findUnique({
    where: { id: pageId },
    include: {
      locales: {
        include: {
          currentRevision: true,
          revisions: {
            orderBy: { editedAt: "desc" },
            include: {
              editedBy: {
                select: {
                  name: true
                }
              }
            },
            take: 20
          }
        }
      }
    }
  });

  if (!page) {
    notFound();
  }

  const locale = page.locales[0];
  const current = locale?.currentRevision ?? locale?.revisions[0];

  return (
    <section className="space-y-4">
      <h1 className="font-title text-2xl text-amber-200">Edit page</h1>
      <AdminPageEditor
        mode="edit"
        data={{
          id: page.id,
          path: page.path,
          locale: locale?.locale ?? "ru",
          title: locale?.title ?? "",
          seoTitle: locale?.seoTitle ?? "",
          seoDescription: locale?.seoDescription ?? "",
          format: current?.format ?? "markdown",
          sourceRaw: current?.sourceRaw ?? "",
          status: current?.status ?? "draft"
        }}
        revisions={(locale?.revisions ?? []).map((revision) => ({
          id: revision.id,
          format: revision.format,
          status: revision.status,
          editedAt: revision.editedAt.toISOString(),
          comment: revision.comment,
          editorName: revision.editedBy?.name ?? null
        }))}
      />
    </section>
  );
}