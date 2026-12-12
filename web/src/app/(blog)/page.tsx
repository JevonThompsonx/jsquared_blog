export const dynamic = "force-dynamic";

import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";

import { HomeFeed } from "@/components/blog/home-feed";
import { FeedPagination } from "@/components/blog/feed-pagination";
import { SearchInput } from "@/components/blog/search-input";
import { ScrollToStories } from "@/components/blog/scroll-to-stories";
import { SiteHeader } from "@/components/layout/site-header";
import {
  getPageOffset,
  parsePageParam,
  POSTS_PER_PAGE,
} from "@/lib/pagination";
import { getSearchResultsAnnouncement } from "@/lib/feed-announcements";
import { canonicalUrl } from "@/lib/seo";
import { listPublishedPosts } from "@/server/queries/posts";
import { listAllSeasons } from "@/server/dal/seasons";

export const metadata: Metadata = {
  alternates: { canonical: canonicalUrl("/") },
};

const SEARCH_SUGGESTIONS = ["Sierra", "Winter", "Oregon", "Road trip"];

type SeasonalHero = {
  backgroundImage: string;
  kicker: string;
  title: string;
  subtitle: string;
  note: string;
};

function getSeasonalHero(): SeasonalHero {
  return {
    backgroundImage: "url('/images/welcome.webp')",
    kicker: "Travel stories from the road",
    title: "J²Adventures",
    subtitle:
      "Field notes, maps, and photo-led stories from the places we wander.",
    note: "",
  };
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ search?: string; page?: string }>;
}) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const search = resolvedSearchParams?.search?.trim() ?? "";
  const page = parsePageParam(resolvedSearchParams?.page);
  const offset = getPageOffset(page);
  const posts = await listPublishedPosts(POSTS_PER_PAGE, offset, search);
  const hasMorePosts = posts.length >= POSTS_PER_PAGE;

  // Fetch season overrides (graceful — table may not exist yet)
  let seasonOverrides: Record<string, string> = {};
  try {
    const seasons = await listAllSeasons();
    seasonOverrides = Object.fromEntries(
      seasons.map((s) => [s.seasonKey, s.displayName]),
    );
  } catch {
    // Degrade silently; auto-generated season names will be used
  }

  if (search) {
    const hasMatches = posts.length > 0;

    return (
      <main
        id="main-content"
        style={{ background: "var(--background)" }}
        tabIndex={-1}
      >
        <SiteHeader />
        <section className="container mx-auto px-4 pb-2 pt-28 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl rounded-[2rem] border border-[var(--border)] bg-[var(--card-bg)]/80 p-6 shadow-[var(--shadow)] backdrop-blur-sm sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
              Search results
            </p>
            <h1 className="mt-1 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
              {hasMatches
                ? `Results for “${search}”`
                : `No results for “${search}”`}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
              {hasMatches
                ? "Refine the phrase below or jump into a nearby trail of stories."
                : "Try a place name, a season, or a road-trip keyword to widen the trail."}
            </p>
            <div className="mt-6">
              <SearchInput
                autoFocus
                initialValue={search}
                key={`search-input:${search.trim().toLowerCase()}`}
                placeholder="Search stories, places, seasons, and tags…"
                showSuggestions={!hasMatches}
                suggestions={SEARCH_SUGGESTIONS}
              />
            </div>
          </div>
        </section>
        <HomeFeed
          key={`feed:${search.trim().toLowerCase()}`}
          initialOffset={offset}
          initialPosts={posts}
          initialSearch={search}
          prioritizeFirstPost
          seasonOverrides={seasonOverrides}
        />
        <p aria-live="polite" className="sr-only" role="status">
          {getSearchResultsAnnouncement(posts.length, search)}
        </p>
        <FeedPagination
          basePath="/"
          hasMore={hasMorePosts}
          page={page}
          params={{ search: search || undefined }}
        />
      </main>
    );
  }

  const seasonalHero = getSeasonalHero();

  return (
    <main
      id="main-content"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <SiteHeader />

      <div className="landing-page relative overflow-hidden">
        <Image
          alt="Hero background"
          className="object-cover"
          fill
          priority
          src={seasonalHero.backgroundImage.replace(/^url\('(.+)'\)$/, "$1")}
          sizes="100vw"
        />
        <div className="hero-shell relative z-10">
          <div className="welcome-text backdrop-blur-sm">
            {seasonalHero.kicker && (
              <span className="hero-kicker">{seasonalHero.kicker}</span>
            )}
            <h1 className="landing-title drop-shadow-lg">
              {seasonalHero.title}
            </h1>
            {seasonalHero.subtitle && (
              <p className="landing-subtitle drop-shadow-md">
                {seasonalHero.subtitle}
              </p>
            )}
            {seasonalHero.note && (
              <p className="hero-note">{seasonalHero.note}</p>
            )}
            <div className="hero-actions">
              <ScrollToStories />
              <Link className="hero-secondary-link" href="/map">
                Explore the map
              </Link>
              <a
                className="hero-secondary-link"
                href="/feed.xml"
                rel="noopener noreferrer"
                target="_blank"
                title="Subscribe to RSS Feed"
              >
                RSS Feed
              </a>
            </div>
          </div>
        </div>
        <div className="scroll-indicator">
          <div className="arrow-down"></div>
        </div>
      </div>

      <div className="main-content main-content-visible" id="stories">
        <div className="container mx-auto px-4 pt-8 pb-2 sm:px-6 lg:px-8">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
            <svg
              aria-hidden="true"
              className="h-3.5 w-3.5"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path
                d="M3 17l4-8 4 4 4-6 4 5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Latest adventures
          </p>
          <h2 className="mt-1 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
            Stories from the trail
          </h2>
        </div>
        <HomeFeed
          key="feed:home"
          initialOffset={offset}
          initialPosts={posts}
          initialSearch=""
          seasonOverrides={seasonOverrides}
        />
        <FeedPagination basePath="/" hasMore={hasMorePosts} page={page} />

        <section className="container mx-auto px-4 pt-8 pb-8 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-4xl rounded-[2rem] border border-[var(--border)] bg-[var(--card-bg)]/80 p-8 shadow-[var(--shadow)] backdrop-blur-sm sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
              Next up
            </p>
            <div className="mt-4 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
              <div className="max-w-2xl">
                <h2 className="text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
                  A few pins are still daydreams
                </h2>
                <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)] sm:text-base">
                  Peek at the places we keep plotting between published trips,
                  from national park returns to roads we still want to chase.
                </p>
              </div>
              <Link
                className="inline-flex items-center justify-center rounded-full border border-[var(--accent)] px-5 py-3 text-sm font-semibold text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)]"
                href="/wishlist"
              >
                Wander through the wishlist
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
