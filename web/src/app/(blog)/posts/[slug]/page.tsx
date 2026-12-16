export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import type { BlogPost } from "@/types/blog";

import { AuthorCard } from "@/components/blog/author-card";
import { BookmarkButton } from "@/components/blog/bookmark-button";
import { CdnImage } from "@/components/blog/cdn-image";
import { Comments } from "@/components/blog/comments";
import { ShareButtons } from "@/components/blog/share-buttons";
import { PostGallery } from "@/components/blog/post-gallery";
import { PostMapClient } from "@/components/blog/post-map-client";
import { PostLinks } from "@/components/blog/post-links";
import { PostAlbumLink } from "@/components/blog/post-album-link";
import { PostTravelLinks } from "@/components/blog/post-travel-links";
import { PostSongMetadata } from "@/components/blog/post-song-metadata";
import { ProseContent } from "@/components/blog/prose-content";
import { ReadingProgressBar } from "@/components/blog/reading-progress-bar";
import { PostViewTracker } from "@/components/blog/post-view-tracker";
import {
  htmlToPlainText,
  processHeadings,
  sanitizeRichTextHtml,
} from "@/lib/content";
import {
  cdnImageUrl,
  cdnSocialImageUrl,
  SOCIAL_IMAGE_HEIGHT,
  SOCIAL_IMAGE_WIDTH,
} from "@/lib/cloudinary/transform";
import {
  buildMetaDescription,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_WIDTH,
} from "@/lib/seo";
import { getPostDates } from "@/lib/post-dates";
import { TableOfContents } from "@/components/blog/table-of-contents";
import {
  getCanonicalPostUrl,
  getCategoryHref,
  getTagHref,
  getPostHref,
} from "@/lib/utils";
import { PostDate } from "@/components/blog/post-date";
import { getAdminServerSession } from "@/lib/auth/session";
import { getPublicEnv } from "@/lib/env";
import {
  getPublishedPostBySlug,
  getRelatedPosts,
} from "@/server/queries/posts";
import { getSeriesNavForPost } from "@/server/dal/series";
import { SeriesNav } from "@/components/blog/series-nav";
import { getPublicAuthorProfileById } from "@/server/dal/profiles";

import PostHead from "./head";
import { normalizePostSlug } from "./slug";

type PostPageProps = {
  params: Promise<{ slug: string }>;
};

// Relative path is resolved against the root layout's metadataBase, keeping the
// canonical host in one place. The file is a verified 1200×630 JPEG.
const DEFAULT_SOCIAL_IMAGE: {
  url: string;
  width: number;
  height: number;
  type: string;
  alt: string;
} = {
  url: "/images/og-default.jpg",
  width: DEFAULT_OG_IMAGE_WIDTH,
  height: DEFAULT_OG_IMAGE_HEIGHT,
  type: "image/jpeg",
  alt: "J²Adventures — travel stories from the road",
};

export async function generateMetadata({
  params,
}: PostPageProps): Promise<Metadata> {
  const { slug: rawSlug } = await params;
  const slug = normalizePostSlug(rawSlug);

  if (!slug) {
    return {};
  }

  const post = await getPublishedPostBySlug(slug);
  if (!post) {
    // Pre-streaming 404: returning empty metadata would let the response start
    // with a 200 status even though the page below calls notFound().
    notFound();
  }

  const description = buildMetaDescription({
    description: htmlToPlainText(post.description),
    fallback: post.title,
  });
  const dates = getPostDates(post);
  const canonical = getCanonicalPostUrl(post);
  const socialImage = cdnSocialImageUrl(post.imageUrl);
  const ogImage = socialImage
    ? {
        url: socialImage,
        width: SOCIAL_IMAGE_WIDTH,
        height: SOCIAL_IMAGE_HEIGHT,
        type: "image/jpeg",
        alt: post.title,
      }
    : DEFAULT_SOCIAL_IMAGE;

  return {
    title: post.title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      title: post.title,
      description,
      type: "article",
      url: canonical,
      publishedTime: dates.published,
      modifiedTime: dates.modified,
      images: [ogImage],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description,
      images: [ogImage.url],
    },
  };
}

export default async function PostPage({ params }: PostPageProps) {
  const { slug: rawSlug } = await params;
  const slug = normalizePostSlug(rawSlug);

  if (!slug) {
    notFound();
  }

  const [post, adminSession] = await Promise.all([
    getPublishedPostBySlug(slug),
    getAdminServerSession(),
  ]);

  if (!post) {
    notFound();
  }

  const isAdmin = adminSession?.user?.role === "admin";
  const postDates = getPostDates(post);
  const sanitized = sanitizeRichTextHtml(post.description);
  const { html: safeDescription, headings } = processHeadings(sanitized);
  const readingTime = Math.max(1, post.readingTimeMinutes ?? 0);
  const { NEXT_PUBLIC_STADIA_MAPS_API_KEY } = getPublicEnv();
  const [seriesNav, authorProfile] = await Promise.all([
    getSeriesNavForPost(post.id),
    post.authorId
      ? getPublicAuthorProfileById(post.authorId)
      : Promise.resolve(null),
  ]);

  // Extract <img> tags from prose HTML so they can be included in the gallery lightbox.
  // Each inline image gets a data-gallery-idx attribute pointing to its slot in allImages
  // (offset = 1 featured + post_images.length).
  const galleryOffset = (post.imageUrl ? 1 : 0) + post.images.length;
  type InlineImage = { imageUrl: string; altText: string | null };
  const inlineImages: InlineImage[] = [];
  const proseHtml = safeDescription.replace(
    /<img\b([^>]*)>/gi,
    (match, attrs: string) => {
      const srcMatch = /src="([^"]*)"/.exec(attrs);
      if (!srcMatch) return match;
      const altMatch = /alt="([^"]*)"/.exec(attrs);
      const idx = galleryOffset + inlineImages.length;
      inlineImages.push({
        imageUrl: cdnImageUrl(srcMatch[1], 1600) ?? srcMatch[1],
        altText: altMatch?.[1] ?? null,
      });
      // Insert data-gallery-idx before the closing >
      return `<img${attrs} data-gallery-idx="${idx}">`;
    },
  );

  const locationData =
    post.locationLat !== null &&
    post.locationLng !== null &&
    NEXT_PUBLIC_STADIA_MAPS_API_KEY
      ? {
          apiKey: NEXT_PUBLIC_STADIA_MAPS_API_KEY,
          lat: post.locationLat,
          lng: post.locationLng,
          zoom: post.locationZoom ?? 10,
          locationName: post.locationName ?? "",
        }
      : null;
  const hasMedia = post.imageUrl || post.images.length > 0;

  const canonicalUrl = getCanonicalPostUrl(post);

  return (
    <main
      id="main-content"
      className="min-h-screen pb-16 pt-20 sm:pt-24"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <PostHead params={params} />
      <PostViewTracker postId={post.id} />

      <ReadingProgressBar />
      <div className="container mx-auto mt-4 max-w-4xl px-4 sm:mt-6 sm:px-6 lg:px-8">
        {/* Breadcrumb + admin edit */}
        <div className="mb-4 flex items-center justify-between gap-4">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 overflow-x-auto whitespace-nowrap text-sm text-[var(--text-secondary)]"
          >
            <Link
              className="font-medium text-[var(--accent)] hover:underline"
              href="/"
            >
              Home
            </Link>
            <span aria-hidden="true" className="text-[var(--border)]">
              /
            </span>
            {post.category ? (
              <>
                <Link
                  className="font-medium text-[var(--accent)] hover:underline"
                  href={getCategoryHref(post.category)}
                >
                  {post.category}
                </Link>
                <span aria-hidden="true" className="text-[var(--border)]">
                  /
                </span>
              </>
            ) : null}
            <span className="text-[var(--text-primary)] font-medium truncate max-w-[18ch]">
              {post.title}
            </span>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            {!isAdmin ? <BookmarkButton postId={post.id} /> : null}
            {isAdmin ? (
              <Link
                className="rounded-full border border-[var(--primary)] px-3 py-1 text-xs font-semibold text-[var(--primary)] transition-colors hover:bg-[var(--primary)] hover:text-[var(--on-primary)]"
                href={`/admin?postId=${encodeURIComponent(post.id)}`}
              >
                Edit post
              </Link>
            ) : null}
          </div>
        </div>

        {/* Article card */}
        <article
          id="article-top"
          className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-2xl"
        >
          {/* Hero image + gallery — full-width at top of card */}
          {hasMedia ? (
            <PostGallery
              featuredImageUrl={post.imageUrl}
              images={post.images}
              inlineImages={inlineImages.length > 0 ? inlineImages : undefined}
              postTitle={post.title}
            />
          ) : null}

          {/* Article header */}
          <div className="px-5 pb-6 pt-7 sm:px-10 sm:pt-9">
            {/* Meta row */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-[var(--text-secondary)]">
              {post.category ? (
                <Link
                  className="font-semibold uppercase tracking-[0.14em] text-[var(--accent)] text-xs hover:underline"
                  href={getCategoryHref(post.category)}
                >
                  {post.category}
                </Link>
              ) : null}
              {post.category ? (
                <span className="text-[var(--border)]">·</span>
              ) : null}
              <PostDate
                className="tabular-nums"
                dateString={postDates.published}
              />
              <span className="text-[var(--border)]">·</span>
              <span>{readingTime} min read</span>
              <span className="text-[var(--border)]">·</span>
              <span>{post.viewCount ?? 0} views</span>
            </div>

            {/* Title */}
            <h1 className="mt-3 text-balance text-3xl font-bold leading-[1.1] tracking-tight text-[var(--text-primary)] sm:text-4xl lg:text-5xl">
              {post.title}
            </h1>

            {/* Tags */}
            {post.tags.length > 0 ? (
              <div className="mt-5 flex flex-wrap gap-2">
                {post.tags.map((tag) => (
                  <Link
                    key={tag.id}
                    className="rounded-full border border-[var(--border)] bg-[var(--background)] px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--accent)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--accent-soft)]"
                    href={getTagHref(tag.slug)}
                  >
                    {tag.name}
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          {/* Divider */}
          <div className="mx-5 h-px bg-gradient-to-r from-transparent via-[var(--border)] to-transparent sm:mx-10" />

          {/* Prose content */}
          <div className="px-5 py-9 sm:px-10">
            <div className="mx-auto max-w-[68ch]">
              {seriesNav ? <SeriesNav nav={seriesNav} /> : null}
              {headings.length >= 2 ? (
                <TableOfContents headings={headings} />
              ) : null}
              <PostSongMetadata song={post.song ?? null} />
              <ProseContent
                className="prose-content text-[1.0625rem] leading-[1.85]"
                html={proseHtml}
              />
            </div>
          </div>

          {/* Location map */}
          {locationData ? (
            <div className="border-t border-[var(--border)] px-5 py-8 sm:px-10">
              <PostMapClient
                apiKey={locationData.apiKey}
                lat={locationData.lat}
                lng={locationData.lng}
                locationName={locationData.locationName}
                zoom={locationData.zoom}
              />
              <PostLinks links={post.links ?? []} />
            </div>
          ) : null}

          {post.externalGalleryUrl ? (
            <div className="border-t border-[var(--border)] px-5 py-8 sm:px-10">
              <PostAlbumLink
                label={post.externalGalleryLabel}
                url={post.externalGalleryUrl}
              />
            </div>
          ) : null}

          {/* Linked AdventureLog trips and places */}
          <PostTravelLinks postId={post.id} />

          {/* Author bio */}
          {authorProfile ? (
            <div className="border-t border-[var(--border)] px-5 py-8 sm:px-10">
              <AuthorCard author={authorProfile} />
            </div>
          ) : null}

          {/* Comments */}
          <div className="border-t border-[var(--border)] px-5 pb-10 sm:px-10">
            <Comments postId={post.id} />
          </div>

          {/* Keep exploring CTA */}
          <div className="border-t border-[var(--border)] bg-gradient-to-br from-[var(--accent-soft)] to-transparent px-5 py-8 sm:px-10">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
                  Keep exploring
                </p>
                <h2 className="mt-1.5 text-xl font-bold text-[var(--text-primary)] sm:text-2xl">
                  Carry the trail forward.
                </h2>
                <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
                  Every story leads to the next. Pick up where this one left
                  off.
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap items-center gap-3 self-start sm:self-auto">
                <ShareButtons title={post.title} url={canonicalUrl} />
                <Link
                  className="btn-primary rounded-full px-6 py-2.5 text-sm font-bold shadow-md transition-transform hover:-translate-y-0.5"
                  href="/"
                >
                  More stories →
                </Link>
              </div>
            </div>
          </div>
        </article>
      </div>

      {/* Related posts stream in after the article shell. */}
      <Suspense fallback={<RelatedPostsFallback />}>
        <RelatedPosts post={post} />
      </Suspense>
    </main>
  );
}

export async function RelatedPosts({ post }: { post: BlogPost }) {
  const relatedPosts = await getRelatedPosts(post, 3);

  return relatedPosts.length > 0 ? (
    <section className="container mx-auto mt-12 max-w-4xl px-4 sm:px-6 lg:px-8">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
            Related stories
          </p>
          <h2 className="mt-1 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Keep the trail going
          </h2>
        </div>
        <Link
          className="text-sm font-semibold text-[var(--accent)] hover:underline"
          href="/"
        >
          All stories →
        </Link>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {relatedPosts.map((relatedPost) => (
          <Link
            key={relatedPost.id}
            className="group relative flex flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
            href={getPostHref(relatedPost)}
          >
            {relatedPost.imageUrl ? (
              <div className="relative aspect-[5/3] w-full overflow-hidden">
                <CdnImage
                  alt={relatedPost.title}
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                  fill
                  loading="lazy"
                  sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                  src={
                    cdnImageUrl(relatedPost.imageUrl, 800) ??
                    relatedPost.imageUrl
                  }
                />
              </div>
            ) : (
              <div className="aspect-[5/3] w-full bg-gradient-to-br from-[var(--accent-soft)] to-[var(--background)]" />
            )}
            <div className="flex flex-col p-5">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[var(--accent)]">
                {relatedPost.category ?? "Adventure"}
              </p>
              <h3 className="mt-2 text-balance text-base font-bold leading-snug text-[var(--text-primary)] sm:text-lg">
                {relatedPost.title}
              </h3>
              <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                {htmlToPlainText(
                  relatedPost.excerpt ?? relatedPost.description ?? "",
                ).slice(0, 120)}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <PostDate
                  className="text-xs text-[var(--text-secondary)]"
                  dateString={getPostDates(relatedPost).published}
                />
                {relatedPost.readingTimeMinutes ? (
                  <>
                    <span
                      aria-hidden="true"
                      className="text-xs text-[var(--text-secondary)] opacity-50"
                    >
                      ·
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {relatedPost.readingTimeMinutes} min read
                    </span>
                  </>
                ) : null}
              </div>
              <span className="mt-3 text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent)]">
                Read story →
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  ) : null;
}

function RelatedPostsFallback() {
  return (
    <section
      aria-hidden="true"
      className="container mx-auto mt-12 max-w-4xl px-4 sm:px-6 lg:px-8"
    >
      <div className="mb-6 h-14" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((index) => (
          <div
            className="aspect-[5/3] animate-pulse rounded-2xl border border-[var(--border)] bg-[var(--accent-soft)]"
            key={index}
          />
        ))}
      </div>
    </section>
  );
}
