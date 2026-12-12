export const dynamic = "force-dynamic";

import type { Metadata } from "next";

import { SiteHeader } from "@/components/layout/site-header";
import type { MapPost } from "@/components/blog/world-map";
import { WorldMapClient } from "@/components/blog/world-map-client";
import { getPublicEnv } from "@/lib/env";
import { canonicalUrl } from "@/lib/seo";
import { listAllPublishedPosts } from "@/server/queries/posts";
import { listPublicWishlistPlaces } from "@/server/queries/wishlist";
import type { BlogPost } from "@/types/blog";

export const metadata: Metadata = {
  title: "Adventure Map",
  description: "Every J²Adventures story, pinned to the place it happened.",
  alternates: { canonical: canonicalUrl("/map") },
};

// MapLibre (~700KB) is code-split via the client wrapper below
// (next/dynamic ssr:false lives in the Client Component).

function hasMapCoordinates(post: {
  locationLat: number | null;
  locationLng: number | null;
}) {
  return post.locationLat !== null && post.locationLng !== null;
}

export default async function MapPage({
  searchParams,
}: {
  searchParams: Promise<{ show?: string }>;
}) {
  const { show } = await searchParams;
  const showWishlist = show === "wishlist";
  const { NEXT_PUBLIC_STADIA_MAPS_API_KEY } = getPublicEnv();
  let allPosts: BlogPost[] = [];
  let mapLoadFailed = false;

  try {
    allPosts = await listAllPublishedPosts();
  } catch {
    mapLoadFailed = true;
    console.error("[map] Failed to load published posts");
  }

  let wishlistPlaces: Awaited<ReturnType<typeof listPublicWishlistPlaces>> = [];
  if (showWishlist) {
    try {
      wishlistPlaces = await listPublicWishlistPlaces();
    } catch {
      console.error("[map] Failed to load wishlist places");
    }
  }

  const mappedCount = allPosts.filter(hasMapCoordinates).length;
  const wishlistCount = wishlistPlaces.filter(
    (p) => p.locationLat !== null && p.locationLng !== null,
  ).length;
  // The map only needs a small subset of each post; keep the client payload
  // free of content, tags, images and other fields the map never reads.
  const mapPosts: MapPost[] = allPosts.map((post) => ({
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
    createdAt: post.createdAt,
  }));
  const summary = mapLoadFailed
    ? "Story locations are temporarily unavailable."
    : showWishlist
      ? `${mappedCount} stories + ${wishlistCount} wishlist places on the map.`
      : mappedCount > 0
        ? `${mappedCount} ${mappedCount === 1 ? "story" : "stories"} pinned to the map.`
        : "Stories will appear here as locations are added.";

  return (
    <main
      id="main-content"
      className="min-h-screen pb-16 pt-20 sm:pt-24"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <SiteHeader />

      <div className="container mx-auto mt-4 max-w-5xl px-4 sm:mt-6 sm:px-6 lg:px-8">
        {/* Page header */}
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
            Explore
          </p>
          <h1 className="mt-1 text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
            Adventure Map
          </h1>
          <p className="mt-2 text-base leading-relaxed text-[var(--text-secondary)]">
            {summary}
          </p>
        </div>

        {/* Map + category filter + post list */}
        {NEXT_PUBLIC_STADIA_MAPS_API_KEY && !mapLoadFailed ? (
          <div aria-label="Explore posts by location" role="region">
            <WorldMapClient
              apiKey={NEXT_PUBLIC_STADIA_MAPS_API_KEY}
              posts={mapPosts}
              wishlistPlaces={showWishlist ? wishlistPlaces : []}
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
