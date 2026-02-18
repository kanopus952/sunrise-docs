import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { SearchBox } from "@/components/search-box";
import { listSidebarPages, resolvePage } from "@/lib/pages";
import { hostFromRequestHeaders, normalizePath } from "@/lib/site";

type Props = {
  params: Promise<{ slug?: string[] }>;
};

function buildPath(slug?: string[]) {
  if (!slug || slug.length === 0) {
    return "/";
  }
  return normalizePath(`/${slug.join("/")}`);
}

function humanSegment(value: string) {
  return value
    .replace(/-/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const path = buildPath(slug);
  const requestHeaders = await headers();
  const host = hostFromRequestHeaders(requestHeaders);

  const resolved = await resolvePage({ host, path, locale: "ru" });
  if (!resolved || !resolved.page || !resolved.locale || !resolved.revision || resolved.page.isLegacy404) {
    return {
      title: "404 | Sunrise Network Team Wiki"
    };
  }

  const title = resolved.locale.seoTitle || resolved.locale.title;
  const description = resolved.locale.seoDescription || "";
  const canonical = `https://${resolved.site.host}${resolved.page.path}`;

  return {
    title: `${title} | Sunrise Network Team Wiki`,
    description,
    alternates: {
      canonical
    },
    openGraph: {
      title,
      description,
      url: canonical,
      type: "article"
    }
  };
}

export default async function CatchAllPage({ params }: Props) {
  const { slug } = await params;
  const path = buildPath(slug);
  const requestHeaders = await headers();
  const host = hostFromRequestHeaders(requestHeaders);

  const resolved = await resolvePage({ host, path, locale: "ru" });

  if (!resolved) {
    notFound();
  }

  if (resolved.redirect) {
    permanentRedirect(resolved.redirect.toPath);
  }

  if (!resolved.page || !resolved.locale || !resolved.revision || resolved.page.isLegacy404) {
    notFound();
  }

  const sidebarPages = await listSidebarPages(resolved.site.id, resolved.locale.locale);
  const segments = resolved.page.path.split("/").filter(Boolean);

  return (
    <div className="page-shell">
      <aside className="sidebar">
        <Link href="/development" className="mb-4 block font-title text-lg text-amber-200">
          Sunrise Wiki
        </Link>

        <SearchBox />

        <div className="mt-4 space-y-1">
          {sidebarPages.map((item) => {
            const itemLocale = item.locales[0];
            const active = item.path === resolved.page?.path;

            return (
              <Link
                key={item.id}
                href={item.path}
                className={`block rounded-md px-3 py-2 text-sm transition ${
                  active
                    ? "border border-amber-200/40 bg-amber-200/10 text-amber-200"
                    : "border border-transparent text-slate-200 hover:border-amber-200/20 hover:bg-slate-900/40"
                }`}
              >
                {itemLocale?.title ?? item.path}
              </Link>
            );
          })}
        </div>
      </aside>

      <main className="main">
        <nav className="breadcrumbs" aria-label="breadcrumbs">
          <Link href="/">home</Link>
          {segments.map((segment, index) => {
            const href = `/${segments.slice(0, index + 1).join("/")}`;
            const isLast = index === segments.length - 1;

            return (
              <span key={href}>
                <span className="mx-1">/</span>
                {isLast ? (
                  <span>{resolved.locale?.title || humanSegment(segment)}</span>
                ) : (
                  <Link href={href}>{humanSegment(segment)}</Link>
                )}
              </span>
            );
          })}
        </nav>

        <article className="docs-card overflow-hidden">
          <header className="border-b border-slate-700/80 px-5 py-4">
            <h1 className="font-title text-2xl text-amber-200">{resolved.locale.title}</h1>
            <p className="mt-2 text-xs text-slate-400">
              {resolved.page.path} · обновлено {new Date(resolved.revision.editedAt).toLocaleString("ru-RU")}
            </p>
          </header>
          <div className="docs-content" dangerouslySetInnerHTML={{ __html: resolved.revision.renderedHtml }} />
        </article>
      </main>
    </div>
  );
}