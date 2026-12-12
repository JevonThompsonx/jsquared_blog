/** Polite live-region copy for infinite scroll and search results (T7.4). */

export function getLoadMoreAnnouncement(
  addedCount: number,
  hasMore: boolean,
): string {
  if (addedCount === 0) {
    return hasMore
      ? "No new stories loaded."
      : "You have reached the end of the stories.";
  }

  const noun = addedCount === 1 ? "story" : "stories";
  const base = `${addedCount} more ${noun} loaded.`;
  return hasMore ? base : `${base} You have reached the end.`;
}

export function getSearchResultsAnnouncement(
  count: number,
  query: string,
): string {
  if (count === 0) {
    return `No results for "${query}".`;
  }

  return `${count} ${count === 1 ? "result" : "results"} for "${query}".`;
}
