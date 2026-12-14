import "server-only";

/**
 * Two-way wishlist <-> AdventureLog location sync.
 *
 * Field ownership (ADR D5):
 * - AdventureLog owns `visited`, `visitedYear` and the coordinate point.
 * - The blog owns `name`, `locationName`, `description` and all presentation
 *   fields. Only `name` and `description` exist as writable AdventureLog
 *   fields, so those are the only ones pushed.
 *
 * The core is dependency-injected: the Drizzle repository and the HTTP API
 * adapter live outside, so the rules are unit-testable without a database or
 * network.
 */

export type WishlistSyncPlace = {
  id: string;
  name: string;
  description: string | null;
  latitude: number;
  longitude: number;
  visited: boolean;
  visitedYear: number | null;
  adventurelogLocationId: string | null;
  adventurelogUpdatedAt: Date | null;
};

export type AdventureLogLocation = {
  id: string;
  name: string;
  description: string | null;
  latitude: number;
  longitude: number;
  /** ISO timestamp of the record's last change, when the API exposes it. */
  updatedAt: string | null;
  /** ETag for If-Match, when the API exposes one. */
  etag: string | null;
  /** Year of the latest visit, derived from the visits list. */
  latestVisitYear: number | null;
};

export type WishlistRepository = {
  listPlaces(): Promise<WishlistSyncPlace[]>;
  applyAdventureLogFields(input: {
    id: string;
    visited: boolean;
    visitedYear: number | null;
    latitude: number;
    longitude: number;
    adventurelogUpdatedAt: Date | null;
    syncedAt: Date;
  }): Promise<void>;
  setMapping(input: {
    id: string;
    adventurelogLocationId: string;
    adventurelogUpdatedAt: Date | null;
    syncedAt: Date;
  }): Promise<void>;
  markSynced(id: string, syncedAt: Date): Promise<void>;
};

export type LocationApi = {
  listLocations(): Promise<AdventureLogLocation[]>;
  createLocation(input: {
    name: string;
    description: string | null;
    latitude: number;
    longitude: number;
  }): Promise<AdventureLogLocation>;
  updateLocation(input: {
    id: string;
    name: string;
    description: string | null;
    etag: string | null;
  }): Promise<
    | { ok: true; location: AdventureLogLocation }
    | { ok: false; conflict: AdventureLogLocation }
  >;
  /** Seed a visit when the blog already marks a place visited. */
  createVisit(input: { locationId: string; year: number }): Promise<void>;
};

export type SyncActionName =
  | "create"
  | "map"
  | "pull"
  | "push"
  | "seed-visit"
  | "conflict"
  | "missing"
  | "unchanged";

export type SyncAction = {
  placeId: string;
  placeName: string;
  locationId: string | null;
  action: SyncActionName;
  fields: string[];
};

export type SyncSummary = {
  dryRun: boolean;
  created: number;
  mapped: number;
  pulled: number;
  pushed: number;
  seededVisits: number;
  conflicts: number;
  missing: number;
  unchanged: number;
  unmappedAdventureLogLocations: number;
  actions: SyncAction[];
};

const COORDINATE_EPSILON = 0.000001;

function normalizeName(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Great-circle distance in metres. */
export function distanceMetres(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const earthRadius = 6_371_000;
  const toRad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(h)));
}

function sameCoordinate(a: number, b: number): boolean {
  return Math.abs(a - b) < COORDINATE_EPSILON;
}

function parseUpdatedAt(value: string | null): Date | null {
  if (!value) return null;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Match by normalized name within 150 m. Never by name alone: two places with
 * the same name in different regions are different places.
 */
export function findMatchingLocation(
  place: Pick<WishlistSyncPlace, "name" | "latitude" | "longitude">,
  locations: AdventureLogLocation[],
): AdventureLogLocation | null {
  const wanted = normalizeName(place.name);
  let best: { location: AdventureLogLocation; distance: number } | null = null;

  for (const location of locations) {
    if (normalizeName(location.name) !== wanted) continue;
    const distance = distanceMetres(place, location);
    if (distance > 150) continue;
    if (!best || distance < best.distance) {
      best = { location, distance };
    }
  }

  return best?.location ?? null;
}

export async function runWishlistSync(input: {
  repository: WishlistRepository;
  api: LocationApi;
  dryRun: boolean;
  now?: () => Date;
}): Promise<SyncSummary> {
  const now = input.now ?? (() => new Date());
  const [places, locations] = await Promise.all([
    input.repository.listPlaces(),
    input.api.listLocations(),
  ]);

  const byId = new Map(locations.map((location) => [location.id, location]));
  const mappedIds = new Set(
    places
      .map((place) => place.adventurelogLocationId)
      .filter((id): id is string => id !== null),
  );

  const summary: SyncSummary = {
    dryRun: input.dryRun,
    created: 0,
    mapped: 0,
    pulled: 0,
    pushed: 0,
    seededVisits: 0,
    conflicts: 0,
    missing: 0,
    unchanged: 0,
    unmappedAdventureLogLocations: locations.filter(
      (location) => !mappedIds.has(location.id),
    ).length,
    actions: [],
  };

  for (const place of places) {
    const stamp = now();
    let location = place.adventurelogLocationId
      ? (byId.get(place.adventurelogLocationId) ?? null)
      : null;

    if (place.adventurelogLocationId && !location) {
      summary.missing += 1;
      summary.actions.push({
        placeId: place.id,
        placeName: place.name,
        locationId: place.adventurelogLocationId,
        action: "missing",
        fields: [],
      });
      continue;
    }

    if (!location) {
      const match = findMatchingLocation(place, locations);
      if (match) {
        location = match;
        summary.mapped += 1;
        summary.actions.push({
          placeId: place.id,
          placeName: place.name,
          locationId: match.id,
          action: "map",
          fields: [],
        });
        if (!input.dryRun) {
          await input.repository.setMapping({
            id: place.id,
            adventurelogLocationId: match.id,
            adventurelogUpdatedAt: parseUpdatedAt(match.updatedAt),
            syncedAt: stamp,
          });
        }
      } else {
        const created = input.dryRun
          ? null
          : await input.api.createLocation({
              name: place.name,
              description: place.description,
              latitude: place.latitude,
              longitude: place.longitude,
            });
        summary.created += 1;
        summary.actions.push({
          placeId: place.id,
          placeName: place.name,
          locationId: created?.id ?? null,
          action: "create",
          fields: ["name", "description", "latitude", "longitude"],
        });
        if (created && !input.dryRun) {
          await input.repository.setMapping({
            id: place.id,
            adventurelogLocationId: created.id,
            adventurelogUpdatedAt: parseUpdatedAt(created.updatedAt),
            syncedAt: stamp,
          });
        }
        if (!created) {
          continue;
        }
        location = created;
      }
    }

    // The blog may already know a place was visited before AdventureLog did.
    // Seed that visit instead of letting the empty AdventureLog record clear it.
    if (place.visited && location.latestVisitYear === null) {
      const year = place.visitedYear ?? new Date().getUTCFullYear();
      if (!input.dryRun) {
        await input.api.createVisit({ locationId: location.id, year });
      }
      location = { ...location, latestVisitYear: year };
      summary.seededVisits += 1;
      summary.actions.push({
        placeId: place.id,
        placeName: place.name,
        locationId: location.id,
        action: "seed-visit",
        fields: ["visited", "visitedYear"],
      });
    }

    // Pull the fields AdventureLog owns.
    const pulledFields: string[] = [];
    if (place.visited !== (location.latestVisitYear !== null)) {
      pulledFields.push("visited");
    }
    if (place.visitedYear !== location.latestVisitYear) {
      pulledFields.push("visitedYear");
    }
    if (
      !sameCoordinate(place.latitude, location.latitude) ||
      !sameCoordinate(place.longitude, location.longitude)
    ) {
      pulledFields.push("coordinates");
    }

    if (pulledFields.length > 0 && !input.dryRun) {
      await input.repository.applyAdventureLogFields({
        id: place.id,
        visited: location.latestVisitYear !== null,
        visitedYear: location.latestVisitYear,
        latitude: location.latitude,
        longitude: location.longitude,
        adventurelogUpdatedAt: parseUpdatedAt(location.updatedAt),
        syncedAt: stamp,
      });
    }
    if (pulledFields.length > 0) {
      summary.pulled += 1;
      summary.actions.push({
        placeId: place.id,
        placeName: place.name,
        locationId: location.id,
        action: "pull",
        fields: pulledFields,
      });
    }

    // Push the fields the blog owns.
    const pushedFields: string[] = [];
    if (place.name !== location.name) pushedFields.push("name");
    if ((place.description ?? "") !== (location.description ?? "")) {
      pushedFields.push("description");
    }

    if (pushedFields.length === 0) {
      if (pulledFields.length === 0) {
        summary.unchanged += 1;
        summary.actions.push({
          placeId: place.id,
          placeName: place.name,
          locationId: location.id,
          action: "unchanged",
          fields: [],
        });
      }
      continue;
    }

    if (input.dryRun) {
      summary.pushed += 1;
      summary.actions.push({
        placeId: place.id,
        placeName: place.name,
        locationId: location.id,
        action: "push",
        fields: pushedFields,
      });
      continue;
    }

    let result = await input.api.updateLocation({
      id: location.id,
      name: place.name,
      description: place.description,
      etag: location.etag,
    });

    if (!result.ok) {
      // 412: re-read the current record, re-apply only owned fields, retry once.
      summary.conflicts += 1;
      const current = result.conflict;
      result = await input.api.updateLocation({
        id: current.id,
        name: place.name,
        description: place.description,
        etag: current.etag,
      });
      summary.actions.push({
        placeId: place.id,
        placeName: place.name,
        locationId: current.id,
        action: "conflict",
        fields: pushedFields,
      });
      if (!result.ok) {
        continue;
      }
    }

    summary.pushed += 1;
    summary.actions.push({
      placeId: place.id,
      placeName: place.name,
      locationId: location.id,
      action: "push",
      fields: pushedFields,
    });
    await input.repository.markSynced(place.id, stamp);
  }

  return summary;
}
