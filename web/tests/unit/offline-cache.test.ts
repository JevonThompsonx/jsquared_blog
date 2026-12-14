import { afterEach, beforeEach, describe, expect, it } from "vitest";

import {
  clearOfflineTripCache,
  getCachedTrip,
  listCachedTrips,
  saveCachedTrip,
} from "@/lib/travel/offline-cache";
import type { TripDisplay } from "@/lib/travel/display";

import { FakeIndexedDB } from "./helpers/fake-indexeddb";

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
      ],
    },
  ],
  notes: [],
  checklists: [],
  lodging: [],
  transport: [],
};

describe("offline trip cache", () => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: new FakeIndexedDB(),
    });
  });

  afterEach(() => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: undefined,
    });
  });

  it("stores and retrieves a trip snapshot by slug", async () => {
    await saveCachedTrip({
      slug: "big-sur-abc12345",
      collectionId: "trip-1",
      fetchedAt: "2026-12-14T18:00:00.000Z",
      trip: TRIP,
    });

    const cached = await getCachedTrip("big-sur-abc12345");

    expect(cached?.fetchedAt).toBe("2026-12-14T18:00:00.000Z");
    expect(cached?.trip.name).toBe("Big Sur");
    expect(cached?.trip.days[0]?.items[0]?.objectName).toBe("Bixby Bridge");
  });

  it("lists cached trips newest first and clears the store", async () => {
    await saveCachedTrip({
      slug: "older-11111111",
      collectionId: "trip-1",
      fetchedAt: "2026-12-13T18:00:00.000Z",
      trip: TRIP,
    });
    await saveCachedTrip({
      slug: "newer-22222222",
      collectionId: "trip-2",
      fetchedAt: "2026-12-14T18:00:00.000Z",
      trip: { ...TRIP, id: "trip-2", name: "Yosemite" },
    });

    const listed = await listCachedTrips();
    expect(listed.map((entry) => entry.slug)).toEqual([
      "newer-22222222",
      "older-11111111",
    ]);

    await clearOfflineTripCache();

    expect(await listCachedTrips()).toEqual([]);
    expect(await getCachedTrip("newer-22222222")).toBeNull();
  });

  it("degrades to no-ops when IndexedDB is unavailable", async () => {
    Object.defineProperty(globalThis, "indexedDB", {
      configurable: true,
      value: undefined,
    });

    await expect(
      saveCachedTrip({
        slug: "x",
        collectionId: "x",
        fetchedAt: "2026-12-14T18:00:00.000Z",
        trip: TRIP,
      }),
    ).resolves.toBeUndefined();
    await expect(getCachedTrip("x")).resolves.toBeNull();
    await expect(listCachedTrips()).resolves.toEqual([]);
    await expect(clearOfflineTripCache()).resolves.toBeUndefined();
  });
});
