"use client";

import nextDynamic from "next/dynamic";
import { useEffect, useRef, useState, type ReactNode } from "react";

import type { PostMapProps } from "@/components/blog/post-map";
import { useConsent } from "@/lib/consent-store";

// MapLibre (~700KB) plus its CSS is code-split off the post page's initial JS.
// This wrapper lives in a Client Component because `next/dynamic` with
// `ssr: false` is illegal in a Server Component (Turbopack error), mirroring
// world-map-client.tsx on the /map route.
const PostMap = nextDynamic(
  () => import("@/components/blog/post-map").then((mod) => mod.PostMap),
  {
    ssr: false,
    loading: () => <PostMapPlaceholder />,
  },
);

// Matches the mounted map's footprint (header bar + 320px canvas) so deferring
// the chunk does not shift the article below it.
function PostMapPlaceholder({ children }: { children?: ReactNode }) {
  return (
    <div className="world-map-container overflow-hidden rounded-xl border border-[var(--border)] shadow-md">
      <div className="flex h-[361px] flex-col items-center justify-center gap-4 bg-[var(--background)] px-6 text-center">
        {children ?? (
          <p className="text-sm text-[var(--text-secondary)]">Loading map…</p>
        )}
      </div>
    </div>
  );
}

export function PostMapClient(props: PostMapProps) {
  const mapsAllowed = useConsent("embeds");
  const [shouldRender, setShouldRender] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // With consent, defer the chunk until the map is within 400px of the
  // viewport. Without it, wait for the button.
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !mapsAllowed) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShouldRender(true);
          observer.disconnect();
        }
      },
      { rootMargin: "400px" },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [mapsAllowed]);

  if (shouldRender) {
    return <PostMap {...props} />;
  }

  return (
    <div ref={containerRef}>
      <PostMapPlaceholder>
        {props.locationName ? (
          <p className="font-semibold text-[var(--text-primary)]">
            {props.locationName}
          </p>
        ) : null}
        <p className="max-w-sm text-sm leading-6 text-[var(--text-secondary)]">
          The interactive map comes from Stadia Maps, which receives your IP
          address when it loads.
        </p>
        <button
          className="inline-flex min-h-11 items-center rounded-full bg-[var(--primary)] px-6 py-2 text-sm font-semibold text-[var(--on-primary)] transition-opacity hover:opacity-90"
          onClick={() => setShouldRender(true)}
          type="button"
        >
          Load map
        </button>
      </PostMapPlaceholder>
    </div>
  );
}
