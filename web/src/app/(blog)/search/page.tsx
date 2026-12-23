export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { z } from "zod";

import { FilteredFeed } from "@/components/blog/filtered-feed";
import { PageHero } from "@/components/blog/page-hero";
import { SearchInput } from "@/components/blog/search-input";
import {
  listAllCategoriesForBrowse,
  listAllTagsForBrowse,
} from "@/server/dal/taxonomy-browse";
import { listPublishedPosts } from "@/server/queries/posts";

const MAX_SUGGESTIONS = 4;

/**
 * Suggest only terms that match a published story, most-used first. A fixed
 * list sent readers to empty results.
 */
async function listSearchSuggestions(): Promise<string[]> {
  try {
    const [categories, tags] = await Promise.all([
      listAllCategoriesForBrowse(),
      listAllTagsForBrowse(),
    ]);
    const names = [...categories, ...tags]
      .filter((term) => term.postCount > 0)
      .sort((a, b) => b.postCount - a.postCount)
      .map((term) => term.name);

    return [...new Set(names)].slice(0, MAX_SUGGESTIONS);
  } catch (error) {
    console.error(
      "[search] Failed to load suggestions:",
      (error as Error).message,
    );
    return [];
  }
}

const searchParamsSchema = z.object({
  q: z.string().trim().max(200).optional(),
});

type SearchPageProps = {
  searchParams?: Promise<{ q?: string }>;
};

export const metadata: Metadata = {
  title: "Search",
  description:
    "Search every adventure on J²Adventures by place, category, tag, or keyword.",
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
  const showSuggestions = !query || !hasMatches;
  const suggestions = showSuggestions ? await listSearchSuggestions() : [];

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
              : "Try a place name, a category, or a broader keyword to widen the trail."
            : "Look for a place, category, tag, or keyword to find your next adventure."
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
            placeholder="Search stories…"
            showSuggestions={showSuggestions}
            suggestions={suggestions}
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
          emptyDescription="Try a place name, a category, or a broader keyword to widen the trail."
          emptyTitle="Nothing matched your search"
          initialPosts={posts}
        />
      ) : (
        <FilteredFeed
          apiParams={{}}
          emptyDescription="Search for a place, category, tag, or keyword to see matching stories."
          emptyTitle="Start with a search above."
          initialPosts={posts}
        />
      )}
    </main>
  );
}
