import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/logout-button";
import { getCurrentUser } from "@/lib/auth";
import { canViewAdmin } from "@/lib/rbac";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();

  if (!user || !canViewAdmin(user.roleNames)) {
    redirect("/admin/login");
  }

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar space-y-4">
        <div>
          <p className="font-title text-sm text-amber-200">Sunrise CMS</p>
          <p className="text-xs text-slate-400">{user.email}</p>
        </div>

        <nav className="space-y-2 text-sm">
          <Link className="block rounded-lg border border-slate-700 px-3 py-2 hover:border-amber-300/50" href="/admin">
            Dashboard
          </Link>
          <Link
            className="block rounded-lg border border-slate-700 px-3 py-2 hover:border-amber-300/50"
            href="/admin/pages"
          >
            Pages
          </Link>
          <Link
            className="block rounded-lg border border-slate-700 px-3 py-2 hover:border-amber-300/50"
            href="/development"
          >
            Open site
          </Link>
        </nav>

        <LogoutButton />
      </aside>

      <main className="admin-main">{children}</main>
    </div>
  );
}