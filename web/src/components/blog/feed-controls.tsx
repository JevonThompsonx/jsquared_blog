"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

const PULL_THRESHOLD = 64;

function LoadingSpinner() {
  return (
    <div
      aria-label="Loading more posts"
      className="col-span-full flex items-center justify-center py-8"
      role="status"
    >
      <div className="h-12 w-12 animate-spin rounded-full border-b-2 border-[var(--spinner)]" />
    </div>
  );
}

/**
 * Loads the next server-rendered page when the sentinel enters the viewport.
 * The feed itself is a server component; this island only owns the URL change.
 */
export function FeedAutoLoadMore({
  hasMore,
  nextLimit,
}: {
  hasMore: boolean;
  nextLimit: number;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const target = sentinelRef.current;
    if (!target || !hasMore || isPending) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0]?.isIntersecting) {
          return;
        }

        observer.disconnect();
        startTransition(() => {
          router.replace(`/?limit=${nextLimit}`, { scroll: false });
        });
      },
      { threshold: 0.1 },
    );

    observer.observe(target);

    return () => observer.disconnect();
  }, [hasMore, isPending, nextLimit, router]);

  return (
    <div aria-live="polite" className="col-span-full" ref={sentinelRef}>
      {hasMore ? <div className="h-10" /> : null}
      {isPending ? <LoadingSpinner /> : null}
    </div>
  );
}

/**
 * Mobile pull-to-refresh. Refreshes the server-rendered feed in place instead
 * of re-fetching and replacing the list on the client.
 */
export function FeedPullToRefresh() {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [pullDistance, setPullDistance] = useState(0);
  const pullStartYRef = useRef<number | null>(null);
  const pullDistanceRef = useRef(0);

  useEffect(() => {
    function onTouchStart(event: TouchEvent) {
      if (
        window.scrollY === 0 &&
        !document.body.classList.contains("lightbox-open")
      ) {
        pullStartYRef.current = event.touches[0]?.clientY ?? null;
      }
    }

    function onTouchMove(event: TouchEvent) {
      if (
        pullStartYRef.current === null ||
        window.scrollY > 0 ||
        document.body.classList.contains("lightbox-open")
      ) {
        return;
      }

      const delta = (event.touches[0]?.clientY ?? 0) - pullStartYRef.current;
      const nextDistance =
        delta > 0 ? Math.min(delta, PULL_THRESHOLD * 1.5) : 0;
      pullDistanceRef.current = nextDistance;
      setPullDistance(nextDistance);
    }

    function onTouchEnd() {
      const distance = pullDistanceRef.current;
      pullDistanceRef.current = 0;
      pullStartYRef.current = null;
      setPullDistance(0);

      if (distance >= PULL_THRESHOLD) {
        startTransition(() => router.refresh());
      }
    }

    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: true });
    document.addEventListener("touchend", onTouchEnd, { passive: true });

    return () => {
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("touchend", onTouchEnd);
    };
  }, [router]);

  const showIndicator = pullDistance > 0 || isPending;
  if (!showIndicator) {
    return null;
  }

  const progress = Math.min(pullDistance / PULL_THRESHOLD, 1);

  return (
    <div className="flex items-center justify-center overflow-hidden">
      <div
        aria-label="Refreshing stories"
        className={`h-8 w-8 rounded-full border-2 border-[var(--primary)] border-b-transparent ${isPending ? "animate-spin" : ""}`}
        role="status"
        style={{
          opacity: isPending ? 1 : progress,
          transform: `rotate(${pullDistance * 2}deg)`,
        }}
      />
    </div>
  );
}
