import sanitizeHtml from "sanitize-html";

const allowedSchemes = ["http", "https", "mailto", "tel"];

export function sanitizeRichHtml(input: string) {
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
    allowedSchemes,
    allowedSchemesByTag: {
      img: ["http", "https", "data"]
    },
    allowProtocolRelative: false,
    transformTags: {
      a: sanitizeHtml.simpleTransform("a", { rel: "noopener noreferrer" })
    }
  });
}

export function extractTextFromHtml(input: string) {
  return input
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}