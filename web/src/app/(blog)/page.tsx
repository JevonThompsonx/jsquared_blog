export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";

import { CdnImage } from "@/components/blog/cdn-image";
import { HomeFeed } from "@/components/blog/home-feed";
import { ScrollToStories } from "@/components/blog/scroll-to-stories";
import { buildAlternates } from "@/lib/seo";
import { listPublishedPosts } from "@/server/queries/posts";
import { listPublicWishlistPlaces } from "@/server/queries/wishlist";
import { listAllSeasons } from "@/server/dal/seasons";

export const metadata: Metadata = {
  title: { absolute: "J²Adventures — travel stories from the road" },
  description:
    "Field notes, maps, and photo-led stories from the places we wander.",
  alternates: buildAlternates("/"),
};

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

const POSTS_PER_PAGE = 20;
const MAX_FEED_POSTS = 100;

/** Clamp `?limit=` to whole pages between one page and the feed cap. */
export function parseFeedLimit(raw: string | undefined): number {
  const parsed = Number.parseInt(raw ?? "", 10);
  if (!Number.isFinite(parsed)) {
    return POSTS_PER_PAGE;
  }

  const rounded = Math.ceil(parsed / POSTS_PER_PAGE) * POSTS_PER_PAGE;
  return Math.min(Math.max(rounded, POSTS_PER_PAGE), MAX_FEED_POSTS);
}

export default async function HomePage({
  searchParams,
}: {
  searchParams?: Promise<{ limit?: string }>;
}) {
  const resolvedSearchParams = searchParams ? await searchParams : undefined;
  const limit = parseFeedLimit(resolvedSearchParams?.limit);
  const posts = await listPublishedPosts(limit, 0);
  const hasMore = posts.length >= limit && limit < MAX_FEED_POSTS;
  const nextLimit = Math.min(limit + POSTS_PER_PAGE, MAX_FEED_POSTS);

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

  // Do not send readers to an empty wishlist.
  let hasWishlist = false;
  try {
    hasWishlist = (await listPublicWishlistPlaces()).length > 0;
  } catch {
    // Without the wishlist the section has nothing to link to; leave it out.
  }

  const seasonalHero = getSeasonalHero();

  return (
    <main
      id="main-content"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <div className="landing-page relative overflow-hidden">
        <CdnImage
          alt="Hero background"
          className="object-cover"
          fetchPriority="high"
          fill
          preload
          src={seasonalHero.backgroundImage.replace(/^url\('(.+)'\)$/, "$1")}
          sizes="100vw"
        />
        <div className="hero-shell relative z-10">
          <div className="welcome-text">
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
          hasMore={hasMore}
          nextLimit={nextLimit}
          posts={posts}
          seasonOverrides={seasonOverrides}
        />

        {hasWishlist ? (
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
        ) : null}
      </div>
    </main>
  );
}
