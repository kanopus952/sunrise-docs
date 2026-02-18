import { load } from "cheerio";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

function normalize(path) {
  if (!path) return "/";
  const clean = path.split("?")[0].split("#")[0];
  const withSlash = clean.startsWith("/") ? clean : `/${clean}`;
  return withSlash.length > 1 && withSlash.endsWith("/") ? withSlash.slice(0, -1) : withSlash;
}

async function main() {
  const pages = await prisma.page.findMany({
    where: { isLegacy404: false },
    include: {
      locales: {
        where: { locale: "ru" },
        include: {
          currentRevision: true
        }
      }
    }
  });

  const existing = new Set(pages.map((p) => p.path));
  const broken = [];

  for (const page of pages) {
    const locale = page.locales[0];
    const html = locale?.currentRevision?.renderedHtml;
    if (!html) continue;

    const $ = load(html);
    $("a[href]").each((_, node) => {
      const href = $(node).attr("href");
      if (!href) return;
      if (!href.startsWith("/")) return;
      const target = normalize(href);
      if (target.startsWith("/development") && !existing.has(target)) {
        broken.push({ from: page.path, to: target });
      }
    });
  }

  if (broken.length === 0) {
    console.log("No broken internal /development links found.");
    return;
  }

  console.log(`Broken links: ${broken.length}`);
  for (const item of broken.slice(0, 200)) {
    console.log(`${item.from} -> ${item.to}`);
  }

  process.exitCode = 1;
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
