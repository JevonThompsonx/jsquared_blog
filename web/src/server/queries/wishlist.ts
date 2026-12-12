import "server-only";

import { and, asc, desc, eq, isNull, notExists } from "drizzle-orm";

import { posts, wishlistPlaces } from "@/drizzle/schema";
import { getDb } from "@/lib/db";
import { filterWishlistForPublicView } from "@/lib/wishlist/grouping";

export type PublicWishlistPlace = {
  id: string;
  name: string;
  locationName: string;
  locationLat: number;
  locationLng: number;
  locationZoom: number;
  sortOrder: number;
  visited: boolean;
  externalUrl: string | null;
  description: string | null;
  visitedYear: number | null;
  imageUrl: string | null;
  detailSlug: string | null;
  itemType: "single" | "multi";
  detailLevel: "full_page" | "name_location";
  isPinned: boolean;
  parentId: string | null;
};

function normalizeOptionalHttpsUrl(value: string | null): string | null {
  if (!value) {
    return null;
  }

  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return null;
  }

  try {
    const parsedUrl = new URL(trimmedValue);
    return parsedUrl.protocol === "https:" ? parsedUrl.toString() : null;
  } catch {
    return null;
  }
}

function mapPlace(place: {
  id: string;
  name: string;
  locationName: string;
  locationLat: number;
  locationLng: number;
  locationZoom: number;
  sortOrder: number;
  visited: boolean;
  externalUrl: string | null;
  description: string | null;
  visitedYear: number | null;
  imageUrl: string | null;
  detailSlug: string | null;
  itemType: "single" | "multi";
  detailLevel: "full_page" | "name_location";
  isPinned: boolean;
  parentId: string | null;
}): PublicWishlistPlace {
  return {
    ...place,
    externalUrl: normalizeOptionalHttpsUrl(place.externalUrl),
    imageUrl: normalizeOptionalHttpsUrl(place.imageUrl),
    detailSlug: place.detailSlug ?? null,
  };
}

const PLACE_SELECT = {
  id: wishlistPlaces.id,
  name: wishlistPlaces.name,
  locationName: wishlistPlaces.locationName,
  locationLat: wishlistPlaces.locationLat,
  locationLng: wishlistPlaces.locationLng,
  locationZoom: wishlistPlaces.locationZoom,
  sortOrder: wishlistPlaces.sortOrder,
  visited: wishlistPlaces.visited,
  externalUrl: wishlistPlaces.externalUrl,
  description: wishlistPlaces.description,
  visitedYear: wishlistPlaces.visitedYear,
  imageUrl: wishlistPlaces.imageUrl,
  detailSlug: wishlistPlaces.detailSlug,
  itemType: wishlistPlaces.itemType,
  detailLevel: wishlistPlaces.detailLevel,
  isPinned: wishlistPlaces.isPinned,
  parentId: wishlistPlaces.parentId,
} as const;

export type ListPublicWishlistOptions = {
  /** Keep already-visited stops in the result (the public pages opt in via a link). */
  includeVisited?: boolean;
};

export async function listPublicWishlistPlaces(
  options: ListPublicWishlistOptions = {},
): Promise<PublicWishlistPlace[]> {
  const includeVisited = options.includeVisited ?? false;
  try {
    const db = getDb();

    const places = await db
      .select(PLACE_SELECT)
      .from(wishlistPlaces)
      .where(
        and(
          eq(wishlistPlaces.isPublic, true),
          // Only top-level items (not children of a multi-site parent)
          isNull(wishlistPlaces.parentId),
          notExists(
            db
              .select({ id: posts.id })
              .from(posts)
              .where(
                and(
                  eq(posts.id, wishlistPlaces.linkedPostId),
                  eq(posts.status, "published"),
                ),
              ),
          ),
        ),
      )
      .orderBy(
        desc(wishlistPlaces.isPinned),
        asc(wishlistPlaces.sortOrder),
        asc(wishlistPlaces.name),
        asc(wishlistPlaces.createdAt),
      );
    return filterWishlistForPublicView(places.map(mapPlace), includeVisited);
  } catch (error) {
    console.warn(
      "[wishlist] Failed to load public wishlist places, returning empty list",
      error,
    );
    return [];
  }
}

export async function getPublicWishlistPlaceBySlug(
  slug: string,
): Promise<PublicWishlistPlace | null> {
  try {
    const db = getDb();

    const [place] = await db
      .select(PLACE_SELECT)
      .from(wishlistPlaces)
      .where(
        and(
          eq(wishlistPlaces.isPublic, true),
          eq(wishlistPlaces.detailSlug, slug),
          notExists(
            db
              .select({ id: posts.id })
              .from(posts)
              .where(
                and(
                  eq(posts.id, wishlistPlaces.linkedPostId),
                  eq(posts.status, "published"),
                ),
              ),
          ),
        ),
      )
      .orderBy(
        asc(wishlistPlaces.sortOrder),
        asc(wishlistPlaces.name),
        asc(wishlistPlaces.createdAt),
      );

    if (!place) {
      return null;
    }

    return mapPlace(place);
  } catch (error) {
    console.warn(
      "[wishlist] Failed to load wishlist place by slug",
      slug,
      error,
    );
    return null;
  }
}

/**
 * Returns the child places of a multi-site wishlist item.
 * Children are fetched regardless of their own linkedPost status since
 * the parent controls visibility.
 */
export async function getPublicWishlistPlaceChildren(
  parentId: string,
): Promise<PublicWishlistPlace[]> {
  try {
    const db = getDb();

    const children = await db
      .select(PLACE_SELECT)
      .from(wishlistPlaces)
      .where(
        and(
          eq(wishlistPlaces.parentId, parentId),
          eq(wishlistPlaces.isPublic, true),
        ),
      )
      .orderBy(
        asc(wishlistPlaces.sortOrder),
        asc(wishlistPlaces.name),
        asc(wishlistPlaces.createdAt),
      );

    return children.map(mapPlace);
  } catch (error) {
    console.warn(
      "[wishlist] Failed to load wishlist place children for parent",
      parentId,
      error,
    );
    return [];
  }
}

/**
 * Returns all public top-level multi-site places for sidebar navigation.
 * Excludes the current place (by id) from the results.
 */
export async function getSiblingMultiSites(
  currentId: string,
): Promise<PublicWishlistPlace[]> {
  try {
    const db = getDb();

    const siblings = await db
      .select(PLACE_SELECT)
      .from(wishlistPlaces)
      .where(
        and(
          eq(wishlistPlaces.isPublic, true),
          isNull(wishlistPlaces.parentId),
          eq(wishlistPlaces.itemType, "multi"),
          notExists(
            db
              .select({ id: posts.id })
              .from(posts)
              .where(
                and(
                  eq(posts.id, wishlistPlaces.linkedPostId),
                  eq(posts.status, "published"),
                ),
              ),
          ),
        ),
      )
      .orderBy(
        asc(wishlistPlaces.sortOrder),
        asc(wishlistPlaces.name),
        asc(wishlistPlaces.createdAt),
      );

    return siblings.filter((s) => s.id !== currentId).map(mapPlace);
  } catch (error) {
    console.warn(
      "[wishlist] Failed to load sibling multi-sites for",
      currentId,
      error,
    );
    return [];
  }
}

/**
 * Returns a multi-site place with its direct children and grandchildren
 * (children of child multi-sites). Used by the multi-site detail page.
 */
export async function getMultiSiteDetailBySlug(slug: string): Promise<{
  place: PublicWishlistPlace;
  children: PublicWishlistPlace[];
  grandchildren: Map<string, PublicWishlistPlace[]>;
} | null> {
  const place = await getPublicWishlistPlaceBySlug(slug);
  if (!place || place.itemType !== "multi") {
    return null;
  }

  const children = await getPublicWishlistPlaceChildren(place.id);

  // Fetch grandchildren for any child that is itself a multi-site
  const grandchildren = new Map<string, PublicWishlistPlace[]>();
  const childMultiSites = children.filter((c) => c.itemType === "multi");

  for (const child of childMultiSites) {
    const grandChildren = await getPublicWishlistPlaceChildren(child.id);
    grandchildren.set(child.id, grandChildren);
  }

  return { place, children, grandchildren };
}
