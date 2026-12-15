"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { z } from "zod";

import { useAuth } from "@workos-inc/authkit-nextjs/components";

import { CdnImage } from "@/components/blog/cdn-image";
import { getPostHref } from "@/lib/utils";

type BookmarkedPost = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  imageUrl: string | null;
  bookmarkedAt: string;
};

const bookmarkedPostSchema = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  excerpt: z.string().nullable(),
  imageUrl: z.string().nullable(),
  bookmarkedAt: z.string(),
});

const bookmarksResponseSchema = z.object({
  posts: z.array(bookmarkedPostSchema),
});

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

export function SavedPosts() {
  const [status, setStatus] = useState<"loading" | "unauthenticated" | "ready">(
    "loading",
  );
  const [posts, setPosts] = useState<BookmarkedPost[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  const { user, loading } = useAuth();

  useEffect(() => {
    if (loading || !user) return;

    let cancelled = false;

    void (async () => {
      try {
        const res = await fetch("/api/bookmarks");

        if (!cancelled) {
          if (res.status === 401 || res.status === 403) {
            setPosts([]);
            setLoadError(null);
            setStatus("unauthenticated");
            return;
          }

          if (res.ok) {
            const payload = await res.json();
            if (cancelled) {
              return;
            }

            const json = bookmarksResponseSchema.parse(payload);
            if (cancelled) {
              return;
            }

            setPosts(json.posts);
            setLoadError(null);
          } else {
            setPosts([]);
            setLoadError("Failed to load saved posts");
          }

          if (cancelled) {
            return;
          }

          setStatus("ready");
        }
      } catch {
        if (!cancelled) {
          setPosts([]);
          setLoadError("Failed to load saved posts");
          setStatus("ready");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loading, user]);

  const isUnauthenticated = !loading && !user;

  return (
    <section aria-labelledby="saved-posts-heading">
      <div className="mb-6">
        <h2
          className="text-2xl font-bold text-[var(--text-primary)]"
          id="saved-posts-heading"
        >
          Saved posts
        </h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          Stories you bookmarked for later.
        </p>
      </div>

      {loading || (!isUnauthenticated && status === "loading") ? (
        <div className="mt-10 flex justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[var(--border)] border-t-[var(--primary)]" />
        </div>
      ) : isUnauthenticated || status === "unauthenticated" ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-10 text-center shadow-lg">
          <p className="text-lg font-bold text-[var(--text-primary)]">
            Sign in to see your saved posts
          </p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Bookmark any post and it will show up here.
          </p>
          <Link
            className="btn-primary mt-6 inline-block rounded-full px-6 py-2.5 text-sm font-bold shadow-md transition-transform hover:-translate-y-0.5"
            href="/login?redirectTo=%2Faccount%3Ftab%3Dsaved"
          >
            Sign in
          </Link>
        </div>
      ) : loadError ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-10 text-center shadow-lg">
          <p className="text-lg font-bold text-[var(--text-primary)]">
            {loadError}
          </p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Please refresh and try again.
          </p>
        </div>
      ) : posts.length === 0 ? (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-10 text-center shadow-lg">
          <p className="text-lg font-bold text-[var(--text-primary)]">
            No saved posts yet
          </p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            Hit the bookmark button on any post to save it here.
          </p>
          <Link
            className="btn-primary mt-6 inline-block rounded-full px-6 py-2.5 text-sm font-bold shadow-md transition-transform hover:-translate-y-0.5"
            href="/"
          >
            Browse stories →
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2">
          {posts.map((post) => (
            <article
              key={post.id}
              className="group relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-lg transition-all duration-300 hover:-translate-y-1 hover:shadow-xl"
            >
              <Link
                aria-label={`Read: ${post.title}`}
                className="absolute inset-0 z-[1]"
                href={getPostHref(post)}
              />
              {post.imageUrl ? (
                <div className="relative aspect-[5/3] w-full overflow-hidden">
                  <CdnImage
                    alt={post.title}
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                    fill
                    sizes="(max-width: 640px) 100vw, 50vw"
                    src={post.imageUrl}
                  />
                </div>
              ) : (
                <div className="aspect-[5/3] w-full bg-gradient-to-br from-[var(--accent-soft)] to-[var(--background)]" />
              )}
              <div className="p-5">
                <h3 className="text-balance text-base font-bold leading-snug text-[var(--text-primary)] sm:text-lg">
                  {post.title}
                </h3>
                {post.excerpt ? (
                  <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {post.excerpt}
                  </p>
                ) : null}
                <p className="mt-3 text-xs text-[var(--text-secondary)]">
                  Saved {formatDate(post.bookmarkedAt)}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
