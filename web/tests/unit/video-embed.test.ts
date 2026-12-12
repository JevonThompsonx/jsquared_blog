import { describe, expect, it } from "vitest";

import {
  getVideoEmbedSrc,
  normalizeVideoEmbed,
  parseVideoUrl,
} from "@/lib/video-embed";

describe("parseVideoUrl", () => {
  it.each([
    [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      { provider: "youtube", videoId: "dQw4w9WgXcQ" },
    ],
    [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=30s",
      { provider: "youtube", videoId: "dQw4w9WgXcQ" },
    ],
    [
      "https://youtu.be/dQw4w9WgXcQ?t=30",
      { provider: "youtube", videoId: "dQw4w9WgXcQ" },
    ],
    [
      "https://youtube.com/shorts/dQw4w9WgXcQ",
      { provider: "youtube", videoId: "dQw4w9WgXcQ" },
    ],
    [
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
      { provider: "youtube", videoId: "dQw4w9WgXcQ" },
    ],
    [
      "https://vimeo.com/123456789",
      { provider: "vimeo", videoId: "123456789" },
    ],
    [
      "https://player.vimeo.com/video/123456789",
      { provider: "vimeo", videoId: "123456789" },
    ],
  ])("accepts %s", (url, expected) => {
    expect(parseVideoUrl(url)).toEqual(expected);
  });

  it.each([
    "javascript:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "https://evil.example/watch?v=dQw4w9WgXcQ",
    "https://youtube.com/watch?v=short",
    "https://youtube.com/watch?v=<script>alert(1)</script>",
    "https://vimeo.com/not-a-number",
    "https://vimeo.com/12",
    "",
  ])("rejects %s", (url) => {
    expect(parseVideoUrl(url)).toBeNull();
  });

  it("rejects missing input", () => {
    expect(parseVideoUrl(null)).toBeNull();
    expect(parseVideoUrl(undefined)).toBeNull();
  });
});

describe("getVideoEmbedSrc", () => {
  it("returns the fixed embed URL for valid videos", () => {
    expect(
      getVideoEmbedSrc({ provider: "youtube", videoId: "dQw4w9WgXcQ" }),
    ).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(getVideoEmbedSrc({ provider: "vimeo", videoId: "123456789" })).toBe(
      "https://player.vimeo.com/video/123456789",
    );
  });

  it("rejects ids that do not match their provider", () => {
    expect(
      getVideoEmbedSrc({ provider: "youtube", videoId: "123456789" }),
    ).toBeNull();
    expect(
      getVideoEmbedSrc({ provider: "vimeo", videoId: "dQw4w9WgXcQ" }),
    ).toBeNull();
    expect(
      getVideoEmbedSrc({
        provider: "youtube",
        videoId: 'dQw4w9WgXcQ"><script>',
      }),
    ).toBeNull();
  });
});

describe("normalizeVideoEmbed", () => {
  it("keeps only valid provider/id pairs", () => {
    expect(
      normalizeVideoEmbed({ provider: "vimeo", videoId: "123456789" }),
    ).toEqual({
      provider: "vimeo",
      videoId: "123456789",
    });
    expect(
      normalizeVideoEmbed({ provider: "youtube", videoId: "nope" }),
    ).toBeNull();
    expect(
      normalizeVideoEmbed({ provider: "other", videoId: "dQw4w9WgXcQ" }),
    ).toBeNull();
    expect(
      normalizeVideoEmbed({ provider: "youtube", videoId: 42 }),
    ).toBeNull();
  });
});
