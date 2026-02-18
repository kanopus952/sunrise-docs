import Link from "next/link";
import { prisma } from "@/lib/db";

export default async function AdminDashboardPage() {
  const [pagesCount, publishedCount, draftCount, usersCount] = await Promise.all([
    prisma.page.count(),
    prisma.pageRevision.count({ where: { status: "published" } }),
    prisma.pageRevision.count({ where: { status: "draft" } }),
    prisma.user.count()
  ]);

  return (
    <section className="space-y-4">
      <h1 className="font-title text-2xl text-amber-200">Dashboard</h1>
      <div className="grid gap-3 md:grid-cols-4">
        <div className="docs-card p-4">
          <p className="text-xs text-slate-400">Pages</p>
          <p className="text-2xl font-semibold">{pagesCount}</p>
        </div>
        <div className="docs-card p-4">
          <p className="text-xs text-slate-400">Published revisions</p>
          <p className="text-2xl font-semibold">{publishedCount}</p>
        </div>
        <div className="docs-card p-4">
          <p className="text-xs text-slate-400">Draft revisions</p>
          <p className="text-2xl font-semibold">{draftCount}</p>
        </div>
        <div className="docs-card p-4">
          <p className="text-xs text-slate-400">Users</p>
          <p className="text-2xl font-semibold">{usersCount}</p>
        </div>
      </div>

      <div className="docs-card p-4">
        <p className="text-sm text-slate-300">1к1 baseline: после миграции создайте backup commit и тег.</p>
        <Link href="/admin/pages" className="mt-3 inline-flex rounded-lg border border-amber-200/35 px-3 py-2 text-sm">
          Перейти к страницам
        </Link>
      </div>
    </section>
  );
}