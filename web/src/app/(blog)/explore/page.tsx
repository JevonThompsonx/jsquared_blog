export const dynamic = "force-dynamic";

import type { Metadata } from "next";

import { PageHero } from "@/components/blog/page-hero";
import { TaxonomyCard } from "@/components/blog/taxonomy-card";
import { absoluteUrl } from "@/lib/seo";
import { listAllSeries } from "@/server/dal/series";
import {
  listAllCategoriesForBrowse,
  listAllTagsForBrowse,
} from "@/server/dal/taxonomy-browse";

export const metadata: Metadata = {
  title: "Explore",
  description:
    "Browse every category, tag, and series on J²Adventures to find the kind of story you want next.",
  alternates: { canonical: absoluteUrl("/explore") },
};

/** Readers only see archives that lead to at least one published story. */
function withStories<T extends { postCount?: number }>(items: T[]): T[] {
  return items.filter((item) => (item.postCount ?? 0) > 0);
}

export default async function ExplorePage() {
  const [allCategories, allTags, allSeries] = await Promise.all([
    listAllCategoriesForBrowse(),
    listAllTagsForBrowse(),
    listAllSeries(),
  ]);
  const categories = withStories(allCategories);
  const tags = withStories(allTags);
  const seriesList = withStories(allSeries);

  return (
    <main
      id="main-content"
      className="min-h-screen"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <PageHero
        description="Pick a category, tag, or series to see every story filed under it."
        eyebrow="Explore"
        meta={
          <>
            <span className="font-semibold text-[var(--text-primary)]">
              {categories.length}{" "}
              {categories.length === 1 ? "category" : "categories"}
            </span>
            <span aria-hidden="true" className="text-[var(--border)]">
              ·
            </span>
            <span className="text-[var(--text-secondary)]">
              {tags.length} {tags.length === 1 ? "tag" : "tags"}
            </span>
            <span aria-hidden="true" className="text-[var(--border)]">
              ·
            </span>
            <span className="text-[var(--text-secondary)]">
              {seriesList.length} series
            </span>
          </>
        }
        title="Explore the archive"
      />

      <section
        aria-labelledby="explore-categories-heading"
        className="container mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14 lg:px-8"
        id="categories"
      >
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
            Categories
          </p>
          <h2
            className="mt-1 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl"
            id="explore-categories-heading"
          >
            Explore by category
          </h2>
        </div>
        {categories.length > 0 ? (
          <ul
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            data-testid="categories-grid"
          >
            {categories.map((category) => (
              <TaxonomyCard
                description={category.description}
                key={category.id}
                kind="category"
                name={category.name}
                postCount={category.postCount}
                slug={category.slug}
              />
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-8 text-center shadow-[var(--shadow)] sm:p-10">
            <p className="text-base font-semibold text-[var(--text-primary)]">
              No categories yet
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Categories will appear here once adventures are published and
              grouped.
            </p>
          </div>
        )}
      </section>

      <section
        aria-labelledby="explore-tags-heading"
        className="container mx-auto max-w-5xl px-4 pb-10 sm:px-6 sm:pb-14 lg:px-8"
        id="tags"
      >
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
            Tags
          </p>
          <h2
            className="mt-1 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl"
            id="explore-tags-heading"
          >
            Explore by tag
          </h2>
        </div>
        {tags.length > 0 ? (
          <ul
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            data-testid="tags-grid"
          >
            {tags.map((tag) => (
              <TaxonomyCard
                description={tag.description}
                key={tag.id}
                kind="tag"
                name={tag.name}
                postCount={tag.postCount}
                slug={tag.slug}
              />
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-8 text-center shadow-[var(--shadow)] sm:p-10">
            <p className="text-base font-semibold text-[var(--text-primary)]">
              No tags yet
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Tags will appear here once adventures are published and labeled.
            </p>
          </div>
        )}
      </section>

      <section
        aria-labelledby="explore-series-heading"
        className="container mx-auto max-w-5xl px-4 pb-10 sm:px-6 sm:pb-14 lg:px-8"
        id="series"
      >
        <div className="mb-6">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
            Series
          </p>
          <h2
            className="mt-1 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl"
            id="explore-series-heading"
          >
            Read the long way round
          </h2>
        </div>
        {seriesList.length > 0 ? (
          <ul
            className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
            data-testid="series-grid"
          >
            {seriesList.map((series) => (
              <TaxonomyCard
                description={series.description}
                key={series.id}
                kind="series"
                name={series.title}
                postCount={series.postCount ?? 0}
                slug={series.slug}
              />
            ))}
          </ul>
        ) : (
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-8 text-center shadow-[var(--shadow)] sm:p-10">
            <p className="text-base font-semibold text-[var(--text-primary)]">
              No series yet
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
              Series will appear here once adventures are published as
              multi-part stories.
            </p>
          </div>
        )}
      </section>
    </main>
  );
}
