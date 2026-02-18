import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.PUBLIC_BASE_URL ?? "https://wiki.team.ss14.org";

  const pages = await prisma.page.findMany({
    where: { isLegacy404: false },
    orderBy: { updatedAt: "desc" }
  });

  return pages.map((page) => ({
    url: `${baseUrl}${page.path}`,
    lastModified: page.updatedAt,
    changeFrequency: "weekly",
    priority: page.path === "/development" ? 1 : 0.7
  }));
}