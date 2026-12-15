import type { BlogPost } from "@/types/blog";
import {
  FeedAutoLoadMore,
  FeedPullToRefresh,
} from "@/components/blog/feed-controls";
import { HomePostCard } from "@/components/blog/home-post-card";
import { groupPostsBySeason } from "@/lib/utils";
import { SeasonIcon } from "@/components/blog/season-icon";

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
