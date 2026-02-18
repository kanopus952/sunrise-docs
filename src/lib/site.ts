export function normalizePath(pathname: string) {
  if (!pathname) {
    return "/";
  }

  const withoutQuery = pathname.split("?")[0].split("#")[0] || "/";
  const trimmed = withoutQuery.startsWith("/") ? withoutQuery : `/${withoutQuery}`;

  if (trimmed.length > 1 && trimmed.endsWith("/")) {
    return trimmed.slice(0, -1);
  }

  return trimmed;
}

export function hostFromRequestHeaders(headers: Headers) {
  const host = headers.get("x-forwarded-host") ?? headers.get("host") ?? "wiki.team.ss14.org";
  return host.split(":")[0].toLowerCase();
}

export function pathToSegments(pathname: string) {
  return normalizePath(pathname)
    .split("/")
    .filter(Boolean);
}