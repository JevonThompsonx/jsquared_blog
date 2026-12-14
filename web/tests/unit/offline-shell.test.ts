// @vitest-environment jsdom

import fs from "node:fs";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { saveCachedTrip } from "@/lib/travel/offline-cache";
import type { TripDisplay } from "@/lib/travel/display";

import { FakeIndexedDB } from "./helpers/fake-indexeddb";

const SHELL_SCRIPT = fs.readFileSync(
  path.resolve(process.cwd(), "public/offline.js"),
  "utf8",
);

const TRIP: TripDisplay = {
  id: "trip-1",
  name: "Big Sur",
  description: "Coast weekend",
  startDate: "2027-03-01",
  endDate: "2027-03-03",
  dayCount: 1,
  status: "upcoming",
  days: [
    {
      id: "day-1",
      index: 1,
      date: "2027-03-01",
      name: "Arrival",
      description: null,
      items: [
        {
          id: "item-1",
          contentType: "location",
          objectId: "loc-1",
          objectName: "Bixby Bridge",
          startTime: null,
          endTime: null,
        },
        {
          id: "item-2",
          contentType: "note",
          objectId: "note-1",
          objectName: "Book dinner",
          startTime: null,
          endTime: null,
        },
      ],
    },
  ],
  notes: [
    {
      id: "note-1",
      name: "Book dinner",
      content: "Nepenthe at sunset",
      date: "2027-03-01",
    },
  ],
  checklists: [
    {
      id: "list-1",
      name: "Packing",
      items: [
        { id: "ci-1", name: "Tent", isChecked: true },
        { id: "ci-2", name: "Stove", isChecked: false },
      ],
    },
  ],
  lodging: [
    {
      id: "lodging-1",
      name: "Campground",
      description: "Site 12",
      location: "Big Sur",
      checkIn: null,
      checkOut: null,
    },
  ],
  transport: [
    {
      id: "transport-1",
      type: "car",
      name: "Road trip",
      description: "Highway 1",
      fromLocation: "Home",
      toLocation: "Big Sur",
      date: null,
      endDate: null,
      flightNumber: null,
    },
  ],
};

const FETCHED_AT = "2026-12-14T18:00:00.000Z";

async function flush() {
  for (let i = 0; i < 10; i += 1) {
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
}

describe("offline shell", () => {
  const originalNavigator = window.navigator;

  beforeEach(() => {
    const fake = new FakeIndexedDB();
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: fake,
    });
    Object.defineProperty(window, "indexedDB", {
      configurable: true,
      value: fake,
    });
    Object.defineProperty(window, "navigator", {
      configurable: true,
      value: { ...originalNavigator, onLine: false },
    });
    document.body.innerHTML = '<main id="offline-root"></main>';
  });

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = "";
    Object.defineProperty(window, "navigator", {
      configurable: true,
      value: originalNavigator,
    });
  });

  it("renders a cached trip with all sections and the staleness banner", async () => {
    await saveCachedTrip({
      slug: "big-sur-abc12345",
      collectionId: "trip-1",
      fetchedAt: FETCHED_AT,
      trip: TRIP,
    });
    window.history.replaceState({}, "", "/trips/big-sur-abc12345");

    new Function(SHELL_SCRIPT)();
    await flush();

    const text = document.body.textContent ?? "";
    expect(text).toContain("Big Sur");
    expect(text).toContain("Day 1");
    expect(text).toContain("Bixby Bridge");
    expect(text).toContain("Book dinner");
    expect(text).toContain("Nepenthe at sunset");
    expect(text).toContain("Packing");
    expect(text).toContain("Tent");
    expect(text).toContain("Campground");
    expect(text).toContain("Road trip");
    expect(text).toContain("Offline");
    expect(text).toContain(FETCHED_AT);
    expect(document.querySelector("button")).toBeNull();
  });

  it("lists cached trips when offline on /travel", async () => {
    await saveCachedTrip({
      slug: "big-sur-abc12345",
      collectionId: "trip-1",
      fetchedAt: FETCHED_AT,
      trip: TRIP,
    });
    window.history.replaceState({}, "", "/travel");

    new Function(SHELL_SCRIPT)();
    await flush();

    const text = document.body.textContent ?? "";
    expect(text).toContain("Big Sur");
    expect(text).toContain(FETCHED_AT);
    const link = document.querySelector('a[href="/trips/big-sur-abc12345"]');
    expect(link).not.toBeNull();
  });

  it("explains when a trip has not been saved for offline reading", async () => {
    window.history.replaceState({}, "", "/trips/not-cached-11111111");

    new Function(SHELL_SCRIPT)();
    await flush();

    expect(document.body.textContent).toContain("isn't saved for offline");
  });
});
