// The site's public address. Never hard-code a domain anywhere else.
//
// Set PUBLIC_SITE_URL (e.g. https://traverse.vercel.app) to pin the canonical
// address; without it we use whatever origin served the request, so a new
// domain works the moment it's attached in Vercel.

export function siteOrigin(requestUrl?: URL): string {
  const pinned = (import.meta.env.PUBLIC_SITE_URL as string | undefined)?.trim();
  if (pinned) return pinned.replace(/\/+$/, "");
  if (requestUrl) return requestUrl.origin;
  if (typeof window !== "undefined") return window.location.origin;
  return "http://localhost:4321";
}

export function siteUrl(path: string, requestUrl?: URL): string {
  return `${siteOrigin(requestUrl)}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Public pages worth indexing. */
export const PUBLIC_PAGES = ["/", "/about", "/clinical", "/support", "/login"] as const;

/** Where the code lives. PUBLIC_SOURCE_URL overrides it for a fork. */
export function sourceUrl(): string {
  return ((import.meta.env.PUBLIC_SOURCE_URL as string | undefined)?.trim() || "https://github.com/rahullath/traverse").replace(/\/+$/, "");
}
