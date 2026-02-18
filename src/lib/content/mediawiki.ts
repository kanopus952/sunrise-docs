function esc(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;");
}

export function mediaWikiToHtml(input: string) {
  let html = input;

  html = html.replace(/^======\s*(.*?)\s*======$/gm, "<h6>$1</h6>");
  html = html.replace(/^=====\s*(.*?)\s*=====$/gm, "<h5>$1</h5>");
  html = html.replace(/^====\s*(.*?)\s*====$/gm, "<h4>$1</h4>");
  html = html.replace(/^===\s*(.*?)\s*===$/gm, "<h3>$1</h3>");
  html = html.replace(/^==\s*(.*?)\s*==$/gm, "<h2>$1</h2>");
  html = html.replace(/^=\s*(.*?)\s*=$/gm, "<h1>$1</h1>");

  html = html.replace(/'''(.*?)'''/g, "<strong>$1</strong>");
  html = html.replace(/''(.*?)''/g, "<em>$1</em>");
  html = html.replace(/\[\[(.+?)\|(.+?)\]\]/g, "<a href=\"$1\">$2</a>");
  html = html.replace(/\[\[(.+?)\]\]/g, "<a href=\"$1\">$1</a>");

  const lines = html.split("\n");
  const out: string[] = [];
  let inList = false;

  for (const line of lines) {
    if (/^\*\s+/.test(line)) {
      if (!inList) {
        inList = true;
        out.push("<ul>");
      }
      out.push(`<li>${line.replace(/^\*\s+/, "")}</li>`);
      continue;
    }

    if (inList) {
      out.push("</ul>");
      inList = false;
    }

    if (!line.trim()) {
      out.push("");
      continue;
    }

    if (/^<h[1-6]>/.test(line.trim())) {
      out.push(line);
    } else {
      out.push(`<p>${esc(line)}</p>`);
    }
  }

  if (inList) {
    out.push("</ul>");
  }

  return out.join("\n");
}