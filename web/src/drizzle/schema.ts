import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

export const series = sqliteTable("series", {
  id: text("id").primaryKey(),
  title: text("title").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const users = sqliteTable(
  "users",
  {
    id: text("id").primaryKey(),
    primaryEmail: text("primary_email").notNull(),
    /** Identity-provider display name; profiles.displayName remains the public name. */
    name: text("name").notNull().default(""),
    emailVerified: integer("email_verified", { mode: "boolean" })
      .notNull()
      .default(false),
    image: text("image"),
    role: text("role", { enum: ["reader", "author", "admin"] })
      .notNull()
      .default("reader"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    primaryEmailUnique: uniqueIndex("users_primary_email_unique").on(
      table.primaryEmail,
    ),
    // WorkOS resolves identities case-insensitively (`lower(primary_email)`),
    // so the database must enforce the same invariant.
    primaryEmailLowerUnique: uniqueIndex("users_primary_email_lower_unique").on(
      sql`lower(${table.primaryEmail})`,
    ),
  }),
);

export const profiles = sqliteTable("profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id),
  displayName: text("display_name").notNull(),
  avatarUrl: text("avatar_url"),
  bio: text("bio"),
  themePreference: text("theme_preference"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const authAccounts = sqliteTable(
  "auth_accounts",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    provider: text("provider", {
      enum: ["supabase", "github", "workos"],
    }).notNull(),
    providerUserId: text("provider_user_id").notNull(),
    providerEmail: text("provider_email"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    userIdIdx: index("auth_accounts_user_id_idx").on(table.userId),
    providerSubjectUnique: uniqueIndex(
      "auth_accounts_provider_subject_unique",
    ).on(table.provider, table.providerUserId),
  }),
);

export const categories = sqliteTable("categories", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const mediaAssets = sqliteTable(
  "media_assets",
  {
    id: text("id").primaryKey(),
    ownerUserId: text("owner_user_id")
      .notNull()
      .references(() => users.id),
    provider: text("provider", {
      enum: ["cloudinary", "supabase", "local"],
    }).notNull(),
    publicId: text("public_id").notNull(),
    secureUrl: text("secure_url").notNull(),
    resourceType: text("resource_type", { enum: ["image", "video"] })
      .notNull()
      .default("image"),
    format: text("format"),
    width: integer("width"),
    height: integer("height"),
    bytes: integer("bytes"),
    altText: text("alt_text"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    // EXIF metadata extracted at upload time (nullable — not all images have EXIF)
    exifTakenAt: integer("exif_taken_at", { mode: "timestamp_ms" }),
    exifLat: real("exif_lat"),
    exifLng: real("exif_lng"),
    exifCameraMake: text("exif_camera_make"),
    exifCameraModel: text("exif_camera_model"),
    exifLensModel: text("exif_lens_model"),
    exifAperture: real("exif_aperture"),
    exifShutterSpeed: text("exif_shutter_speed"),
    exifIso: integer("exif_iso"),
  },
  (table) => ({
    ownerUserIdIdx: index("media_assets_owner_user_id_idx").on(
      table.ownerUserId,
    ),
  }),
);

export const posts = sqliteTable(
  "posts",
  {
    id: text("id").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull().unique(),
    contentJson: text("content_json").notNull(),
    contentFormat: text("content_format", {
      enum: ["tiptap-json", "legacy-html"],
    })
      .notNull()
      .default("tiptap-json"),
    contentHtml: text("content_html"),
    contentPlainText: text("content_plain_text"),
    excerpt: text("excerpt"),
    status: text("status", { enum: ["draft", "published", "scheduled"] })
      .notNull()
      .default("draft"),
    layoutType: text("layout_type", {
      enum: ["standard", "split-horizontal", "split-vertical", "hover"],
    }).default("standard"),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }),
    scheduledPublishTime: integer("scheduled_publish_time", {
      mode: "timestamp_ms",
    }),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    categoryId: text("category_id").references(() => categories.id),
    seriesId: text("series_id").references(() => series.id),
    seriesOrder: integer("series_order"),
    featuredImageId: text("featured_image_id").references(() => mediaAssets.id),
    externalGalleryUrl: text("external_gallery_url"),
    externalGalleryLabel: text("external_gallery_label"),
    locationName: text("location_name"),
    locationLat: real("location_lat"),
    locationLng: real("location_lng"),
    locationZoom: integer("location_zoom"),
    iovanderUrl: text("ioverlander_url"),
    songTitle: text("song_title"),
    songArtist: text("song_artist"),
    songUrl: text("song_url"),
    viewCount: integer("view_count").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    slugIndex: index("posts_slug_idx").on(table.slug),
    statusIndex: index("posts_status_idx").on(table.status),
    publishedAtIndex: index("posts_published_at_idx").on(table.publishedAt),
    authorIndex: index("posts_author_id_idx").on(table.authorId),
    seriesIndex: index("posts_series_id_idx").on(table.seriesId),
    contentFormatIndex: index("posts_content_format_idx").on(
      table.contentFormat,
    ),
    // 6.D.1: FK columns missing indexes
    categoryIdIdx: index("posts_category_id_idx").on(table.categoryId),
    // 6.D.2: composite index speeds up published feed query (status='published' ORDER BY published_at DESC)
    statusPublishedAtIdx: index("posts_status_published_at_idx").on(
      table.status,
      table.publishedAt,
    ),
    // 6.D.3: index for scheduled-publish cron (scheduled_publish_time <= now AND status='scheduled')
    scheduledPublishTimeIdx: index("posts_scheduled_publish_time_idx").on(
      table.scheduledPublishTime,
    ),
  }),
);

export const postPreviewTokens = sqliteTable(
  "post_preview_tokens",
  {
    id: text("id").primaryKey(),
    tokenHash: text("token_hash").notNull().unique(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id),
    issuedByUserId: text("issued_by_user_id")
      .notNull()
      .references(() => users.id),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
    lastUsedAt: integer("last_used_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    tokenHashIndex: index("post_preview_tokens_token_hash_idx").on(
      table.tokenHash,
    ),
    postIndex: index("post_preview_tokens_post_id_idx").on(table.postId),
    issuedByIndex: index("post_preview_tokens_issued_by_user_id_idx").on(
      table.issuedByUserId,
    ),
    expiresAtIndex: index("post_preview_tokens_expires_at_idx").on(
      table.expiresAt,
    ),
  }),
);

export const postImages = sqliteTable(
  "post_images",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id),
    mediaAssetId: text("media_asset_id")
      .notNull()
      .references(() => mediaAssets.id),
    sortOrder: integer("sort_order").notNull().default(0),
    focalX: integer("focal_x"),
    focalY: integer("focal_y"),
    caption: text("caption"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    postIdIdx: index("post_images_post_id_idx").on(table.postId),
    mediaAssetIdIdx: index("post_images_media_asset_id_idx").on(
      table.mediaAssetId,
    ),
  }),
);

export const tags = sqliteTable("tags", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  description: text("description"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const wishlistPlaces = sqliteTable(
  "wishlist_places",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    locationName: text("location_name").notNull(),
    description: text("description"),
    locationLat: real("location_lat").notNull(),
    locationLng: real("location_lng").notNull(),
    locationZoom: integer("location_zoom").notNull().default(8),
    sortOrder: integer("sort_order").notNull().default(0),
    visited: integer("visited", { mode: "boolean" }).notNull().default(false),
    isPublic: integer("is_public", { mode: "boolean" })
      .notNull()
      .default(false),
    externalUrl: text("external_url"),
    visitedYear: integer("visited_year"),
    imageUrl: text("image_url"),
    detailSlug: text("detail_slug").unique(),
    linkedPostId: text("linked_post_id").references(() => posts.id),
    itemType: text("item_type", { enum: ["single", "multi"] })
      .notNull()
      .default("single"),
    detailLevel: text("detail_level", { enum: ["full_page", "name_location"] })
      .notNull()
      .default("full_page"),
    isPinned: integer("is_pinned", { mode: "boolean" })
      .notNull()
      .default(false),
    parentId: text("parent_id").references((): any => wishlistPlaces.id),
    createdByUserId: text("created_by_user_id")
      .notNull()
      .references(() => users.id),
    /** AdventureLog location id for the two-way sync (see ADR D5). */
    adventurelogLocationId: text("adventurelog_location_id").unique(),
    /** Last AdventureLog updated_at/version this row was reconciled against. */
    adventurelogUpdatedAt: integer("adventurelog_updated_at", {
      mode: "timestamp_ms",
    }),
    adventurelogSyncedAt: integer("adventurelog_synced_at", {
      mode: "timestamp_ms",
    }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    createdByUserIdIdx: index("wishlist_places_created_by_user_id_idx").on(
      table.createdByUserId,
    ),
    sortOrderIdx: index("wishlist_places_sort_order_idx").on(table.sortOrder),
    isPublicIdx: index("wishlist_places_is_public_idx").on(table.isPublic),
    parentIdIdx: index("wishlist_places_parent_id_idx").on(table.parentId),
    itemTypeIdx: index("wishlist_places_item_type_idx").on(table.itemType),
    linkedPostIdIdx: index("wishlist_places_linked_post_id_idx").on(
      table.linkedPostId,
    ),
  }),
);

export const postTags = sqliteTable(
  "post_tags",
  {
    postId: text("post_id")
      .notNull()
      .references(() => posts.id),
    tagId: text("tag_id")
      .notNull()
      .references(() => tags.id),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.postId, table.tagId] }),
    tagIdIdx: index("post_tags_tag_id_idx").on(table.tagId),
  }),
);

export const comments = sqliteTable(
  "comments",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id),
    authorId: text("author_id")
      .notNull()
      .references(() => users.id),
    content: text("content").notNull(),
    parentId: text("parent_id"),
    visibility: text("visibility", { enum: ["visible", "hidden", "deleted"] })
      .notNull()
      .default("visible"),
    isFlagged: integer("is_flagged", { mode: "boolean" })
      .notNull()
      .default(false),
    moderatedAt: integer("moderated_at", { mode: "timestamp_ms" }),
    moderatedByUserId: text("moderated_by_user_id").references(() => users.id),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    postIdIdx: index("comments_post_id_idx").on(table.postId),
    authorIdIdx: index("comments_author_id_idx").on(table.authorId),
  }),
);

export const commentLikes = sqliteTable(
  "comment_likes",
  {
    commentId: text("comment_id")
      .notNull()
      .references(() => comments.id),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.commentId, table.userId] }),
  }),
);

export const postBookmarks = sqliteTable(
  "post_bookmarks",
  {
    postId: text("post_id")
      .notNull()
      .references(() => posts.id),
    userId: text("user_id")
      .notNull()
      .references(() => users.id),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    pk: primaryKey({ columns: [table.postId, table.userId] }),
    userIdx: index("post_bookmarks_user_id_idx").on(table.userId),
  }),
);

export const seasons = sqliteTable(
  "seasons",
  {
    id: text("id").primaryKey(),
    seasonKey: text("season_key").notNull().unique(),
    displayName: text("display_name").notNull(),
    createdByUserId: text("created_by_user_id")
      .notNull()
      .references(() => users.id),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    createdByUserIdIdx: index("seasons_created_by_user_id_idx").on(
      table.createdByUserId,
    ),
  }),
);

export const postLinks = sqliteTable(
  "post_links",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id),
    label: text("label").notNull(),
    url: text("url").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    postIdIdx: index("post_links_post_id_idx").on(table.postId),
  }),
);

export const postRevisions = sqliteTable(
  "post_revisions",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id),
    revisionNum: integer("revision_num").notNull(),
    title: text("title").notNull(),
    contentJson: text("content_json").notNull(),
    excerpt: text("excerpt"),
    layoutType: text("layout_type", {
      enum: ["standard", "split-horizontal", "split-vertical", "hover"],
    }),
    categoryId: text("category_id").references(() => categories.id),
    featuredImageId: text("featured_image_id").references(() => mediaAssets.id),
    locationName: text("location_name"),
    locationLat: real("location_lat"),
    locationLng: real("location_lng"),
    locationZoom: integer("location_zoom"),
    songTitle: text("song_title"),
    songArtist: text("song_artist"),
    songUrl: text("song_url"),
    savedByUserId: text("saved_by_user_id")
      .notNull()
      .references(() => users.id),
    savedAt: integer("saved_at", { mode: "timestamp_ms" }).notNull(),
    label: text("label"),
  },
  (table) => ({
    postRevNumIdx: index("post_revisions_post_id_revision_num_idx").on(
      table.postId,
      table.revisionNum,
    ),
    postSavedAtIdx: index("post_revisions_post_id_saved_at_idx").on(
      table.postId,
      table.savedAt,
    ),
  }),
);

/**
 * Append-only record that an account deletion happened. It deliberately keeps
 * no identifying data: the user id and email are SHA-256 hashes and only
 * aggregate counts are stored, so the trail survives the deletion without
 * retaining the person's data.
 */
export const accountDeletionAudit = sqliteTable(
  "account_deletion_audit",
  {
    id: text("id").primaryKey(),
    userIdHash: text("user_id_hash").notNull(),
    emailHash: text("email_hash").notNull(),
    deletedAt: integer("deleted_at", { mode: "timestamp_ms" }).notNull(),
    commentsDeleted: integer("comments_deleted").notNull().default(0),
    commentLikesDeleted: integer("comment_likes_deleted").notNull().default(0),
    bookmarksDeleted: integer("bookmarks_deleted").notNull().default(0),
    authAccountsDeleted: integer("auth_accounts_deleted").notNull().default(0),
    profileDeleted: integer("profile_deleted", { mode: "boolean" })
      .notNull()
      .default(false),
  },
  (table) => ({
    deletedAtIdx: index("account_deletion_audit_deleted_at_idx").on(
      table.deletedAt,
    ),
    emailHashIdx: index("account_deletion_audit_email_hash_idx").on(
      table.emailHash,
    ),
  }),
);

// ---------------------------------------------------------------------------
// Legacy Better Auth tables, retained for one code-rollback cycle. WorkOS uses
// auth_accounts and the host-scoped wos-session cookie instead.
// ---------------------------------------------------------------------------

export const betterAuthSessions = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
  },
  (table) => ({
    userIdIdx: index("session_user_id_idx").on(table.userId),
  }),
);

export const betterAuthAccounts = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", {
      mode: "timestamp_ms",
    }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", {
      mode: "timestamp_ms",
    }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    userIdIdx: index("account_user_id_idx").on(table.userId),
  }),
);

export const betterAuthVerifications = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    identifierIdx: index("verification_identifier_idx").on(table.identifier),
  }),
);

// ---------------------------------------------------------------------------
// AdventureLog travel integration (see docs/ADVENTURELOG-INTEGRATION.md).
// AdventureLog keeps its own PostgreSQL database; these tables only hold the
// blog-side publishing allowlist and post links.
// ---------------------------------------------------------------------------

export const travelPublishedTrips = sqliteTable(
  "travel_published_trips",
  {
    id: text("id").primaryKey(),
    /** AdventureLog collection id (UUID). */
    collectionId: text("collection_id").notNull().unique(),
    slug: text("slug").notNull().unique(),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }).notNull(),
    /** Per-field display flags for the public page. */
    showCosts: integer("show_costs", { mode: "boolean" })
      .notNull()
      .default(false),
    showReservations: integer("show_reservations", { mode: "boolean" })
      .notNull()
      .default(false),
    showNotes: integer("show_notes", { mode: "boolean" })
      .notNull()
      .default(true),
    publishedByUserId: text("published_by_user_id")
      .notNull()
      .references(() => users.id),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    publishedAtIndex: index("travel_published_trips_published_at_idx").on(
      table.publishedAt,
    ),
    publishedByIdx: index("travel_published_trips_published_by_idx").on(
      table.publishedByUserId,
    ),
  }),
);

export const postTravelLinks = sqliteTable(
  "post_travel_links",
  {
    id: text("id").primaryKey(),
    postId: text("post_id")
      .notNull()
      .references(() => posts.id),
    targetType: text("target_type", { enum: ["trip", "location"] }).notNull(),
    /** AdventureLog collection id for a trip, location id for a location. */
    targetId: text("target_id").notNull(),
    label: text("label"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => ({
    postIdIdx: index("post_travel_links_post_id_idx").on(table.postId),
    targetIdx: index("post_travel_links_target_idx").on(
      table.targetType,
      table.targetId,
    ),
    postTargetUnique: uniqueIndex("post_travel_links_post_target_unique").on(
      table.postId,
      table.targetType,
      table.targetId,
    ),
  }),
);
