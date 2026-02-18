import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { highlightMatch } from "@/lib/search";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const locale = (url.searchParams.get("locale") ?? "ru").trim();

  if (!q || q.length < 2) {
    return NextResponse.json({ items: [] });
  }

  const revisions = await prisma.pageRevision.findMany({
    where: {
      status: "published",
      OR: [
        {
          renderedText: {
            contains: q
          }
        },
        {
          pageLocale: {
            title: {
              contains: q
            }
          }
        }
      ],
      pageLocale: {
        locale
      }
    },
    include: {
      pageLocale: {
        include: {
          page: true
        }
      }
    },
    orderBy: {
      editedAt: "desc"
    },
    take: 20
  });

  const items = revisions.map((revision) => {
    const text = revision.renderedText;
    const lower = text.toLowerCase();
    const idx = lower.indexOf(q.toLowerCase());

    const start = idx > 50 ? idx - 50 : 0;
    const end = idx > -1 ? idx + 110 : 120;

    const snippet = text.slice(start, end).trim();

    return {
      pageId: revision.pageLocale.page.id,
      path: revision.pageLocale.page.path,
      title: revision.pageLocale.title,
      snippet: highlightMatch(snippet || text.slice(0, 120), q)
    };
  });

  return NextResponse.json({ items });
}