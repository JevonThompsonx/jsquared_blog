export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";

import { CdnImage } from "@/components/blog/cdn-image";
import { PageHero } from "@/components/blog/page-hero";
import { absoluteUrl } from "@/lib/seo";
import { groupWishlistByLocation } from "@/lib/wishlist/grouping";
import { getAdminServerSession } from "@/lib/auth/session";
import type { PublicWishlistPlace } from "@/server/queries/wishlist";
import { listPublicWishlistPlaces } from "@/server/queries/wishlist";

export const metadata: Metadata = {
  title: "Travel Wishlist",
  description: "Future destinations J squared wants to explore next.",
  alternates: { canonical: absoluteUrl("/wishlist") },
};

function WishlistPlaceItem({
  place,
  isAdmin,
  testId,
}: {
  place: PublicWishlistPlace;
  isAdmin: boolean;
  testId: "pinned-wishlist-item" | "public-wishlist-item";
}) {
  return (
    <li className="px-6 py-5" data-place-id={place.id} data-testid={testId}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <svg
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7Zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5Z" />
            </svg>
            {place.detailSlug ? (
              <Link
                className="text-lg font-semibold text-[var(--text-primary)] underline-offset-4 hover:text-[var(--accent)] hover:underline"
                href={`/wishlist/${place.detailSlug}`}
              >
                {place.name}
              </Link>
            ) : (
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                {place.name}
              </h2>
            )}
            {place.itemType === "multi" ? (
              <span
                className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]"
                data-testid="multi-site-badge"
              >
                📍 Multi-site
              </span>
            ) : null}
            {place.visited ? (
              <span className="rounded-full border border-[var(--border)] px-2 py-0.5 text-xs font-semibold text-[var(--text-secondary)]">
                Visited
              </span>
            ) : null}
            {place.visitedYear ? (
              <span
                className="rounded-full border border-[var(--border)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]"
                data-testid="visited-year-badge"
              >
                {place.visitedYear}
              </span>
            ) : null}
          </div>
          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {place.locationName}
          </p>
          {place.description ? (
            <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
              {place.description}
            </p>
          ) : null}
          {place.imageUrl ? (
            <CdnImage
              alt={place.name}
              className="mt-3 max-h-48 w-full rounded-lg object-cover"
              data-testid="place-image"
              height={192}
              loading="lazy"
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              src={place.imageUrl}
              width={1200}
            />
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {place.externalUrl ? (
            <a
              aria-label={`Learn more about ${place.name}`}
              className="text-sm font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
              href={place.externalUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              Learn more
            </a>
          ) : null}
          {isAdmin ? (
            <a
              className="text-xs font-semibold text-[var(--text-secondary)] underline-offset-4 hover:underline"
              data-testid="admin-edit-place-link"
              href={`/admin/wishlist/${place.id}`}
            >
              Edit
            </a>
          ) : null}
        </div>
      </div>
    </li>
  );
}

export default async function WishlistPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
} = {}) {
  const params = searchParams ? await searchParams : {};
  const includeVisited =
    params.includeVisited === "1" || params.includeVisited === "true";
  let places: PublicWishlistPlace[] = [];
  let wishlistLoadFailed = false;

  const [adminSession] = await Promise.all([getAdminServerSession()]);
  const isAdmin = adminSession !== null;

  try {
    places = await listPublicWishlistPlaces({ includeVisited });
  } catch (error) {
    console.error("[wishlist] Failed to load public wishlist places", error);
    wishlistLoadFailed = true;
  }

  const summary = wishlistLoadFailed
    ? "The public wishlist is temporarily offline."
    : places.length > 0
      ? `${places.length} ${places.length === 1 ? "destination is" : "destinations are"} on the public wishlist.`
      : "No destinations are on the public wishlist yet.";

  const pinnedPlaces = places.filter((p) => p.isPinned);
  const unpinnedPlaces = places.filter((p) => !p.isPinned);
  const locationGroups = groupWishlistByLocation(unpinnedPlaces);

  return (
    <main
      id="main-content"
      className="min-h-screen pb-16"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <PageHero
        description={summary}
        eyebrow="Explore"
        meta={
          places.length > 0 ? (
            <Link
              className="inline-flex items-center gap-1 rounded-full border border-[var(--border)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent)]"
              href="/map?show=wishlist"
            >
              View wishlist on the map →
            </Link>
          ) : null
        }
        title="Travel Wishlist"
      />

      <div className="container mx-auto mt-4 max-w-5xl px-4 sm:mt-6 sm:px-6 lg:px-8">
        {pinnedPlaces.length > 0 ? (
          <div className="mt-6" data-testid="pinned-wishlist-section">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-[var(--accent)]">
              📌 Pinned
            </p>
            <ul className="divide-y divide-[var(--border)] overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xl">
              {pinnedPlaces.map((place) => (
                <WishlistPlaceItem
                  isAdmin={isAdmin}
                  key={place.id}
                  place={place}
                  testId="pinned-wishlist-item"
                />
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-6 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xl">
          {wishlistLoadFailed ? (
            <p className="px-6 py-10 text-center text-sm text-[var(--text-secondary)]">
              Wishlist temporarily unavailable. Please try again later.
            </p>
          ) : places.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-[var(--text-secondary)]">
              No destinations are on the public wishlist yet.
            </p>
          ) : locationGroups.length === 0 ? (
            <p className="px-6 py-10 text-center text-sm text-[var(--text-secondary)]">
              All wishlist destinations are pinned above.
            </p>
          ) : (
            <ul
              className="divide-y divide-[var(--border)]"
              data-testid="public-wishlist-list"
            >
              {locationGroups.map((group) => (
                <li
                  key={group.locationName}
                  data-testid="wishlist-location-group"
                >
                  <div className="border-b border-[var(--border)] bg-[var(--card-bg)] px-6 py-3">
                    <p className="text-xs font-bold uppercase tracking-[0.18em] text-[var(--text-secondary)]">
                      {group.locationName}
                    </p>
                  </div>
                  <ul className="divide-y divide-[var(--border)]">
                    {group.places.map((place) => (
                      <WishlistPlaceItem
                        isAdmin={isAdmin}
                        key={place.id}
                        place={place}
                        testId="public-wishlist-item"
                      />
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
