import type { BlogPost } from "@/types/blog";
import {
  FeedAutoLoadMore,
  FeedPullToRefresh,
} from "@/components/blog/feed-controls";
import { HomePostCard } from "@/components/blog/home-post-card";
import { groupPostsBySeason } from "@/lib/utils";

function SeasonIcon({ label }: { label: string }) {
  if (label.startsWith("Winter")) {
    return (
      <svg
        aria-hidden="true"
        className="mr-1.5 h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="m10 20-2.5-2.5L10 15" />
        <path d="M14 20l2.5-2.5L14 15" />
        <path d="m20 10-2.5-2.5L15 10" />
        <path d="m20 14-2.5 2.5L15 14" />
        <path d="m4 10 2.5-2.5L9 10" />
        <path d="m4 14 2.5 2.5L9 14" />
        <path d="m10 4-2.5 2.5L10 9" />
        <path d="m14 4 2.5 2.5L14 9" />
        <path d="M12 2v20" />
        <path d="M22 12H2" />
        <path d="m19 5-3.5 3.5" />
        <path d="m5 19 3.5-3.5" />
        <path d="m5 5 3.5 3.5" />
        <path d="m19 19-3.5-3.5" />
      </svg>
    );
  }

  if (label.startsWith("Spring")) {
    return (
      <svg
        aria-hidden="true"
        className="mr-1.5 h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M12 22c4.2 0 7-3.22 7-8.25V10c0-3.24-2.1-5.5-5.5-5.5-1.92 0-3.5 1.05-3.5 1.05S8.42 4.5 6.5 4.5C3.1 4.5 1 6.76 1 10v3.75C1 18.78 3.8 22 8 22" />
        <path d="M12 22v-9" />
        <path d="M12 22a8.5 8.5 0 0 0 4-13" />
        <path d="M12 22a8.5 8.5 0 0 1-4-13" />
      </svg>
    );
  }

  if (label.startsWith("Summer")) {
    return (
      <svg
        aria-hidden="true"
        className="mr-1.5 h-3.5 w-3.5"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
        viewBox="0 0 24 24"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="12" cy="12" r="4" />
        <path d="M12 2v2" />
        <path d="M12 20v2" />
        <path d="m4.93 4.93 1.41 1.41" />
        <path d="m17.66 17.66 1.41 1.41" />
        <path d="M2 12h2" />
        <path d="M20 12h2" />
        <path d="m6.34 17.66-1.41 1.41" />
        <path d="m19.07 4.93-1.41 1.41" />
      </svg>
    );
  }

  return (
    <svg
      aria-hidden="true"
      className="mr-1.5 h-3.5 w-3.5"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M14.5 22.5 12 17l-2.5 5.5" />
      <path d="M12 17v-4" />
      <path d="m16 13-4-4-4 4" />
      <path d="M12 9V2" />
      <path d="m8 6 4-4 4 4" />
    </svg>
  );
}

/**
 * Server-rendered home feed. Posts are grouped and rendered on the server; the
 * only client islands are the auto-load sentinel and the pull gesture.
 */
export function HomeFeed({
  posts,
  seasonOverrides = {},
  hasMore,
  nextLimit,
}: {
  posts: BlogPost[];
  seasonOverrides?: Record<string, string>;
  hasMore: boolean;
  nextLimit: number;
}) {
  const groupedPosts = groupPostsBySeason(posts).map((group) =>
    seasonOverrides[group.key]
      ? { ...group, label: seasonOverrides[group.key]! }
      : group,
  );

  return (
    <div>
      <FeedPullToRefresh />
      <section
        aria-label="Stories feed"
        className="container mx-auto p-4 sm:p-6 lg:p-8"
      >
        {groupedPosts.map((group) => (
          <section
            aria-label={group.label}
            className="mb-12 last:mb-0"
            key={group.key}
          >
            <div className="mb-6 flex items-center gap-3">
              <span className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--accent-soft)] px-3 py-1 text-[11px] font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
                <SeasonIcon label={group.label} />
                {group.label.split(" ")[0]}
              </span>
              <h2 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                {group.label}
              </h2>
              <span
                aria-hidden="true"
                className="h-px flex-1 bg-[var(--border)]"
              />
            </div>
            <div className="grid grid-flow-dense auto-rows-[minmax(300px,auto)] grid-cols-1 gap-8 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {group.posts.map((post) => (
                <HomePostCard key={post.id} post={post} />
              ))}
            </div>
          </section>
        ))}

        {posts.length === 0 ? (
          <p className="py-12 text-center text-[var(--text-secondary)]">
            No stories yet. Check back after the next adventure.
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          <FeedAutoLoadMore hasMore={hasMore} nextLimit={nextLimit} />
          {!hasMore && posts.length > 0 ? (
            <div className="col-span-full py-6 text-center">
              <div className="inline-flex items-center gap-3 rounded-full border border-[var(--border)] bg-[var(--card-bg)] px-8 py-4 shadow-lg">
                <span className="font-semibold text-[var(--text-primary)]">
                  You&apos;ve reached the end of the adventures!
                </span>
              </div>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}
