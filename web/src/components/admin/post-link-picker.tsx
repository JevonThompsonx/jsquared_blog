"use client";

import { useEffect, useState } from "react";

export type PostPickerOption = {
  id: string;
  slug: string;
  title: string;
};

const MIN_QUERY_LENGTH = 2;
const SEARCH_DEBOUNCE_MS = 300;

export function parsePostPickerOptions(value: unknown): PostPickerOption[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((entry) => {
    if (typeof entry !== "object" || entry === null) {
      return [];
    }

    const record = entry as Record<string, unknown>;
    if (
      typeof record.id !== "string" ||
      typeof record.slug !== "string" ||
      typeof record.title !== "string"
    ) {
      return [];
    }

    return [{ id: record.id, slug: record.slug, title: record.title }];
  });
}

/**
 * Searches the admin post list and hands back `/posts/<slug>` for the picked
 * post, so authors never have to know the URL shape.
 */
export function PostLinkPicker({
  onPick,
}: {
  onPick: (href: string) => void;
}): React.JSX.Element {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<PostPickerOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < MIN_QUERY_LENGTH) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsLoading(true);
      setError(null);

      try {
        const response = await fetch(
          `/api/admin/posts?query=${encodeURIComponent(trimmed)}&pageSize=8`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error("Could not search posts");
        }

        const payload = (await response.json()) as { posts?: unknown };
        setResults(parsePostPickerOptions(payload.posts));
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("Could not search posts.");
        }
      } finally {
        setIsLoading(false);
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="w-full">
      <label className="flex flex-col gap-1 text-xs font-semibold text-[var(--text-secondary)]">
        Or search a post
        <input
          aria-label="Search posts"
          className="rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm font-normal text-[var(--text-primary)]"
          onChange={(event) => {
            setQuery(event.target.value);
            setResults([]);
            setError(null);
          }}
          placeholder="Type a post title…"
          value={query}
        />
      </label>

      {isLoading ? (
        <p className="mt-1 text-xs text-[var(--text-secondary)]">Searching…</p>
      ) : null}
      {error ? (
        <p className="mt-1 text-xs text-[var(--color-error)]" role="alert">
          {error}
        </p>
      ) : null}

      {results.length > 0 ? (
        <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto">
          {results.map((post) => (
            <li key={post.id}>
              <button
                className="flex w-full items-baseline justify-between gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-[var(--accent-soft)]"
                onClick={() => onPick(`/posts/${post.slug}`)}
                type="button"
              >
                <span className="truncate text-[var(--text-primary)]">
                  {post.title}
                </span>
                <span className="shrink-0 text-xs text-[var(--text-secondary)]">
                  /posts/{post.slug}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
