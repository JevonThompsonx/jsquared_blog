import { afterEach, describe, expect, it, vi } from "vitest";

const {
  unstableCacheMock,
  revalidateTagMock,
  listPublishedPostRecordsMock,
  listAllPublishedPostRecordsMock,
  listTagsByPostIdsMock,
  listCommentCountsByPostIdsMock,
} = vi.hoisted(() => ({
  unstableCacheMock: vi.fn((fn: (...args: unknown[]) => unknown) => fn),
  revalidateTagMock: vi.fn(),
  listPublishedPostRecordsMock: vi.fn(),
  listAllPublishedPostRecordsMock: vi.fn(),
  listTagsByPostIdsMock: vi.fn(() => Promise.resolve([])),
  listCommentCountsByPostIdsMock: vi.fn(() => Promise.resolve(new Map())),
}));

vi.mock("next/cache", () => ({
  unstable_cache: unstableCacheMock,
  revalidateTag: revalidateTagMock,
}));

vi.mock("server-only", () => ({}));

vi.mock("@/lib/content", () => ({
  getReadingTimeMinutes: vi.fn(() => 1),
  renderTiptapJson: vi.fn(() => null),
}));

vi.mock("@/lib/cloudinary/transform", () => ({
  cdnImageUrl: vi.fn((value: string | null) => value),
}));

vi.mock("@/lib/post-song-metadata", () => ({
  getSongMetadata: vi.fn(() => null),
}));

vi.mock("@/lib/related-posts", () => ({
  rankRelatedPosts: vi.fn(
    (_post: unknown, candidates: unknown[]) => candidates,
  ),
}));

vi.mock("@/server/dal/posts", () => ({
  listPublishedPostRecords: listPublishedPostRecordsMock,
  listAllPublishedPostRecords: listAllPublishedPostRecordsMock,
  listTagsByPostIds: listTagsByPostIdsMock,
  listCommentCountsByPostIds: listCommentCountsByPostIdsMock,
  getAnyPostRecordById: vi.fn(),
  getPublishedPostRecordBySlug: vi.fn(),
  listImagesForPost: vi.fn(),
  listPublishedPostRecordsByCategory: vi.fn(),
  listPublishedPostRecordsByTagSlug: vi.fn(),
  listPublishedPostRecordsByTagSlugs: vi.fn(),
  listRecentPublishedPostRecords: vi.fn(),
  listTagsForPost: vi.fn(),
}));

vi.mock("@/server/dal/post-links", () => ({
  listLinksForPost: vi.fn(),
}));

import { getRelatedPosts, listPublishedPosts } from "@/server/queries/posts";
import * as postsDal from "@/server/dal/posts";

const sampleRecord = {
  id: "post-1",
  slug: "patagonia",
  title: "Patagonia",
  contentFormat: "html",
  contentHtml: "<p>Hello</p>",
  contentJson: null,
  excerpt: "Excerpt",
  imageUrl: null,
  category: null,
  publishedAt: new Date("2026-01-01T00:00:00.000Z"),
  createdAt: new Date("2026-01-01T00:00:00.000Z"),
  updatedAt: new Date("2026-01-01T00:00:00.000Z"),
  status: "published",
  layoutType: "standard",
  viewCount: 0,
  locationName: null,
  locationLat: null,
  locationLng: null,
  locationZoom: null,
  iovanderUrl: null,
  songTitle: null,
  songArtist: null,
  songUrl: null,
  authorId: "admin-1",
};

// Capture registrations at module load: the runner clears mock history
// before every test (Vitest 5 defaults clearMocks to true).
const relatedCandidateCacheCall = (
  unstableCacheMock.mock.calls as unknown[]
).find((call) => {
  const keyParts = (call as unknown[])[1] as string[] | undefined;
  return Array.isArray(keyParts) && keyParts[0] === "getRelatedCandidatePosts";
});

const publishedFeedCacheCall = (unstableCacheMock.mock.calls as unknown[]).find(
  (call) => {
    const keyParts = (call as unknown[])[1] as string[] | undefined;
    return Array.isArray(keyParts) && keyParts[0] === "listPublishedPosts";
  },
);

describe("listPublishedPosts caching", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("wraps listPublishedPosts with unstable_cache tagged 'posts' and a 1h TTL backstop", async () => {
    listPublishedPostRecordsMock.mockResolvedValue([sampleRecord]);

    await listPublishedPosts(12, 0);

    const feedCall = publishedFeedCacheCall;
    expect(feedCall).toBeDefined();
    const [, keyParts, options] = feedCall as unknown as [
      (...args: unknown[]) => unknown,
      string[] | undefined,
      { revalidate?: number; tags?: string[] } | undefined,
    ];
    expect(keyParts).toEqual(["listPublishedPosts"]);
    expect(options).toEqual(
      expect.objectContaining({
        tags: ["posts"],
        revalidate: expect.any(Number),
      }),
    );
    const ttl = options?.revalidate;
    expect(typeof ttl).toBe("number");
    // SPD-5/EFF-1: tag-based revalidateTag("posts") is the primary invalidation path,
    // so the time-based backstop is a long window (1h) rather than the old 30-60s.
    expect(ttl).toBeGreaterThanOrEqual(3600);
    expect(ttl).toBeLessThanOrEqual(7200);
  });

  it("returns posts through the cache wrapper", async () => {
    listPublishedPostRecordsMock.mockResolvedValue([sampleRecord]);

    const posts = await listPublishedPosts(12, 0);

    expect(posts).toHaveLength(1);
    expect(posts[0]?.slug).toBe("patagonia");
  });

  it("caches related-post candidates by stable identity, tagged 'posts'", async () => {
    listPublishedPostRecordsMock.mockResolvedValue([sampleRecord]);
    vi.mocked(postsDal.listPublishedPostRecordsByCategory).mockResolvedValue(
      [],
    );
    vi.mocked(postsDal.listPublishedPostRecordsByTagSlugs).mockResolvedValue(
      [],
    );
    vi.mocked(postsDal.listRecentPublishedPostRecords).mockResolvedValue([]);

    const [post] = await listPublishedPosts(12, 0);
    await getRelatedPosts(post!, 3);

    expect(relatedCandidateCacheCall).toBeDefined();
    const [, keyParts, options] = relatedCandidateCacheCall as unknown as [
      unknown,
      string[],
      { revalidate?: number; tags?: string[] },
    ];
    expect(keyParts).toEqual(["getRelatedCandidatePosts"]);
    expect(options).toEqual(
      expect.objectContaining({ tags: ["posts"], revalidate: 3600 }),
    );
  });
});
