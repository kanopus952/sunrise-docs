import Link from "next/link";
import { prisma } from "@/lib/db";

export default async function AdminPagesPage() {
  const pages = await prisma.page.findMany({
    orderBy: [{ updatedAt: "desc" }],
    include: {
      locales: {
        include: {
          currentRevision: true
        }
      }
    },
    take: 200
  });

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="font-title text-2xl text-amber-200">Pages</h1>
        <Link href="/admin/pages/new" className="btn btn-primary inline-flex">
          + New page
        </Link>
      </div>

      <div className="docs-card overflow-x-auto">
        <table className="w-full min-w-[720px] text-sm">
          <thead>
            <tr className="border-b border-slate-700 text-left text-slate-400">
              <th className="px-3 py-2">Path</th>
              <th className="px-3 py-2">Title</th>
              <th className="px-3 py-2">Locale</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Updated</th>
              <th className="px-3 py-2">Action</th>
            </tr>
          </thead>
          <tbody>
            {pages.map((page) => {
              const locale = page.locales[0];
              return (
                <tr key={page.id} className="border-b border-slate-800/70">
                  <td className="px-3 py-2 text-amber-300">{page.path}</td>
                  <td className="px-3 py-2">{locale?.title ?? "Untitled"}</td>
                  <td className="px-3 py-2">{locale?.locale ?? "-"}</td>
                  <td className="px-3 py-2">{locale?.currentRevision?.status ?? "-"}</td>
                  <td className="px-3 py-2">{new Date(page.updatedAt).toLocaleString("ru-RU")}</td>
                  <td className="px-3 py-2">
                    <div className="flex gap-2">
                      <Link className="btn" href={`/admin/pages/${page.id}`}>
                        Edit
                      </Link>
                      <Link className="btn" href={page.path}>
                        View
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}