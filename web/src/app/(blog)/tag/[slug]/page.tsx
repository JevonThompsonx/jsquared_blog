export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";

import { FilteredFeed } from "@/components/blog/filtered-feed";
import {
  FeedPagination,
  getFeedPageHref,
} from "@/components/blog/feed-pagination";
import { PageHero } from "@/components/blog/page-hero";
import {
  getPageOffset,
  parsePageParam,
  POSTS_PER_PAGE,
} from "@/lib/pagination";
import { buildAlternates, NOINDEX_EMPTY_ARCHIVE } from "@/lib/seo";
import { getTagFeedHref, getTagHref } from "@/lib/utils";
import { countPublishedPostsByTagSlug, getTagBySlug } from "@/server/dal/posts";
import { listPublishedPostsByTagSlug } from "@/server/queries/posts";

type TagPageProps = {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ page?: string }>;
};

const tagParamsSchema = z.object({
  slug: z.string().trim().min(1),
});

function normalizeTagSlug(rawParams: { slug: string }): string | null {
  const parsed = tagParamsSchema.safeParse(rawParams);

  if (!parsed.success) {
    return null;
  }

  return parsed.data.slug.toLowerCase();
}

export async function generateMetadata({
  params,
  searchParams,
}: TagPageProps): Promise<Metadata> {
  const slug = normalizeTagSlug(await params);
  const page = parsePageParam((await searchParams)?.page);
  if (!slug) {
    return {};
  }

  // A missing tag must 404 during metadata resolution, before the page shell
  // streams, or the response is a soft 404.
  const tag = await getTagBySlug(slug);

  if (!tag) {
    notFound();
  }

  const description =
    tag.description ??
    `Explore all adventures tagged "${tag.name}" on J²Adventures.`;

  const postCount = await countPublishedPostsByTagSlug(tag.slug);

  return {
    title: tag.name,
    description,
    ...(postCount === 0 ? { robots: NOINDEX_EMPTY_ARCHIVE } : {}),
    alternates: buildAlternates(
      getFeedPageHref(getTagHref(tag.slug), page),
      getTagFeedHref(tag.slug),
    ),
  };
}

export default async function TagPage({ params, searchParams }: TagPageProps) {
  const slug = normalizeTagSlug(await params);
  if (!slug) {
    notFound();
  }

  const page = parsePageParam((await searchParams)?.page);
  const offset = getPageOffset(page);

  const [tag, initialPosts, postCount] = await Promise.all([
    getTagBySlug(slug),
    listPublishedPostsByTagSlug(slug, POSTS_PER_PAGE, offset),
    countPublishedPostsByTagSlug(slug),
  ]);

  if (!tag) {
    notFound();
  }

  return (
    <main
      id="main-content"
      className="min-h-screen"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <PageHero
        description={tag.description ?? undefined}
        eyebrow="Tag"
        leading={
          <div className="mt-0.5 flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--accent-soft)] sm:h-14 sm:w-14">
            <span className="text-xl font-black text-[var(--accent)] sm:text-2xl">
              #
            </span>
          </div>
        }
        meta={
          <>
            <span className="font-semibold text-[var(--text-primary)]">
              {postCount} {postCount === 1 ? "adventure" : "adventures"}
            </span>
            <span className="select-none text-[var(--border)]">·</span>
            <Link
              className="font-medium text-[var(--accent)] underline-offset-2 hover:underline"
              href="/"
            >
              Browse all stories →
            </Link>
          </>
        }
        title={tag.name}
      />

      <FilteredFeed
        apiParams={{ tag: slug }}
        emptyDescription="No adventures have been tagged with this label yet. Check back soon."
        emptyTitle={`No adventures tagged "${tag.name}" yet.`}
        initialOffset={offset}
        initialPosts={initialPosts}
      />
      <FeedPagination
        basePath={`/tag/${encodeURIComponent(slug)}`}
        hasMore={offset + initialPosts.length < postCount}
        page={page}
      />
    </main>
  );
}
