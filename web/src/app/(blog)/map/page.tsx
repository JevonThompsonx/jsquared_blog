export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";

import { PageHero } from "@/components/blog/page-hero";
import { WorldMapClient } from "@/components/blog/world-map-client";
import { getPublicEnv } from "@/lib/env";
import { getPostDates } from "@/lib/post-dates";
import { absoluteUrl } from "@/lib/seo";
import { listAllPublishedPosts } from "@/server/queries/posts";
import { listPublicWishlistPlaces } from "@/server/queries/wishlist";

export const metadata: Metadata = {
  title: "Adventure Map",
  description:
    "Every J²Adventures story and wishlist destination, pinned to the place it belongs.",
  alternates: { canonical: absoluteUrl("/map") },
};

// MapLibre (~700KB) is code-split via the client wrapper below
// (next/dynamic ssr:false lives in the Client Component).

type MapPost = {
  id: string;
  slug?: string | null;
  href?: string | null;
  title: string;
  locationName: string | null;
  locationLat: number | null;
  locationLng: number | null;
  locationZoom: number | null;
  iovanderUrl: string | null;
  imageUrl: string | null;
  category: string | null;
  date: string | null;
  linkLabel?: string | null;
};

function hasMapCoordinates(post: {
  locationLat: number | null;
  locationLng: number | null;
}) {
  return post.locationLat !== null && post.locationLng !== null;
}

const modeToggleClass =
  "rounded-full border px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card-bg)]";

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>;
}) {
  const { show } = await searchParams;
  const showWishlist = show === "wishlist";
  const { NEXT_PUBLIC_STADIA_MAPS_API_KEY } = getPublicEnv();

  let mapPosts: MapPost[] = [];
  let mapLoadFailed = false;
  let mappedCount = 0;

  if (showWishlist) {
    try {
      const wishlistPlaces = await listPublicWishlistPlaces();
      mapPosts = wishlistPlaces.map((place) => ({
        id: place.id,
        title: place.name,
        href: place.detailSlug ? `/wishlist/${place.detailSlug}` : null,
        locationName: place.locationName,
        locationLat: place.locationLat,
        locationLng: place.locationLng,
        locationZoom: place.locationZoom,
        iovanderUrl: place.externalUrl,
        imageUrl: place.imageUrl,
        category: place.visited ? "Visited" : "Wishlist",
        date: null,
        linkLabel: place.detailSlug ? "View destination" : null,
      }));
      mappedCount = mapPosts.filter(hasMapCoordinates).length;
    } catch {
      mapLoadFailed = true;
      console.error("[map] Failed to load wishlist places");
    }
  } else {
    try {
      const allPosts = await listAllPublishedPosts();
      // Only the map fields cross the RSC boundary; the full post bodies stay
      // on the server (the archive-wide payload would otherwise grow without
      // bound).
      mapPosts = allPosts.map((post) => ({
        id: post.id,
        slug: post.slug,
        title: post.title,
        locationName: post.locationName,
        locationLat: post.locationLat,
        locationLng: post.locationLng,
        locationZoom: post.locationZoom,
        iovanderUrl: post.iovanderUrl,
        imageUrl: post.imageUrl,
        category: post.category,
        date: getPostDates(post).published,
      }));
      mappedCount = allPosts.filter(hasMapCoordinates).length;
    } catch {
      mapLoadFailed = true;
      console.error("[map] Failed to load published posts");
    }
  }

  const summary = mapLoadFailed
    ? "Story locations are temporarily unavailable."
    : showWishlist
      ? mappedCount > 0
        ? `${mappedCount} ${mappedCount === 1 ? "wishlist destination" : "wishlist destinations"} pinned to the map.`
        : "Wishlist destinations will appear here as places are added."
      : mappedCount > 0
        ? `${mappedCount} ${mappedCount === 1 ? "story" : "stories"} pinned to the map.`
        : "Stories will appear here as locations are added.";

  return (
    <main
      id="main-content"
      className="min-h-screen pb-16"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <PageHero description={summary} eyebrow="Explore" title="Adventure Map">
        <nav
          aria-label="Map mode"
          className="mt-6 flex flex-wrap items-center gap-2"
          data-testid="map-mode-toggle"
        >
          <Link
            aria-current={!showWishlist ? "page" : undefined}
            className={`${modeToggleClass} ${
              !showWishlist
                ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                : "border-[var(--border)] bg-[var(--background)] text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
            }`}
            href="/map"
          >
            Stories
          </Link>
          <Link
            aria-current={showWishlist ? "page" : undefined}
            className={`${modeToggleClass} ${
              showWishlist
                ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--on-primary)]"
                : "border-[var(--border)] bg-[var(--background)] text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
            }`}
            href="/map?show=wishlist"
          >
            Wishlist
          </Link>
        </nav>
      </PageHero>

      <div className="container mx-auto mt-8 max-w-5xl px-4 sm:px-6 lg:px-8">
        {/* One map surface: the toggle above switches between stories and wishlist places. */}
        {NEXT_PUBLIC_STADIA_MAPS_API_KEY && !mapLoadFailed ? (
          <div
            aria-label={
              showWishlist
                ? "Explore wishlist destinations on the map"
                : "Explore posts by location"
            }
            role="region"
          >
            <WorldMapClient
              apiKey={NEXT_PUBLIC_STADIA_MAPS_API_KEY}
              posts={mapPosts}
              showPostList
            />
          </div>
        ) : (
          <div className="flex h-64 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] text-sm text-[var(--text-secondary)]">
            {mapLoadFailed ? (
              <span>
                Map unavailable. Story locations are temporarily unavailable.
              </span>
            ) : (
              <>
                Map unavailable — add{" "}
                <code className="mx-1 rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-xs">
                  NEXT_PUBLIC_STADIA_MAPS_API_KEY
                </code>{" "}
                to enable it.
              </>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
