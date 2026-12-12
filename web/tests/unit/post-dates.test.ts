import { describe, expect, it } from "vitest";

import { getPostDates } from "@/lib/post-dates";

describe("getPostDates", () => {
  it("prefers the publication date over creation", () => {
    expect(
      getPostDates({
        createdAt: "2026-01-01T00:00:00.000Z",
        publishedAt: "2026-02-01T00:00:00.000Z",
        updatedAt: "2026-02-02T00:00:00.000Z",
      }),
    ).toEqual({
      published: "2026-02-01T00:00:00.000Z",
      modified: "2026-02-02T00:00:00.000Z",
    });
  });

  it("falls back to creation when there is no publication date", () => {
    expect(
      getPostDates({
        createdAt: "2026-01-01T00:00:00.000Z",
        publishedAt: null,
        updatedAt: null,
      }),
    ).toEqual({
      published: "2026-01-01T00:00:00.000Z",
      modified: "2026-01-01T00:00:00.000Z",
    });
  });

  it("clamps modification to publication when the edit predates publishing", () => {
    expect(
      getPostDates({
        createdAt: "2026-01-01T00:00:00.000Z",
        publishedAt: "2026-03-01T00:00:00.000Z",
        updatedAt: "2026-02-01T00:00:00.000Z",
      }),
    ).toEqual({
      published: "2026-03-01T00:00:00.000Z",
      modified: "2026-03-01T00:00:00.000Z",
    });
  });
});
