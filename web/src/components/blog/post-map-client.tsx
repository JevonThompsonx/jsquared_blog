"use client";

import nextDynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { PostMap as PostMapType } from "@/components/blog/post-map";

type PostMapProps = ComponentProps<typeof PostMapType>;

// MapLibre (~700KB) is code-split off the post/preview route's initial JS.
// This wrapper lives in a Client Component because `next/dynamic` with
// `ssr: false` is illegal in a Server Component (Turbopack error).
const PostMap = nextDynamic(
  () => import("@/components/blog/post-map").then((mod) => mod.PostMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="flex items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--card-bg)] text-sm text-[var(--text-secondary)]"
        style={{ height: 320 }}
      >
        Loading map…
      </div>
    ),
  },
);

export function PostMapClient(props: PostMapProps) {
  return <PostMap {...props} />;
}
