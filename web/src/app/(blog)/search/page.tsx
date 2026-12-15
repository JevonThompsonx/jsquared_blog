export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";

import { FilteredFeed } from "@/components/blog/filtered-feed";
import { PageHero } from "@/components/blog/page-hero";
import { SearchInput } from "@/components/blog/search-input";
import { listPublishedPosts } from "@/server/queries/posts";

const SEARCH_SUGGESTIONS = ["Sierra", "Winter", "Oregon", "Road trip"];

const searchParamsSchema = z.object({
  q: z.string().trim().max(200).optional(),
});

type SearchPageProps = {
  searchParams?: Promise<{ q?: string }>;
};

export const metadata: Metadata = {
  title: "Search",
  description:
    "Search every adventure on J²Adventures by place, season, tag, or keyword.",
  robots: { index: false, follow: true },
};

export default async function SearchPage({ searchParams }: SearchPageProps) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const parsed = searchParamsSchema.safeParse(resolvedSearchParams ?? {});
  const rawQuery = parsed.success ? (parsed.data.q ?? "") : "";
  const query = rawQuery.trim();

  const posts = await listPublishedPosts(20, 0, query);
  const hasMatches = posts.length > 0;
  const trimmedQueryForDisplay = rawQuery.trim();

  return (
    <main
      id="main-content"
      className="min-h-screen"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <PageHero
        description={
          query
            ? hasMatches
              ? "Refine the phrase below or jump into a nearby trail of stories."
              : "Try a place name, a season, or a road-trip keyword to widen the trail."
            : "Look for a place, season, tag, or keyword to find your next adventure."
        }
        eyebrow="Search"
        title={
          query
            ? hasMatches
              ? `Results for “${trimmedQueryForDisplay}”`
              : `No results for “${trimmedQueryForDisplay}”`
            : "Search adventures"
        }
      >
        <div className="mt-6">
          <SearchInput
            initialValue={trimmedQueryForDisplay}
            placeholder="Search stories… (⌘K)"
            showSuggestions={!query || !hasMatches}
            suggestions={SEARCH_SUGGESTIONS}
          />
        </div>

        {!query ? (
          <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
            <Link
              className="inline-flex min-h-11 items-center font-medium text-[var(--accent)] underline-offset-2 hover:underline"
              href="/"
            >
              Browse all stories →
            </Link>
          </div>
        ) : null}
      </PageHero>

      {query ? (
        <FilteredFeed
          apiParams={{ search: query }}
          emptyDescription="Try a place name, a season, or a road-trip keyword to widen the trail."
          emptyTitle={`No results for “${trimmedQueryForDisplay}”.`}
          initialPosts={posts}
        />
      ) : (
        <FilteredFeed
          apiParams={{}}
          emptyDescription="Search for a place, season, tag, or keyword to see matching stories."
          emptyTitle="Start with a search above."
          initialPosts={posts}
        />
      )}
    </main>
  );
}
