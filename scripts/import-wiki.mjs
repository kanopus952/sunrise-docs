import fs from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";
import { load } from "cheerio";
import sanitizeHtml from "sanitize-html";

const prisma = new PrismaClient();

const BASE_URL = process.env.SOURCE_BASE_URL ?? "https://wiki.team.ss14.org";
const START_PATH = process.env.SOURCE_START_PATH ?? "/development";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36";

const assetPrefixAllowList = ["/_assets/", "/images/", "/main/"];

function normalizePath(rawPath) {
  if (!rawPath || rawPath === "/") return "/";
  const clean = rawPath.split("?")[0].split("#")[0];
  const withSlash = clean.startsWith("/") ? clean : `/${clean}`;
  if (withSlash.length > 1 && withSlash.endsWith("/")) {
    return withSlash.slice(0, -1);
  }
  return withSlash;
}

function decodeBase64Json(value) {
  if (!value) return null;
  try {
    const decoded = Buffer.from(value, "base64").toString("utf8");
    return JSON.parse(decoded);
  } catch {
    return null;
  }
}

function sanitizeImportedHtml(input) {
  return sanitizeHtml(input, {
    allowedTags: [
      ...sanitizeHtml.defaults.allowedTags,
      "img",
      "h1",
      "h2",
      "h3",
      "h4",
      "h5",
      "h6",
      "u",
      "s",
      "sup",
      "sub",
      "table",
      "thead",
      "tbody",
      "tr",
      "th",
      "td",
      "figure",
      "figcaption",
      "details",
      "summary",
      "span",
      "section",
      "article",
      "header",
      "footer"
    ],
    allowedAttributes: {
      a: ["href", "name", "target", "rel", "class", "id", "title"],
      img: ["src", "srcset", "alt", "title", "width", "height", "loading", "class"],
      "*": ["class", "id", "style", "aria-*", "data-*", "role"]
    },
    allowedSchemes: ["http", "https", "mailto", "tel"],
    allowedSchemesByTag: {
      img: ["http", "https", "data"]
    },
    allowProtocolRelative: false
  });
}

function extractText(html) {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isDevelopmentLink(value) {
  if (!value) return false;
  if (value.startsWith("/development")) return true;
  if (value.startsWith(`${BASE_URL}/development`)) return true;
  return false;
}

function normalizeDevelopmentLink(value) {
  if (value.startsWith(BASE_URL)) {
    return normalizePath(value.slice(BASE_URL.length));
  }
  return normalizePath(value);
}

function collectAssetLinks($) {
  const assets = new Set();

  $("[href], [src]").each((_, node) => {
    const href = $(node).attr("href") || $(node).attr("src");
    if (!href || !href.startsWith("/")) return;

    if (assetPrefixAllowList.some((prefix) => href.startsWith(prefix))) {
      assets.add(href);
    }
  });

  $("style").each((_, node) => {
    const css = $(node).html() ?? "";
    const matches = css.match(/url\((['\"]?)(\/[^'\")]+)\1\)/g) ?? [];
    for (const raw of matches) {
      const m = raw.match(/url\((['\"]?)(\/[^'\")]+)\1\)/);
      const value = m?.[2];
      if (value && assetPrefixAllowList.some((prefix) => value.startsWith(prefix))) {
        assets.add(value);
      }
    }
  });

  return assets;
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: {
      "user-agent": USER_AGENT,
      "accept-language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7"
    }
  });

  const text = await response.text();
  return {
    ok: response.ok,
    status: response.status,
    text
  };
}

async function mirrorAsset(assetPath) {
  const cleanPath = assetPath.split("?")[0];
  const targetPath = path.join(process.cwd(), "public", cleanPath);

  try {
    await fs.access(targetPath);
    return;
  } catch {
    // continue
  }

  const response = await fetch(`${BASE_URL}${assetPath}`, {
    headers: {
      "user-agent": USER_AGENT,
      "accept-language": "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7"
    }
  });

  if (!response.ok) {
    console.warn(`Asset fetch failed: ${assetPath} (${response.status})`);
    return;
  }

  const data = Buffer.from(await response.arrayBuffer());
  await fs.mkdir(path.dirname(targetPath), { recursive: true });
  await fs.writeFile(targetPath, data);
}

async function importPath(siteId, pathValue, order) {
  const url = `${BASE_URL}${pathValue}`;
  const result = await fetchText(url);
  const $ = load(result.text);

  const titleRaw = $("title").first().text().trim();
  const title = titleRaw.replace(/\s*\|\s*Sunrise Network Team Wiki\s*$/i, "").trim() || pathValue;
  const description = $("meta[name='description']").attr("content") ?? "";

  const pageNode = $("page").first();
  const sidebar = decodeBase64Json(pageNode.attr("sidebar"));
  const toc = decodeBase64Json(pageNode.attr("toc"));

  const contentHtml = $("template[slot='contents']").html() || "";
  const renderedHtml = sanitizeImportedHtml(contentHtml || `<p>Legacy status: ${result.status}</p>`);
  const renderedText = extractText(renderedHtml);

  const page = await prisma.page.upsert({
    where: {
      siteId_path: {
        siteId,
        path: pathValue
      }
    },
    update: {
      isLegacy404: result.status === 404,
      menuOrder: order
    },
    create: {
      siteId,
      path: pathValue,
      isLegacy404: result.status === 404,
      menuOrder: order
    }
  });

  const locale = await prisma.pageLocale.upsert({
    where: {
      pageId_locale: {
        pageId: page.id,
        locale: "ru"
      }
    },
    update: {
      title,
      slug: pathValue,
      seoTitle: title,
      seoDescription: description,
      menuJson: sidebar ?? undefined,
      tocJson: toc ?? undefined
    },
    create: {
      pageId: page.id,
      locale: "ru",
      title,
      slug: pathValue,
      seoTitle: title,
      seoDescription: description,
      menuJson: sidebar ?? undefined,
      tocJson: toc ?? undefined
    },
    include: {
      currentRevision: true
    }
  });

  const existingRevision = locale.currentRevision;
  const isSameContent =
    existingRevision &&
    existingRevision.sourceRaw === contentHtml &&
    existingRevision.status === "published";

  if (!isSameContent) {
    const revision = await prisma.pageRevision.create({
      data: {
        pageLocaleId: locale.id,
        format: "html_css",
        sourceRaw: contentHtml,
        renderedHtml,
        renderedText,
        status: "published",
        comment: "import from upstream"
      }
    });

    await prisma.pageLocale.update({
      where: { id: locale.id },
      data: {
        currentRevisionId: revision.id
      }
    });
  }

  const nextLinks = new Set();

  $("a[href]").each((_, node) => {
    const href = $(node).attr("href");
    if (href && isDevelopmentLink(href)) {
      nextLinks.add(normalizeDevelopmentLink(href));
    }
  });

  const assets = collectAssetLinks($);
  for (const asset of assets) {
    await mirrorAsset(asset);
  }

  return {
    status: result.status,
    nextLinks: [...nextLinks]
  };
}

async function main() {
  const siteHost = process.env.DEFAULT_HOST ?? "wiki.team.ss14.org";

  const site = await prisma.site.upsert({
    where: { host: siteHost },
    update: { isCanonical: true, basePath: "/" },
    create: {
      host: siteHost,
      basePath: "/",
      isCanonical: true
    }
  });

  const queue = [normalizePath(START_PATH)];
  const seen = new Set();
  let order = 0;

  while (queue.length > 0) {
    const current = queue.shift();
    if (!current || seen.has(current)) continue;

    seen.add(current);
    order += 10;

    const result = await importPath(site.id, current, order);
    console.log(`Imported ${current} (${result.status})`);

    for (const next of result.nextLinks) {
      if (!seen.has(next)) {
        queue.push(next);
      }
    }
  }

  console.log(`Import complete. Total pages: ${seen.size}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
