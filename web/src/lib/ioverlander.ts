const IOVERLANDER_HOSTS = new Set(["ioverlander.com", "www.ioverlander.com"]);

const MAX_PLACE_NAME_LENGTH = 160;

export function isIOverlanderHostname(hostname: string): boolean {
  return IOVERLANDER_HOSTS.has(hostname.trim().toLowerCase());
}

/**
 * Only https iOverlander URLs are fetchable: the admin import makes a
 * server-side request, so the host must be pinned to iOverlander (no SSRF to
 * arbitrary or credentialed URLs).
 */
export function parseIOverlanderPlaceUrl(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== "https:" || url.username || url.password || url.port) {
    return null;
  }

  if (!isIOverlanderHostname(url.hostname)) {
    return null;
  }

  return url.toString();
}

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, decimal: string) =>
      String.fromCodePoint(Number(decimal)),
    )
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
}

function getMetaContent(html: string, key: string): string | null {
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];

  for (const tag of metaTags) {
    const property = tag
      .match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]
      ?.toLowerCase();
    if (property !== key) {
      continue;
    }

    const content = tag.match(/\bcontent\s*=\s*["']([^"']*)["']/i)?.[1];
    if (content?.trim()) {
      return content;
    }
  }

  return null;
}

/**
 * Best-effort place name from an iOverlander page: og:title, then
 * twitter:title, then <title>, with the " - iOverlander" suffix removed.
 */
export function extractIOverlanderPlaceName(html: string): string | null {
  const raw =
    getMetaContent(html, "og:title") ??
    getMetaContent(html, "twitter:title") ??
    html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ??
    null;

  if (!raw) {
    return null;
  }

  const decoded = decodeHtmlEntities(raw).replace(/\s+/g, " ").trim();
  const name = decoded.replace(/\s*[|\-–—]\s*iOverlander\s*$/i, "").trim();

  return name ? name.slice(0, MAX_PLACE_NAME_LENGTH) : null;
}
