export const POSTS_PER_PAGE = 20;

/** Parse a `?page=` value into a positive page number (defaults to 1). */
export function parsePageParam(value: string | string[] | undefined): number {
  const raw = Array.isArray(value) ? value[0] : value;
  const page = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(page) && page > 0 ? page : 1;
}

/** Zero-based offset for a page, used by the feed queries. */
export function getPageOffset(
  page: number,
  perPage: number = POSTS_PER_PAGE,
): number {
  return (page - 1) * perPage;
}
