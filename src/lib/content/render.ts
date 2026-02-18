import { ContentFormat } from "@prisma/client";
import { marked } from "marked";
import { mediaWikiToHtml } from "@/lib/content/mediawiki";
import { extractTextFromHtml, sanitizeRichHtml } from "@/lib/content/sanitize";

type RenderOutput = {
  renderedHtml: string;
  renderedText: string;
};

export function renderSourceToHtml(format: ContentFormat, sourceRaw: string): RenderOutput {
  let html = sourceRaw;

  if (format === "markdown") {
    html = marked.parse(sourceRaw, { breaks: true }) as string;
  }

  if (format === "mediawiki") {
    html = mediaWikiToHtml(sourceRaw);
  }

  if (format === "html" || format === "html_css" || format === "markdown" || format === "mediawiki") {
    const renderedHtml = sanitizeRichHtml(html);
    return {
      renderedHtml,
      renderedText: extractTextFromHtml(renderedHtml)
    };
  }

  return {
    renderedHtml: sanitizeRichHtml(sourceRaw),
    renderedText: extractTextFromHtml(sourceRaw)
  };
}