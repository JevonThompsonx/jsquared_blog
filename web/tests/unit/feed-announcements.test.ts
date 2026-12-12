import { describe, expect, it } from "vitest";

import {
  getLoadMoreAnnouncement,
  getSearchResultsAnnouncement,
} from "@/lib/feed-announcements";

describe("feed announcements (T7.4)", () => {
  it("announces how many stories loaded and whether more remain", () => {
    expect(getLoadMoreAnnouncement(3, true)).toBe("3 more stories loaded.");
    expect(getLoadMoreAnnouncement(1, true)).toBe("1 more story loaded.");
    expect(getLoadMoreAnnouncement(2, false)).toBe(
      "2 more stories loaded. You have reached the end.",
    );
  });

  it("announces an empty load without pretending something arrived", () => {
    expect(getLoadMoreAnnouncement(0, true)).toBe("No new stories loaded.");
    expect(getLoadMoreAnnouncement(0, false)).toBe(
      "You have reached the end of the stories.",
    );
  });

  it("announces search result counts with singular/plural and empty states", () => {
    expect(getSearchResultsAnnouncement(1, "Sierra")).toBe(
      '1 result for "Sierra".',
    );
    expect(getSearchResultsAnnouncement(4, "Sierra")).toBe(
      '4 results for "Sierra".',
    );
    expect(getSearchResultsAnnouncement(0, "Sierra")).toBe(
      'No results for "Sierra".',
    );
  });
});
