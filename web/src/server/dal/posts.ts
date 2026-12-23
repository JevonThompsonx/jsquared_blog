import "server-only";

import { and, count, desc, eq, inArray, ne, or, sql } from "drizzle-orm";

import { getDb } from "@/lib/db";
import { slugify, toPostSlug } from "@/lib/utils";
import {
  categories,
  comments,
  mediaAssets,
  postImages,
  postTags,
  posts,
  tags,
} from "@/drizzle/schema";
import {
  getPostColumnCapabilities,
  type PostColumnCapabilities,
} from "@/server/dal/post-column-capabilities";

export async function hasPostViewCountColumn(): Promise<boolean> {
  return (await getPostColumnCapabilities()).viewCount;
}

function getViewCountSelection(hasViewCount: boolean) {
  return hasViewCount ? posts.viewCount : sql<number>`0`;
}

function getNullableSelection<TColumn>(isAvailable: boolean, column: TColumn) {
  return isAvailable ? column : sql<null>`null`;
}

function getPublishedPostSummarySelect(capabilities: PostColumnCapabilities) {
  return {
    id: posts.id,
    slug: posts.slug,
    title: posts.title,
    excerpt: posts.excerpt,
    contentFormat: posts.contentFormat,
    contentPlainText: posts.contentPlainText,
    category: categories.name,
    categorySlug: categories.slug,
    imageUrl: mediaAssets.secureUrl,
    imageWidth: mediaAssets.width,
    imageHeight: mediaAssets.height,
    imageAlt: mediaAssets.altText,
    layoutType: getNullableSelection(capabilities.layoutType, posts.layoutType),
    createdAt: posts.createdAt,
    updatedAt: posts.updatedAt,
    publishedAt: posts.publishedAt,
    externalGalleryUrl: posts.externalGalleryUrl,
    externalGalleryLabel: posts.externalGalleryLabel,
    locationName: getNullableSelection(
      capabilities.locationName,
      posts.locationName,
    ),
    locationLat: getNullableSelection(
      capabilities.locationLat,
      posts.locationLat,
    ),
    locationLng: getNullableSelection(
      capabilities.locationLng,
      posts.locationLng,
    ),
    locationZoom: getNullableSelection(
      capabilities.locationZoom,
      posts.locationZoom,
    ),
    songTitle: getNullableSelection(capabilities.songTitle, posts.songTitle),
    songArtist: getNullableSelection(capabilities.songArtist, posts.songArtist),
    songUrl: getNullableSelection(capabilities.songUrl, posts.songUrl),
    viewCount: getViewCountSelection(capabilities.viewCount),
  };
}

export type TagRecord = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
};

export type PublishedPostSummaryRecord = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  contentFormat: "tiptap-json" | "legacy-html";
  contentPlainText: string | null;
  category: string | null;
  categorySlug: string | null;
  imageUrl: string | null;
  imageWidth: number | null;
  imageHeight: number | null;
  imageAlt: string | null;
  layoutType:
    "standard" | "split-horizontal" | "split-vertical" | "hover" | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  locationName: string | null;
  locationLat: number | null;
  locationLng: number | null;
  locationZoom: number | null;
  externalGalleryUrl: string | null;
  externalGalleryLabel: string | null;
  songTitle: string | null;
  songArtist: string | null;
  songUrl: string | null;
  viewCount: number;
};

/** A single post detail record: the summary plus the full content columns. */
export type PublishedPostRecord = PublishedPostSummaryRecord & {
  contentJson: string;
  contentHtml: string | null;
  authorId?: string;
};

export type PublishedPostTagRecord = {
  postId: string;
  tagId: string;
  name: string;
  slug: string;
};

export type PublishedPostImageRecord = {
  id: string;
  imageUrl: string;
  altText: string | null;
  sortOrder: number;
  exifTakenAt?: Date | null;
  exifLat?: number | null;
  exifLng?: number | null;
  exifCameraMake?: string | null;
  exifCameraModel?: string | null;
  exifLensModel?: string | null;
  exifAperture?: number | null;
  exifShutterSpeed?: string | null;
  exifIso?: number | null;
};

export async function listPublishedPostRecords(
  limit: number,
  offset = 0,
): Promise<PublishedPostSummaryRecord[]> {
  const db = getDb();
  const capabilities = await getPostColumnCapabilities();

  return db
    .select(getPublishedPostSummarySelect(capabilities))
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(mediaAssets, eq(posts.featuredImageId, mediaAssets.id))
    .where(eq(posts.status, "published"))
    .orderBy(desc(posts.publishedAt), desc(posts.createdAt))
    .offset(offset)
    .limit(limit);
}

/**
 * Maximum allowed length for a search query at the DAL boundary.
 *
 * The Zod validator in the search route/page already caps at 200 chars, but
 * the DAL enforces the limit too as defense-in-depth — any future internal
 * caller (cron job, migration, etc.) gets the same guarantee.
 */
export const MAX_SEARCH_QUERY_LENGTH = 200;

/**
 * Escapes the three SQL LIKE special characters (backslash, percent, underscore)
 * in a user-supplied value so they match literally.
 *
 * Backslash MUST be escaped first; otherwise the subsequent wildcard escapes
 * would produce double-escaped backslashes. A single regex pass works because
 * the regex engine processes characters left-to-right: a `\` at position N
 * is replaced with `\\` before position N+1 is examined.
 *
 * Exported for unit testing the escape behavior in isolation.
 */
export function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}

export async function searchPublishedPostRecords(
  query: string,
  limit: number,
  offset = 0,
): Promise<PublishedPostSummaryRecord[]> {
  if (query.length > MAX_SEARCH_QUERY_LENGTH) {
    throw new Error(
      `search query exceeds maximum length of ${MAX_SEARCH_QUERY_LENGTH} characters (got ${query.length})`,
    );
  }

  const trimmed = query.trim();

  if (!trimmed) {
    return listPublishedPostRecords(limit, offset);
  }

  const db = getDb();
  const capabilities = await getPostColumnCapabilities();
  const pattern = `%${escapeLikePattern(trimmed.toLowerCase())}%`;

  const searchClause = or(
    sql`LOWER(${posts.title}) LIKE LOWER(${pattern}) ESCAPE '\\'`,
    sql`LOWER(COALESCE(${posts.excerpt}, '')) LIKE LOWER(${pattern}) ESCAPE '\\'`,
    sql`LOWER(COALESCE(${posts.contentPlainText}, '')) LIKE LOWER(${pattern}) ESCAPE '\\'`,
    sql`LOWER(${categories.name}) LIKE LOWER(${pattern}) ESCAPE '\\'`,
    sql`LOWER(${tags.name}) LIKE LOWER(${pattern}) ESCAPE '\\'`,
    capabilities.locationName
      ? sql`LOWER(COALESCE(${posts.locationName}, '')) LIKE LOWER(${pattern}) ESCAPE '\\'`
      : undefined,
  );

  return db
    .selectDistinct(getPublishedPostSummarySelect(capabilities))
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(mediaAssets, eq(posts.featuredImageId, mediaAssets.id))
    .leftJoin(postTags, eq(postTags.postId, posts.id))
    .leftJoin(tags, eq(postTags.tagId, tags.id))
    .where(and(eq(posts.status, "published"), searchClause))
    .orderBy(desc(posts.publishedAt), desc(posts.createdAt))
    .offset(offset)
    .limit(limit);
}

export async function listAllPublishedPostRecords(): Promise<
  PublishedPostSummaryRecord[]
> {
  const db = getDb();
  const capabilities = await getPostColumnCapabilities();

  return db
    .select(getPublishedPostSummarySelect(capabilities))
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(mediaAssets, eq(posts.featuredImageId, mediaAssets.id))
    .where(eq(posts.status, "published"))
    .orderBy(desc(posts.publishedAt), desc(posts.createdAt));
}

export async function listRecentPublishedPostRecords(
  limit: number,
  excludePostId?: string,
): Promise<PublishedPostSummaryRecord[]> {
  const db = getDb();
  const capabilities = await getPostColumnCapabilities();
  const whereClause = excludePostId
    ? and(eq(posts.status, "published"), ne(posts.id, excludePostId))
    : eq(posts.status, "published");

  return db
    .select(getPublishedPostSummarySelect(capabilities))
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(mediaAssets, eq(posts.featuredImageId, mediaAssets.id))
    .where(whereClause)
    .orderBy(desc(posts.publishedAt), desc(posts.createdAt))
    .limit(limit);
}

export async function listTagsByPostIds(
  postIds: string[],
): Promise<PublishedPostTagRecord[]> {
  if (postIds.length === 0) {
    return [];
  }

  const db = getDb();

  return db
    .select({
      postId: postTags.postId,
      tagId: tags.id,
      name: tags.name,
      slug: tags.slug,
    })
    .from(postTags)
    .innerJoin(tags, eq(postTags.tagId, tags.id))
    .where(inArray(postTags.postId, postIds));
}

export async function listCommentCountsByPostIds(
  postIds: string[],
): Promise<Map<string, number>> {
  if (postIds.length === 0) {
    return new Map();
  }

  const db = getDb();
  const rows = await db
    .select({ postId: comments.postId, commentCount: count(comments.id) })
    .from(comments)
    .where(
      and(
        inArray(comments.postId, postIds),
        eq(comments.visibility, "visible"),
      ),
    )
    .groupBy(comments.postId);

  return new Map(rows.map((row) => [row.postId, row.commentCount]));
}

function getPostDetailSelect(capabilities: PostColumnCapabilities) {
  return {
    ...getPublishedPostSummarySelect(capabilities),
    contentJson: posts.contentJson,
    contentHtml: posts.contentHtml,
    authorId: posts.authorId,
  };
}

export async function getPublishedPostRecordBySlug(
  slug: string,
): Promise<PublishedPostRecord | null> {
  const db = getDb();
  const capabilities = await getPostColumnCapabilities();
  const postDetailSelect = getPostDetailSelect(capabilities);

  // Exact match (fast, indexed)
  const exactRows = await db
    .select(postDetailSelect)
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(mediaAssets, eq(posts.featuredImageId, mediaAssets.id))
    .where(and(eq(posts.slug, slug), eq(posts.status, "published")))
    .limit(1);

  if (exactRows[0]) {
    return exactRows[0];
  }

  // Canonical fallback: legacy slugs may contain accents, punctuation, or
  // repeated separators that slugify() rewrites when links are built (e.g.
  // "Café & Mountains!" → "cafe-mountains"). SQLite cannot reproduce slugify(),
  // so compare published slug/title rows in JS with the same toPostSlug() used
  // for links. Only reached when the exact match misses, so the scan is rare.
  const candidates = await db
    .select({ id: posts.id, slug: posts.slug, title: posts.title })
    .from(posts)
    .where(eq(posts.status, "published"));

  const requestedSlug = slugify(slug);
  const canonicalMatch = candidates.find(
    (post) => toPostSlug(post) === requestedSlug,
  );

  if (!canonicalMatch) {
    return null;
  }

  const canonicalRows = await db
    .select(postDetailSelect)
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(mediaAssets, eq(posts.featuredImageId, mediaAssets.id))
    .where(and(eq(posts.id, canonicalMatch.id), eq(posts.status, "published")))
    .limit(1);

  return canonicalRows[0] ?? null;
}

export async function listTagsForPost(
  postId: string,
): Promise<PublishedPostTagRecord[]> {
  return listTagsByPostIds([postId]);
}

export async function getTagBySlug(slug: string): Promise<TagRecord | null> {
  const db = getDb();
  const rows = await db
    .select({
      id: tags.id,
      name: tags.name,
      slug: tags.slug,
      description: tags.description,
    })
    .from(tags)
    .where(eq(tags.slug, slug))
    .limit(1);
  return rows[0] ?? null;
}

export async function listPublishedPostRecordsByCategory(
  categorySlug: string,
  limit: number,
  offset = 0,
): Promise<PublishedPostSummaryRecord[]> {
  const db = getDb();
  const capabilities = await getPostColumnCapabilities();
  return db
    .select(getPublishedPostSummarySelect(capabilities))
    .from(posts)
    .innerJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(mediaAssets, eq(posts.featuredImageId, mediaAssets.id))
    .where(
      and(eq(posts.status, "published"), eq(categories.slug, categorySlug)),
    )
    .orderBy(desc(posts.publishedAt), desc(posts.createdAt))
    .offset(offset)
    .limit(limit);
}

export async function countPublishedPostsByCategory(
  categorySlug: string,
): Promise<number> {
  const db = getDb();
  const rows = await db
    .select({ n: count() })
    .from(posts)
    .innerJoin(categories, eq(posts.categoryId, categories.id))
    .where(
      and(eq(posts.status, "published"), eq(categories.slug, categorySlug)),
    );
  return Number(rows[0]?.n ?? 0);
}

export async function listPublishedPostRecordsByTagSlug(
  tagSlug: string,
  limit: number,
  offset = 0,
): Promise<PublishedPostSummaryRecord[]> {
  const db = getDb();
  const capabilities = await getPostColumnCapabilities();
  return db
    .select(getPublishedPostSummarySelect(capabilities))
    .from(posts)
    .innerJoin(postTags, eq(postTags.postId, posts.id))
    .innerJoin(tags, eq(postTags.tagId, tags.id))
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(mediaAssets, eq(posts.featuredImageId, mediaAssets.id))
    .where(and(eq(posts.status, "published"), eq(tags.slug, tagSlug)))
    .orderBy(desc(posts.publishedAt), desc(posts.createdAt))
    .offset(offset)
    .limit(limit);
}

export async function listPublishedPostRecordsByTagSlugs(
  tagSlugs: string[],
  limit: number,
  excludePostId?: string,
): Promise<PublishedPostSummaryRecord[]> {
  if (tagSlugs.length === 0) {
    return [];
  }

  const db = getDb();
  const capabilities = await getPostColumnCapabilities();
  const whereClause = excludePostId
    ? and(
        eq(posts.status, "published"),
        inArray(tags.slug, tagSlugs),
        ne(posts.id, excludePostId),
      )
    : and(eq(posts.status, "published"), inArray(tags.slug, tagSlugs));

  return db
    .selectDistinct(getPublishedPostSummarySelect(capabilities))
    .from(posts)
    .innerJoin(postTags, eq(postTags.postId, posts.id))
    .innerJoin(tags, eq(postTags.tagId, tags.id))
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(mediaAssets, eq(posts.featuredImageId, mediaAssets.id))
    .where(whereClause)
    .orderBy(desc(posts.publishedAt), desc(posts.createdAt))
    .limit(limit);
}

export async function countPublishedPostsByTagSlug(
  tagSlug: string,
): Promise<number> {
  const db = getDb();
  const rows = await db
    .select({ n: count() })
    .from(posts)
    .innerJoin(postTags, eq(postTags.postId, posts.id))
    .innerJoin(tags, eq(postTags.tagId, tags.id))
    .where(and(eq(posts.status, "published"), eq(tags.slug, tagSlug)));
  return Number(rows[0]?.n ?? 0);
}

export type AnyStatusPostRecord = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  contentJson: string;
  contentFormat: "tiptap-json" | "legacy-html";
  contentHtml: string | null;
  contentPlainText: string | null;
  status: "draft" | "published" | "scheduled";
  scheduledPublishTime: Date | null;
  category: string | null;
  categorySlug: string | null;
  imageUrl: string | null;
  layoutType:
    "standard" | "split-horizontal" | "split-vertical" | "hover" | null;
  createdAt: Date;
  updatedAt: Date;
  publishedAt: Date | null;
  locationName: string | null;
  locationLat: number | null;
  locationLng: number | null;
  locationZoom: number | null;
  externalGalleryUrl: string | null;
  externalGalleryLabel: string | null;
  songTitle: string | null;
  songArtist: string | null;
  songUrl: string | null;
  viewCount: number;
  authorId: string;
};

export async function getAnyPostRecordById(
  id: string,
): Promise<AnyStatusPostRecord | null> {
  const db = getDb();
  const capabilities = await getPostColumnCapabilities();

  const rows = await db
    .select({
      id: posts.id,
      slug: posts.slug,
      title: posts.title,
      excerpt: posts.excerpt,
      contentJson: posts.contentJson,
      contentFormat: posts.contentFormat,
      contentHtml: posts.contentHtml,
      contentPlainText: posts.contentPlainText,
      status: posts.status,
      scheduledPublishTime: posts.scheduledPublishTime,
      category: categories.name,
      categorySlug: categories.slug,
      imageUrl: mediaAssets.secureUrl,
      layoutType: getNullableSelection(
        capabilities.layoutType,
        posts.layoutType,
      ),
      createdAt: posts.createdAt,
      updatedAt: posts.updatedAt,
      publishedAt: posts.publishedAt,
      externalGalleryUrl: posts.externalGalleryUrl,
      externalGalleryLabel: posts.externalGalleryLabel,
      locationName: getNullableSelection(
        capabilities.locationName,
        posts.locationName,
      ),
      locationLat: getNullableSelection(
        capabilities.locationLat,
        posts.locationLat,
      ),
      locationLng: getNullableSelection(
        capabilities.locationLng,
        posts.locationLng,
      ),
      locationZoom: getNullableSelection(
        capabilities.locationZoom,
        posts.locationZoom,
      ),
      songTitle: getNullableSelection(capabilities.songTitle, posts.songTitle),
      songArtist: getNullableSelection(
        capabilities.songArtist,
        posts.songArtist,
      ),
      songUrl: getNullableSelection(capabilities.songUrl, posts.songUrl),
      viewCount: getViewCountSelection(capabilities.viewCount),
      authorId: posts.authorId,
    })
    .from(posts)
    .leftJoin(categories, eq(posts.categoryId, categories.id))
    .leftJoin(mediaAssets, eq(posts.featuredImageId, mediaAssets.id))
    .where(eq(posts.id, id))
    .limit(1);

  return rows[0] ?? null;
}

export type AuthoredPostRecord = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  publishedAt: Date | null;
  createdAt: Date;
};

export async function listPublishedPostsByAuthorId(
  authorId: string,
  limit: number,
): Promise<AuthoredPostRecord[]> {
  const db = getDb();

  return db
    .select({
      id: posts.id,
      title: posts.title,
      slug: posts.slug,
      excerpt: posts.excerpt,
      publishedAt: posts.publishedAt,
      createdAt: posts.createdAt,
    })
    .from(posts)
    .where(and(eq(posts.authorId, authorId), eq(posts.status, "published")))
    .orderBy(desc(posts.publishedAt), desc(posts.createdAt))
    .limit(limit);
}

export async function listImagesForPost(
  postId: string,
): Promise<PublishedPostImageRecord[]> {
  const db = getDb();

  return db
    .select({
      id: postImages.id,
      imageUrl: mediaAssets.secureUrl,
      altText: mediaAssets.altText,
      sortOrder: postImages.sortOrder,
      exifTakenAt: mediaAssets.exifTakenAt,
      exifLat: mediaAssets.exifLat,
      exifLng: mediaAssets.exifLng,
      exifCameraMake: mediaAssets.exifCameraMake,
      exifCameraModel: mediaAssets.exifCameraModel,
      exifLensModel: mediaAssets.exifLensModel,
      exifAperture: mediaAssets.exifAperture,
      exifShutterSpeed: mediaAssets.exifShutterSpeed,
      exifIso: mediaAssets.exifIso,
    })
    .from(postImages)
    .innerJoin(mediaAssets, eq(postImages.mediaAssetId, mediaAssets.id))
    .where(eq(postImages.postId, postId))
    .orderBy(postImages.sortOrder);
}
