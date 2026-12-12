type PostDateFields = {
  createdAt: string;
  publishedAt?: string | null;
  updatedAt?: string | null;
};

export type PostDates = {
  /** When the post became (or will become) public. */
  published: string;
  /** Last meaningful change, never earlier than `published`. */
  modified: string;
};

/**
 * One source of truth for a post's dates so the visible `<time>`, JSON-LD,
 * RSS and the sitemap cannot drift apart. ISO-8601 UTC strings compare
 * correctly as plain strings.
 */
export function getPostDates(post: PostDateFields): PostDates {
  const published = post.publishedAt ?? post.createdAt;
  const modified =
    post.updatedAt && post.updatedAt > published ? post.updatedAt : published;
  return { published, modified };
}
