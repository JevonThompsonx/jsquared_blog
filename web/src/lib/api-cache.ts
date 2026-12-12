/**
 * Cache policy for public, read-only API responses that are identical for
 * every visitor (no auth-dependent fields). One minute at the edge with a
 * five-minute stale-while-revalidate window keeps the API cheap under bursts
 * while a publish is visible quickly.
 */
export const PUBLIC_API_CACHE_CONTROL =
  "public, s-maxage=60, stale-while-revalidate=300";
