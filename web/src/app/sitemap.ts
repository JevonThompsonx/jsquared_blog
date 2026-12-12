import type { MetadataRoute } from "next";

import {
  getCanonicalPostUrl,
  getCategoryHref,
  getTagHref,
  getSeriesHref,
  SITE_URL,
} from "@/lib/utils";
import { getPostDates } from "@/lib/post-dates";
import { listAdminCategories } from "@/server/dal/admin-posts";
import { listAllTagsWithCounts } from "@/server/dal/admin-tags";
import { listAllSeries } from "@/server/dal/series";
import { listPublishedPosts } from "@/server/queries/posts";

// One sitemap file may hold up to 50k URLs; this blog is far below that, so a
// single call returns every published post instead of the old 100-post cap.
const SITEMAP_POST_LIMIT = 50_000;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const baseEntry: MetadataRoute.Sitemap[number] = {
    url: SITE_URL,
    lastModified: now,
    changeFrequency: "daily",
    priority: 1,
  };

  const staticPages: MetadataRoute.Sitemap = [
    {
      url: `${SITE_URL}/map`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/about`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${SITE_URL}/accessibility`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: `${SITE_URL}/wishlist`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/tags`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/categories`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.6,
    },
    {
      url: `${SITE_URL}/series`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.6,
    },
  ];

  try {
    const [posts, categories, tags, allSeries] = await Promise.all([
      listPublishedPosts(SITEMAP_POST_LIMIT),
      listAdminCategories(),
      listAllTagsWithCounts(),
      listAllSeries(),
    ]);

    // Taxonomies with no published post would be empty pages, so they are left
    // out of the sitemap.
    const publishedCategorySlugs = new Set(
      posts
        .map((post) => post.categorySlug)
        .filter((slug): slug is string => Boolean(slug)),
    );
    const publishedTagSlugs = new Set(
      posts.flatMap((post) => post.tags.map((tag) => tag.slug)),
    );

    const postEntries: MetadataRoute.Sitemap = posts.map((post) => ({
      url: getCanonicalPostUrl(post),
      lastModified: new Date(getPostDates(post).modified),
      changeFrequency: "weekly",
      priority: 0.8,
    }));

    const categoryEntries: MetadataRoute.Sitemap = categories
      .filter((cat) => publishedCategorySlugs.has(cat.slug))
      .map((cat) => ({
        url: `${SITE_URL}${getCategoryHref(cat.slug)}`,
        lastModified: cat.updatedAt ?? now,
        changeFrequency: "weekly",
        priority: 0.6,
      }));

    const tagEntries: MetadataRoute.Sitemap = tags
      .filter((tag) => publishedTagSlugs.has(tag.slug))
      .map((tag) => ({
        url: `${SITE_URL}${getTagHref(tag.slug)}`,
        lastModified: tag.updatedAt ?? now,
        changeFrequency: "weekly",
        priority: 0.5,
      }));

    const seriesEntries: MetadataRoute.Sitemap = allSeries
      .filter((s) => (s.postCount ?? 0) > 0)
      .map((s) => ({
        url: `${SITE_URL}${getSeriesHref(s.slug)}`,
        lastModified: s.updatedAt ?? now,
        changeFrequency: "monthly",
        priority: 0.5,
      }));

    return [
      baseEntry,
      ...staticPages,
      ...postEntries,
      ...categoryEntries,
      ...tagEntries,
      ...seriesEntries,
    ];
  } catch (error) {
    console.error(
      "[sitemap] Failed to list published posts:",
      (error as Error).message,
    );
    // Return base + static entries when database is unavailable
    return [baseEntry, ...staticPages];
  }
}
