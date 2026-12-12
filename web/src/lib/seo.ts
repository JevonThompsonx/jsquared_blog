import { SITE_URL } from "@/lib/utils";

export const DEFAULT_OG_IMAGE = {
  url: "/images/og-default.jpg",
  width: 1200,
  height: 630,
  alt: "J²Adventures travel stories",
} as const;

/** Absolute canonical URL for an indexable path, without query or fragment. */
export function canonicalUrl(path = "/"): string {
  const url = new URL(path, SITE_URL);
  url.search = "";
  url.hash = "";
  return url.toString();
}

/** For private surfaces: admin, auth flows, account, bookmarks and search. */
export const NOINDEX_ROBOTS = { index: false, follow: false } as const;

const META_DESCRIPTION_MAX = 160;

/**
 * Plain-text meta description: prefer the excerpt, then the rendered body,
 * then a caller fallback; collapse whitespace and cut on a word boundary.
 */
export function buildMetaDescription(input: {
  excerpt?: string | null;
  description?: string | null;
  fallback?: string;
}): string {
  const source = (
    input.excerpt?.trim() ||
    input.description?.trim() ||
    input.fallback ||
    ""
  )
    .replace(/\s+/g, " ")
    .trim();

  if (source.length <= META_DESCRIPTION_MAX) {
    return source;
  }

  const truncated = source.slice(0, META_DESCRIPTION_MAX - 1);
  const lastSpace = truncated.lastIndexOf(" ");
  const cut = lastSpace > 0 ? truncated.slice(0, lastSpace) : truncated;
  return `${cut.trimEnd()}…`;
}

export type OgImageSource = {
  imageUrl: string | null;
  imageWidth?: number | null;
  imageHeight?: number | null;
  imageAlt?: string | null;
  title: string;
};

export type OgImage = {
  url: string;
  alt: string;
  width?: number;
  height?: number;
};

/**
 * Open Graph image for a post: its featured image (with real dimensions when
 * the media record has them) or the site default. Twitter cards reuse it.
 */
export function buildOgImages(source: OgImageSource): OgImage[] {
  if (!source.imageUrl) {
    return [{ ...DEFAULT_OG_IMAGE }];
  }

  const alt = source.imageAlt?.trim() || source.title;

  return [
    {
      url: source.imageUrl,
      alt,
      ...(source.imageWidth && source.imageHeight
        ? { width: source.imageWidth, height: source.imageHeight }
        : {}),
    },
  ];
}
