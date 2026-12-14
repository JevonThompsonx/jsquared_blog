import { describe, expect, it } from "vitest";

import {
  distanceMetres,
  findMatchingLocation,
  runWishlistSync,
  type AdventureLogLocation,
  type LocationApi,
  type WishlistRepository,
  type WishlistSyncPlace,
} from "@/lib/adventurelog/wishlist-sync";

function place(overrides: Partial<WishlistSyncPlace> = {}): WishlistSyncPlace {
  return {
    id: "place-1",
    name: "Bixby Bridge",
    description: "A famous bridge",
    latitude: 36.3714,
    longitude: -121.9017,
    visited: false,
    visitedYear: null,
    adventurelogLocationId: null,
    adventurelogUpdatedAt: null,
    ...overrides,
  };
}

function location(
  overrides: Partial<AdventureLogLocation> = {},
): AdventureLogLocation {
  return {
    id: "loc-1",
    name: "Bixby Bridge",
    description: "A famous bridge",
    latitude: 36.3714,
    longitude: -121.9017,
    updatedAt: "2026-12-01T00:00:00Z",
    etag: '"1"',
    latestVisitYear: null,
    ...overrides,
  };
}

function fakeRepo(places: WishlistSyncPlace[]) {
  const calls = { apply: 0, mapping: 0, synced: 0 };
  const repo: WishlistRepository = {
    async listPlaces() {
      return places.map((p) => ({ ...p }));
    },
    async applyAdventureLogFields(input) {
      calls.apply += 1;
      const target = places.find((p) => p.id === input.id)!;
      target.visited = input.visited;
      target.visitedYear = input.visitedYear;
      target.latitude = input.latitude;
      target.longitude = input.longitude;
      target.adventurelogUpdatedAt = input.adventurelogUpdatedAt;
    },
    async setMapping(input) {
      calls.mapping += 1;
      const target = places.find((p) => p.id === input.id)!;
      target.adventurelogLocationId = input.adventurelogLocationId;
      target.adventurelogUpdatedAt = input.adventurelogUpdatedAt;
    },
    async markSynced() {
      calls.synced += 1;
    },
  };
  return { repo, calls, places };
}

function fakeApi(locations: AdventureLogLocation[]) {
  const calls = { create: 0, update: 0, visit: 0 };
  let nextId = locations.length + 1;
  const api: LocationApi = {
    async listLocations() {
      return locations.map((l) => ({ ...l }));
    },
    async createLocation(input) {
      calls.create += 1;
      const created = location({
        id: `loc-${nextId++}`,
        name: input.name,
        description: input.description,
        latitude: input.latitude,
        longitude: input.longitude,
        latestVisitYear: null,
      });
      locations.push(created);
      return { ...created };
    },
    async updateLocation(input) {
      calls.update += 1;
      const current = locations.find((l) => l.id === input.id)!;
      if (input.etag && input.etag !== current.etag) {
        return { ok: false, conflict: { ...current } };
      }
      current.name = input.name;
      current.description = input.description;
      current.etag = `"${Number(current.etag?.replaceAll('"', "") ?? 0) + 1}"`;
      return { ok: true, location: { ...current } };
    },
    async createVisit(input) {
      calls.visit += 1;
      const current = locations.find((l) => l.id === input.locationId)!;
      current.latestVisitYear = input.year;
    },
  };
  return { api, calls, locations };
}

describe("wishlist sync matching", () => {
  it("matches by normalized name within 150 m only", () => {
    const near = location({ name: "  bixby   bridge " });
    expect(findMatchingLocation(place(), [near])?.id).toBe("loc-1");

    const far = location({
      latitude: 37.7749,
      longitude: -122.4194,
    });
    expect(findMatchingLocation(place(), [far])).toBeNull();

    expect(
      distanceMetres(
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 1 },
      ),
    ).toBeGreaterThan(100_000);
  });
});

describe("runWishlistSync", () => {
  it("maps a nearby same-named location instead of creating a duplicate", async () => {
    const places = [place()];
    const { repo, calls } = fakeRepo(places);
    const { api, calls: apiCalls } = fakeApi([location()]);

    const summary = await runWishlistSync({
      repository: repo,
      api,
      dryRun: false,
    });

    expect(summary.mapped).toBe(1);
    expect(apiCalls.create).toBe(0);
    expect(calls.mapping).toBe(1);
    expect(places[0].adventurelogLocationId).toBe("loc-1");
  });

  it("creates a location when the only same-named place is far away", async () => {
    const places = [place()];
    const { repo } = fakeRepo(places);
    const { api, calls } = fakeApi([
      location({ latitude: 37.7749, longitude: -122.4194 }),
    ]);

    const summary = await runWishlistSync({
      repository: repo,
      api,
      dryRun: false,
    });

    expect(summary.created).toBe(1);
    expect(calls.create).toBe(1);
    expect(places[0].adventurelogLocationId).not.toBeNull();
  });

  it("pulls AdventureLog-owned fields and pushes blog-owned fields", async () => {
    const places = [
      place({
        adventurelogLocationId: "loc-1",
        name: "Bixby Bridge",
        visited: false,
        visitedYear: null,
      }),
    ];
    const { repo, calls } = fakeRepo(places);
    const { api, locations } = fakeApi([
      location({
        name: "Old name",
        description: "Old description",
        latestVisitYear: 2024,
        latitude: 36.4,
        longitude: -121.9,
      }),
    ]);

    const summary = await runWishlistSync({
      repository: repo,
      api,
      dryRun: false,
    });

    expect(summary.pulled).toBe(1);
    expect(summary.pushed).toBe(1);
    expect(calls.apply).toBe(1);
    expect(places[0].visited).toBe(true);
    expect(places[0].visitedYear).toBe(2024);
    expect(places[0].latitude).toBe(36.4);
    expect(locations[0].name).toBe("Bixby Bridge");
    expect(locations[0].description).toBe("A famous bridge");
  });

  it("retries once on a 412 by re-reading the current record", async () => {
    const places = [place({ adventurelogLocationId: "loc-1" })];
    const { repo } = fakeRepo(places);
    const { api, locations } = fakeApi([
      location({ name: "Old name", etag: '"1"' }),
    ]);
    // Someone else changes the record between our read and our write.
    let firstWrite = true;
    const conflictingApi: LocationApi = {
      ...api,
      async updateLocation(input) {
        if (firstWrite) {
          firstWrite = false;
          locations[0].etag = '"2"';
          return { ok: false, conflict: { ...locations[0] } };
        }
        return api.updateLocation(input);
      },
    };

    const summary = await runWishlistSync({
      repository: repo,
      api: conflictingApi,
      dryRun: false,
    });

    expect(summary.conflicts).toBe(1);
    expect(summary.pushed).toBe(1);
    expect(locations[0].name).toBe("Bixby Bridge");
  });

  it("seeds a visit instead of clearing a visited place when AdventureLog has none", async () => {
    const places = [
      place({
        adventurelogLocationId: "loc-1",
        visited: true,
        visitedYear: 2023,
      }),
    ];
    const { repo } = fakeRepo(places);
    const { api, calls, locations } = fakeApi([location()]);

    const summary = await runWishlistSync({
      repository: repo,
      api,
      dryRun: false,
    });

    expect(summary.seededVisits).toBe(1);
    expect(summary.pulled).toBe(0);
    expect(calls.visit).toBe(1);
    expect(locations[0].latestVisitYear).toBe(2023);
    expect(places[0].visited).toBe(true);
  });

  it("is idempotent: a second run reports unchanged", async () => {
    const places = [place({ adventurelogLocationId: "loc-1" })];
    const { repo } = fakeRepo(places);
    const { api } = fakeApi([location()]);

    const first = await runWishlistSync({
      repository: repo,
      api,
      dryRun: false,
    });
    const second = await runWishlistSync({
      repository: repo,
      api,
      dryRun: false,
    });

    expect(first.unchanged).toBe(1);
    expect(second.unchanged).toBe(1);
    expect(second.created).toBe(0);
    expect(second.pulled).toBe(0);
    expect(second.pushed).toBe(0);
    expect(second.conflicts).toBe(0);
  });

  it("never imports unmapped AdventureLog locations, only counts them", async () => {
    const { repo } = fakeRepo([]);
    const { api } = fakeApi([
      location({ id: "private-1", name: "Secret spot" }),
    ]);

    const summary = await runWishlistSync({
      repository: repo,
      api,
      dryRun: false,
    });

    expect(summary.unmappedAdventureLogLocations).toBe(1);
    expect(summary.created).toBe(0);
    expect(summary.mapped).toBe(0);
  });

  it("flags a missing mapped location instead of deleting the wishlist row", async () => {
    const places = [place({ adventurelogLocationId: "gone" })];
    const { repo } = fakeRepo(places);
    const { api } = fakeApi([]);

    const summary = await runWishlistSync({
      repository: repo,
      api,
      dryRun: false,
    });

    expect(summary.missing).toBe(1);
    expect(places).toHaveLength(1);
  });

  it("writes nothing in dry-run mode", async () => {
    const places = [place()];
    const { repo, calls } = fakeRepo(places);
    const { api, calls: apiCalls } = fakeApi([]);

    const summary = await runWishlistSync({
      repository: repo,
      api,
      dryRun: true,
    });

    expect(summary.dryRun).toBe(true);
    expect(summary.created).toBe(1);
    expect(apiCalls.create).toBe(0);
    expect(calls.mapping).toBe(0);
    expect(places[0].adventurelogLocationId).toBeNull();
  });
});
