/** URL-safe slug for a published trip, derived from its AdventureLog name. */
export function slugifyTripName(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

  return slug || "trip";
}

/**
 * Collection ids are UUIDs, so a short suffix keeps two same-named trips
 * apart without making the URL unreadable.
 */
export function buildTripSlug(name: string, collectionId: string): string {
  const suffix = collectionId.replace(/[^a-zA-Z0-9]/g, "").slice(0, 8);
  return suffix
    ? `${slugifyTripName(name)}-${suffix.toLowerCase()}`
    : slugifyTripName(name);
}
