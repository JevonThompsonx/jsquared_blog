"use client";

import nextDynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { PostMap as PostMapType } from "@/components/blog/post-map";

type PostMapProps = ComponentProps<typeof PostMapType>;

// MapLibre is heavy, so it is code-split off the post page's initial JS. This
// wrapper is a Client Component because `ssr: false` is illegal in a Server
// Component. The skeleton keeps the page height stable while the chunk loads.
const PostMap = nextDynamic(
  () => import("@/components/blog/post-map").then((mod) => mod.PostMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card-bg)] text-sm text-[var(--text-secondary)]"
        data-testid="post-map-skeleton"
        style={{ height: 364 }}
      >
        Loading map…
      </div>
    ),
  },
);

export function PostMapClient(props: PostMapProps) {
  return <PostMap {...props} />;
}
