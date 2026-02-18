import { RevisionStatus } from "@prisma/client";
import { prisma } from "@/lib/db";
import { normalizePath } from "@/lib/site";

type ResolvePageInput = {
  host: string;
  path: string;
  locale?: string;
};

export async function resolveSite(host: string) {
  const byHost = await prisma.site.findUnique({ where: { host } });
  if (byHost) {
    return byHost;
  }

  return prisma.site.findFirst({ where: { isCanonical: true } });
}

export async function resolvePage({ host, path, locale = "ru" }: ResolvePageInput) {
  const site = await resolveSite(host);
  if (!site) {
    return null;
  }

  const normalizedPath = normalizePath(path);

  const redirect = await prisma.redirect.findFirst({
    where: {
      siteId: site.id,
      fromPath: normalizedPath,
      active: true
    }
  });

  if (redirect) {
    return {
      site,
      redirect,
      page: null,
      locale: null,
      revision: null
    };
  }

  const page = await prisma.page.findUnique({
    where: {
      siteId_path: {
        siteId: site.id,
        path: normalizedPath
      }
    },
    include: {
      locales: {
        where: { locale },
        include: {
          currentRevision: true,
          revisions: {
            where: { status: RevisionStatus.published },
            orderBy: { editedAt: "desc" },
            take: 1
          }
        }
      }
    }
  });

  if (!page) {
    return {
      site,
      redirect: null,
      page: null,
      locale: null,
      revision: null
    };
  }

  let localeEntity = page.locales[0] ?? null;
  if (!localeEntity) {
    localeEntity = await prisma.pageLocale.findFirst({
      where: { pageId: page.id },
      include: {
        currentRevision: true,
        revisions: {
          where: { status: RevisionStatus.published },
          orderBy: { editedAt: "desc" },
          take: 1
        }
      }
    });
  }

  const revision =
    localeEntity?.currentRevision ??
    localeEntity?.revisions?.[0] ??
    null;

  return {
    site,
    redirect: null,
    page,
    locale: localeEntity,
    revision
  };
}

export async function listSidebarPages(siteId: number, locale = "ru") {
  return prisma.page.findMany({
    where: {
      siteId,
      isLegacy404: false,
      path: {
        startsWith: "/development"
      }
    },
    orderBy: [{ menuOrder: "asc" }, { path: "asc" }],
    include: {
      locales: {
        where: { locale },
        include: {
          currentRevision: true
        }
      }
    }
  });
}