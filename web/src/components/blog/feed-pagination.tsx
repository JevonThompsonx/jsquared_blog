import Link from "next/link";

type FeedPaginationProps = {
  basePath: string;
  page: number;
  hasMore: boolean;
  /** Extra query params to preserve across pages (e.g. a search term). */
  params?: Record<string, string | undefined>;
};

const linkClassName =
  "rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]";

/** Build the href for a feed page, omitting the param on page 1. */
export function getFeedPageHref(
  basePath: string,
  page: number,
  params: Record<string, string | undefined> = {},
): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) {
      query.set(key, value);
    }
  }
  if (page > 1) {
    query.set("page", String(page));
  }
  const queryString = query.toString();
  return queryString ? `${basePath}?${queryString}` : basePath;
}

/**
 * Server-rendered prev/next links so search engines can crawl the whole feed
 * instead of only the posts the client-side infinite scroll happened to load.
 */
export function FeedPagination({
  basePath,
  page,
  hasMore,
  params,
}: FeedPaginationProps) {
  const previousPage = page > 1 ? page - 1 : null;
  const nextPage = hasMore ? page + 1 : null;

  if (!previousPage && !nextPage) {
    return null;
  }

  return (
    <nav
      aria-label="More stories"
      className="container mx-auto flex items-center justify-between gap-4 px-4 pb-10 sm:px-6 lg:px-8"
    >
      {previousPage ? (
        <Link
          className={linkClassName}
          href={getFeedPageHref(basePath, previousPage, params)}
          rel="prev"
        >
          ← Newer stories
        </Link>
      ) : (
        <span aria-hidden="true" />
      )}
      <span
        aria-current="page"
        className="text-sm font-semibold text-[var(--text-secondary)]"
      >
        Page {page}
      </span>
      {nextPage ? (
        <Link
          className={linkClassName}
          href={getFeedPageHref(basePath, nextPage, params)}
          rel="next"
        >
          Older stories →
        </Link>
      ) : (
        <span aria-hidden="true" />
      )}
    </nav>
  );
}
