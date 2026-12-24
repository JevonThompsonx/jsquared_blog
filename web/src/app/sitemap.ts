import type { MetadataRoute } from "next";

import { getPostDates } from "@/lib/post-dates";
import {
  getCanonicalPostUrl,
  getCategoryHref,
  getTagHref,
  getSeriesHref,
  SITE_URL,
} from "@/lib/utils";
import { listAdminCategories } from "@/server/dal/admin-posts";
import { listAllTagsWithCounts } from "@/server/dal/admin-tags";
import { listPublishedAuthorProfileIds } from "@/server/dal/profiles";
import { listAllSeries, listPublishedPostsInSeries } from "@/server/dal/series";
import { listPublishedTrips } from "@/server/dal/travel";
import { listPublishedPosts } from "@/server/queries/posts";
import { listPublicWishlistDetailSlugs } from "@/server/queries/wishlist";
import type { BlogPost } from "@/types/blog";

// A prerendered sitemap would list whatever database the build machine used.
export const dynamic = "force-dynamic";

// Keep sitemap generation bounded even if the database unexpectedly grows
// without limit. Posts are fetched in 100-row pages until exhausted.
const POST_PAGE_SIZE = 100;
const MAX_POSTS = 5000;

function toDate(value: string | Date | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const date = value instanceof Date ? value : new Date(value);

  return Number.isNaN(date.getTime()) ? null : date;
}

function getPostLastModified(post: BlogPost): Date | null {
  return toDate(getPostDates(post).modified);
}

function keepNewest(
  current: Date | undefined,
  candidate: Date | null,
): Date | undefined {
  if (!candidate) {
    return current;
  }

  if (!current || candidate.getTime() > current.getTime()) {
    return candidate;
  }

  return current;
}

async function listPostsForSitemap(): Promise<BlogPost[]> {
  const postsById = new Map<string, BlogPost>();

  try {
    for (let offset = 0; offset < MAX_POSTS; offset += POST_PAGE_SIZE) {
      const page = await listPublishedPosts(POST_PAGE_SIZE, offset);

      for (const post of page) {
        postsById.set(post.id, post);
      }

      if (page.length < POST_PAGE_SIZE) {
        break;
      }
    }
  } catch (error) {
    // `listPublishedPosts` already degrades to an empty page on database
    // errors; this guard keeps any unexpected failure from dropping the rest
    // of the sitemap.
    console.error(
      "[sitemap] Failed to page published posts:",
      (error as Error).message,
    );
  }

  return Array.from(postsById.values()).slice(0, MAX_POSTS);
}

async function getSeriesLastModified(seriesId: string): Promise<Date | null> {
  try {
    const seriesPosts = await listPublishedPostsInSeries(seriesId);
    let newest: Date | null = null;

    for (const post of seriesPosts) {
      newest =
        keepNewest(
          newest ?? undefined,
          toDate(
            getPostDates({
              createdAt: post.createdAt.toISOString(),
              publishedAt: post.publishedAt?.toISOString() ?? null,
            }).published,
          ),
        ) ?? null;
    }

    return newest;
  } catch (error) {
    console.error(
      "[sitemap] Failed to load series posts:",
      (error as Error).message,
    );
    return null;
  }
}

async function listAuthorEntries(): Promise<MetadataRoute.Sitemap> {
  try {
    const authors = await listPublishedAuthorProfileIds();
    return authors.map((author) => ({
      url: `${SITE_URL}/author/${encodeURIComponent(author.userId)}`,
      lastModified: toDate(author.updatedAt) ?? undefined,
      changeFrequency: "monthly",
      priority: 0.4,
    }));
  } catch (error) {
    console.error(
      "[sitemap] Failed to load author profiles:",
      (error as Error).message,
    );
    return [];
  }
}

async function listWishlistEntries(): Promise<MetadataRoute.Sitemap> {
  try {
    const slugs = await listPublicWishlistDetailSlugs();
    return slugs.map((slug) => ({
      url: `${SITE_URL}/wishlist/${encodeURIComponent(slug)}`,
      changeFrequency: "weekly",
      priority: 0.5,
    }));
  } catch (error) {
    console.error(
      "[sitemap] Failed to load wishlist detail slugs:",
      (error as Error).message,
    );
    return [];
  }
}

async function listTripEntries(): Promise<MetadataRoute.Sitemap> {
  try {
    const trips = await listPublishedTrips();
    return trips.map((trip) => ({
      url: `${SITE_URL}/trips/${encodeURIComponent(trip.slug)}`,
      lastModified: toDate(trip.updatedAt ?? trip.publishedAt) ?? undefined,
      changeFrequency: "weekly",
      priority: 0.6,
    }));
  } catch (error) {
    console.error(
      "[sitemap] Failed to load published trips:",
      (error as Error).message,
    );
    return [];
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await listPostsForSitemap();

  const categoryLastModified = new Map<string, Date>();
  const tagLastModified = new Map<string, Date>();
  let newestPostDate: Date | undefined;

  for (const post of posts) {
    const lastModified = getPostLastModified(post);

    if (!lastModified) {
      continue;
    }

    newestPostDate = keepNewest(newestPostDate, lastModified);

    if (post.category) {
      categoryLastModified.set(
        post.category,
        keepNewest(categoryLastModified.get(post.category), lastModified) ??
          lastModified,
      );
    }

    for (const tag of post.tags) {
      tagLastModified.set(
        tag.slug,
        keepNewest(tagLastModified.get(tag.slug), lastModified) ?? lastModified,
      );
    }
  }

  const homeEntry: MetadataRoute.Sitemap[number] = {
    url: SITE_URL,
    changeFrequency: "daily",
    priority: 1,
    // Only advertise a last-modified date when it reflects real content.
    ...(newestPostDate ? { lastModified: newestPostDate } : {}),
  };

  const staticPages: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/explore`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/map`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${SITE_URL}/wishlist`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/privacy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms`, changeFrequency: "yearly", priority: 0.3 },
    {
      url: `${SITE_URL}/accessibility`,
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const postEntries: MetadataRoute.Sitemap = posts.map((post) => ({
    url: getCanonicalPostUrl(post),
    lastModified: getPostLastModified(post) ?? undefined,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  let taxonomyEntries: MetadataRoute.Sitemap = [];
  try {
    const [categories, tags, allSeries] = await Promise.all([
      listAdminCategories(),
      listAllTagsWithCounts(),
      listAllSeries(),
    ]);

    // Only archives with at least one published post are worth crawling: an
    // empty archive is a thin page and is marked noindex.
    const categoryEntries: MetadataRoute.Sitemap = categories
      .filter((category) => categoryLastModified.has(category.name))
      .map((category) => ({
        url: `${SITE_URL}${getCategoryHref(category.slug)}`,
        lastModified: categoryLastModified.get(category.name),
        changeFrequency: "weekly",
        priority: 0.6,
      }));

    const tagEntries: MetadataRoute.Sitemap = tags
      .filter((tag) => tagLastModified.has(tag.slug))
      .map((tag) => ({
        url: `${SITE_URL}${getTagHref(tag.slug)}`,
        lastModified: tagLastModified.get(tag.slug),
        changeFrequency: "weekly",
        priority: 0.5,
      }));

    const seriesEntries: MetadataRoute.Sitemap = await Promise.all(
      allSeries
        .filter((series) => (series.postCount ?? 0) > 0)
        .map(async (series) => ({
          url: `${SITE_URL}${getSeriesHref(series.slug)}`,
          lastModified: (await getSeriesLastModified(series.id)) ?? undefined,
          changeFrequency: "monthly" as const,
          priority: 0.5,
        })),
    );

    taxonomyEntries = [...categoryEntries, ...tagEntries, ...seriesEntries];
  } catch (error) {
    console.error(
      "[sitemap] Failed to build taxonomy entries:",
      (error as Error).message,
    );
  }

  const [authorEntries, wishlistEntries, tripEntries] = await Promise.all([
    listAuthorEntries(),
    listWishlistEntries(),
    listTripEntries(),
  ]);

  return [
    homeEntry,
    ...staticPages,
    ...postEntries,
    ...taxonomyEntries,
    ...authorEntries,
    ...wishlistEntries,
    ...tripEntries,
  ];
}
