import "server-only";

import { z } from "zod";

import { getAdventureLogEnv, type AdventureLogEnv } from "@/lib/env";
import type { AdventureLogLocation } from "@/lib/adventurelog/wishlist-sync";

/**
 * Server-side client for the self-hosted AdventureLog REST API.
 *
 * The API key grants full account access, so this module is server-only and
 * the key is never logged, echoed in errors, or shipped to the browser.
 * AdventureLog has no read-only keys yet (v0.14).
 */

const DEFAULT_TIMEOUT_MS = 5_000;

export type AdventureLogFailureReason =
  "unconfigured" | "timeout" | "network" | "http" | "invalid_response";

export class AdventureLogUnavailableError extends Error {
  readonly reason: AdventureLogFailureReason;
  readonly status?: number;

  constructor(
    reason: AdventureLogFailureReason,
    message: string,
    status?: number,
  ) {
    super(message);
    this.name = "AdventureLogUnavailableError";
    this.reason = reason;
    this.status = status;
  }
}

const slimCollectionSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  description: z.string().nullable().optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  day_count: z.number().int().nullable().optional(),
  days_until_start: z.number().int().nullable().optional(),
  status: z.string().nullable().optional(),
  type: z.string().optional(),
  location_count: z.number().int().nullable().optional(),
  primary_image: z.string().nullable().optional(),
});

const collectionListSchema = z.object({
  count: z.number().int().nonnegative(),
  results: z.array(slimCollectionSchema),
});

const checklistItemSchema = z.object({
  id: z.string().optional(),
  name: z.string().optional(),
  is_checked: z.boolean(),
});

const checklistSchema = z.object({
  id: z.string(),
  name: z.string(),
  items: z.array(checklistItemSchema),
});

const tripNoteSchema = z.object({
  id: z.string(),
  name: z.string(),
  content: z.string().nullable().optional(),
  date: z.string().nullable().optional(),
});

const tripLodgingSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  location: z.string().nullable().optional(),
  check_in: z.string().nullable().optional(),
  check_out: z.string().nullable().optional(),
});

const tripTransportationSchema = z.object({
  id: z.string(),
  type: z.string().nullable().optional(),
  name: z.string(),
  description: z.string().nullable().optional(),
  date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  from_location: z.string().nullable().optional(),
  to_location: z.string().nullable().optional(),
  flight_number: z.string().nullable().optional(),
});

const collectionLocationSchema = z.object({
  id: z.string(),
  name: z.string(),
  latitude: z.number().nullable().optional(),
  longitude: z.number().nullable().optional(),
});

const collectionDetailSchema = z.object({
  id: z.string(),
  name: z.string().optional(),
  description: z.string().nullable().optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  day_count: z.number().int().nullable().optional(),
  status: z.string().nullable().optional(),
  timezone: z.string().optional(),
  locations: z.array(collectionLocationSchema).optional(),
  notes: z.array(tripNoteSchema).optional(),
  checklists: z.array(checklistSchema),
  lodging: z.array(tripLodgingSchema).optional(),
  transportations: z.array(tripTransportationSchema).optional(),
});

const itineraryDaySchema = z.object({
  id: z.string(),
  index: z.number().int(),
  date: z.string().nullable().optional(),
  name: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
});

const itineraryItemSchema = z.object({
  id: z.string(),
  content_type: z.string(),
  object_id: z.string(),
  object_name: z.string().nullable().optional(),
  day_index: z.number().int().nullable().optional(),
  order: z.number().int().nullable().optional(),
  start_time: z.string().nullable().optional(),
  end_time: z.string().nullable().optional(),
  is_global: z.boolean().optional(),
});

const itineraryDaysSchema = z.array(itineraryDaySchema);
const itineraryItemsSchema = z.array(itineraryItemSchema);

export type AdventureLogTrip = {
  id: string;
  name: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  dayCount: number | null;
  daysUntilStart: number | null;
  status: string | null;
  locationCount: number | null;
};

export type ChecklistProgress = {
  checked: number;
  total: number;
};

export type UpcomingTrip = AdventureLogTrip & {
  checklist: ChecklistProgress | null;
};

export type TravelOverview = {
  upcomingTrips: AdventureLogTrip[];
  nextTrip: UpcomingTrip | null;
  configured: boolean;
};

type ClientOptions = {
  config?: AdventureLogEnv | null;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

async function requestJsonResponse<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  options: ClientOptions,
  init: RequestInit = {},
): Promise<{ data: z.infer<Schema>; etag: string | null }> {
  const config =
    options.config === undefined ? getAdventureLogEnv() : options.config;

  if (!config) {
    throw new AdventureLogUnavailableError(
      "unconfigured",
      "AdventureLog is not configured",
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const url = `${config.baseUrl}${path}`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      ...init,
      headers: {
        Accept: "application/json",
        "X-API-Key": config.apiKey,
        ...(config.origin &&
        init.method &&
        !["GET", "HEAD"].includes(init.method.toUpperCase())
          ? { Origin: config.origin }
          : {}),
        ...(init.headers as Record<string, string> | undefined),
      },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      throw new AdventureLogUnavailableError(
        "timeout",
        "AdventureLog did not respond in time",
      );
    }
    throw new AdventureLogUnavailableError(
      "network",
      "AdventureLog is unreachable",
    );
  }

  if (!response.ok) {
    throw new AdventureLogUnavailableError(
      "http",
      `AdventureLog returned HTTP ${response.status}`,
      response.status,
    );
  }

  let payload: unknown;
  if (response.status === 204) {
    payload = undefined;
  } else {
    try {
      payload = await response.json();
    } catch {
      throw new AdventureLogUnavailableError(
        "invalid_response",
        "AdventureLog returned a non-JSON response",
      );
    }
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new AdventureLogUnavailableError(
      "invalid_response",
      "AdventureLog returned an unexpected payload",
    );
  }

  return { data: parsed.data, etag: readEtag(response) };
}

/**
 * Proxies may weaken an ETag (`W/"…"`) on the way out, but `If-Match` needs
 * the strong validator the server stored, so drop the weakness marker.
 */
function readEtag(response: Response): string | null {
  const etag = response.headers.get("etag");
  return etag ? etag.replace(/^W\//, "") : null;
}

async function requestJson<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  options: ClientOptions,
  init: RequestInit = {},
): Promise<z.infer<Schema>> {
  return (await requestJsonResponse(path, schema, options, init)).data;
}

function toTrip(collection: z.infer<typeof slimCollectionSchema>) {
  return {
    id: collection.id,
    name: collection.name,
    description: collection.description ?? null,
    startDate: collection.start_date ?? null,
    endDate: collection.end_date ?? null,
    dayCount: collection.day_count ?? null,
    daysUntilStart: collection.days_until_start ?? null,
    status: collection.status ?? null,
    locationCount: collection.location_count ?? null,
  } satisfies AdventureLogTrip;
}

export async function listUpcomingTrips(
  options: ClientOptions & { limit?: number } = {},
): Promise<AdventureLogTrip[]> {
  return listTrips({ ...options, status: "upcoming" });
}

export async function listTrips(
  options: ClientOptions & { limit?: number; status?: string } = {},
): Promise<AdventureLogTrip[]> {
  const params = new URLSearchParams({
    type: "trip",
    ordering: "start_date",
    page_size: String(options.limit ?? 5),
  });
  if (options.status) {
    params.set("status", options.status);
  }

  const data = await requestJson(
    `/api/collections?${params.toString()}`,
    collectionListSchema,
    options,
  );

  return data.results.map(toTrip);
}

export type CollectionSummary = {
  id: string;
  name: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  dayCount: number | null;
  status: string | null;
};

/** Lightweight collection summary for cards and link labels. */
export async function getCollectionSummary(
  collectionId: string,
  options: ClientOptions = {},
): Promise<CollectionSummary> {
  const data = await requestJson(
    `/api/collections/${encodeURIComponent(collectionId)}`,
    collectionDetailSchema,
    options,
  );

  return {
    id: data.id,
    name: data.name ?? "Untitled trip",
    description: data.description ?? null,
    startDate: data.start_date ?? null,
    endDate: data.end_date ?? null,
    dayCount: data.day_count ?? null,
    status: data.status ?? null,
  };
}

const alLocationSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable().optional(),
  latitude: z.number(),
  longitude: z.number(),
  updated_at: z.string().nullable().optional(),
  visits: z
    .array(
      z.object({
        start_date: z.string().nullable().optional(),
        end_date: z.string().nullable().optional(),
      }),
    )
    .optional(),
});

const alLocationListSchema = z.object({
  count: z.number().int().nonnegative(),
  next: z.string().nullable().optional(),
  results: z.array(alLocationSchema),
});

export type AdventureLogLocationRecord = z.infer<typeof alLocationSchema>;

function latestVisitYear(record: AdventureLogLocationRecord): number | null {
  let year: number | null = null;
  for (const visit of record.visits ?? []) {
    const date = visit.end_date ?? visit.start_date;
    const parsed = date ? new Date(date) : null;
    if (parsed && !Number.isNaN(parsed.getTime())) {
      const value = parsed.getUTCFullYear();
      if (year === null || value > year) year = value;
    }
  }
  return year;
}

export function toAdventureLogLocation(
  record: AdventureLogLocationRecord & { etag?: string | null },
): AdventureLogLocation {
  return {
    id: record.id,
    name: record.name,
    description: record.description ?? null,
    latitude: record.latitude,
    longitude: record.longitude,
    updatedAt: record.updated_at ?? null,
    etag: record.etag ?? null,
    latestVisitYear: latestVisitYear(record),
  };
}

async function rawRequest(
  path: string,
  init: RequestInit,
  options: ClientOptions,
): Promise<Response> {
  const config =
    options.config === undefined ? getAdventureLogEnv() : options.config;
  if (!config) {
    throw new AdventureLogUnavailableError(
      "unconfigured",
      "AdventureLog is not configured",
    );
  }

  const fetchImpl = options.fetchImpl ?? fetch;
  return fetchImpl(`${config.baseUrl}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      "X-API-Key": config.apiKey,
      ...(init.headers as Record<string, string> | undefined),
    },
    signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    cache: "no-store",
  });
}

/** Every location, following the API's page links, hydrated with its detail. */
export async function listAdventureLogLocations(
  options: ClientOptions = {},
): Promise<Array<AdventureLogLocationRecord & { etag: string | null }>> {
  const records: AdventureLogLocationRecord[] = [];
  let page = 1;

  for (;;) {
    const response = await rawRequest(
      `/api/locations?page=${page}&page_size=200`,
      { method: "GET" },
      options,
    );
    if (!response.ok) {
      throw new AdventureLogUnavailableError(
        "http",
        `AdventureLog returned HTTP ${response.status}`,
        response.status,
      );
    }
    const parsed = alLocationListSchema.safeParse(await response.json());
    if (!parsed.success) {
      throw new AdventureLogUnavailableError(
        "invalid_response",
        "AdventureLog returned an unexpected locations payload",
      );
    }
    records.push(...parsed.data.results);
    if (!parsed.data.next || parsed.data.results.length === 0) break;
    page += 1;
  }

  // The list serializer omits description, visits and ETag, so hydrate each
  // record from its detail endpoint. The wishlist sync is a low-frequency job.
  return Promise.all(
    records.map(async (record) => {
      const detail = await getLocationWithEtag(record.id, options);
      return { ...detail.record, etag: detail.etag };
    }),
  );
}

export async function createAdventureLogLocation(
  input: {
    name: string;
    description: string | null;
    latitude: number;
    longitude: number;
  },
  options: ClientOptions = {},
): Promise<AdventureLogLocationRecord> {
  const response = await rawRequest(
    "/api/locations",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: input.name,
        description: input.description ?? "",
        latitude: input.latitude,
        longitude: input.longitude,
      }),
    },
    options,
  );

  if (!response.ok) {
    throw new AdventureLogUnavailableError(
      "http",
      `AdventureLog returned HTTP ${response.status}`,
      response.status,
    );
  }

  const parsed = alLocationSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new AdventureLogUnavailableError(
      "invalid_response",
      "AdventureLog returned an unexpected location payload",
    );
  }
  return parsed.data;
}

export type LocationWriteResult =
  | { ok: true; record: AdventureLogLocationRecord; etag: string | null }
  | { ok: false; conflict: AdventureLogLocationRecord; etag: string | null };

async function getLocationWithEtag(
  id: string,
  options: ClientOptions,
): Promise<{ record: AdventureLogLocationRecord; etag: string | null }> {
  const response = await rawRequest(
    `/api/locations/${encodeURIComponent(id)}`,
    { method: "GET" },
    options,
  );
  if (!response.ok) {
    throw new AdventureLogUnavailableError(
      "http",
      `AdventureLog returned HTTP ${response.status}`,
      response.status,
    );
  }
  const parsed = alLocationSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new AdventureLogUnavailableError(
      "invalid_response",
      "AdventureLog returned an unexpected location payload",
    );
  }
  return { record: parsed.data, etag: readEtag(response) };
}

/** PATCH with If-Match; a 412 returns the current record for one retry. */
export async function updateAdventureLogLocation(
  input: {
    id: string;
    name: string;
    description: string | null;
    etag: string | null;
  },
  options: ClientOptions = {},
): Promise<LocationWriteResult> {
  let etag = input.etag;
  if (!etag) {
    etag = (await getLocationWithEtag(input.id, options)).etag;
  }

  const response = await rawRequest(
    `/api/locations/${encodeURIComponent(input.id)}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        ...(etag ? { "If-Match": etag } : {}),
      },
      body: JSON.stringify({
        name: input.name,
        description: input.description ?? "",
      }),
    },
    options,
  );

  if (response.status === 412) {
    const current = await getLocationWithEtag(input.id, options);
    return { ok: false, conflict: current.record, etag: current.etag };
  }

  if (!response.ok) {
    throw new AdventureLogUnavailableError(
      "http",
      `AdventureLog returned HTTP ${response.status}`,
      response.status,
    );
  }

  const parsed = alLocationSchema.safeParse(await response.json());
  if (!parsed.success) {
    throw new AdventureLogUnavailableError(
      "invalid_response",
      "AdventureLog returned an unexpected location payload",
    );
  }

  return { ok: true, record: parsed.data, etag: readEtag(response) };
}

export async function createAdventureLogVisit(
  input: { locationId: string; year: number },
  options: ClientOptions = {},
): Promise<void> {
  const date = `${input.year}-01-01`;
  const response = await rawRequest(
    "/api/visits",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        location: input.locationId,
        start_date: date,
        end_date: date,
        timezone: "UTC",
      }),
    },
    options,
  );

  if (!response.ok) {
    throw new AdventureLogUnavailableError(
      "http",
      `AdventureLog returned HTTP ${response.status}`,
      response.status,
    );
  }
}

export type TripPlanItem = {
  id: string;
  contentType: string;
  objectId: string;
  objectName: string | null;
  dayIndex: number | null;
  order: number | null;
  startTime: string | null;
  endTime: string | null;
};

export type TripPlanDay = {
  id: string;
  index: number;
  date: string | null;
  name: string | null;
  description: string | null;
  items: TripPlanItem[];
};

export type TripNote = {
  id: string;
  name: string;
  content: string | null;
  date: string | null;
};

export type TripChecklistItem = {
  id: string;
  name: string;
  isChecked: boolean;
};

export type TripChecklist = {
  id: string;
  name: string;
  items: TripChecklistItem[];
};

export type TripLodging = {
  id: string;
  name: string;
  description: string | null;
  location: string | null;
  checkIn: string | null;
  checkOut: string | null;
};

export type TripTransport = {
  id: string;
  type: string | null;
  name: string;
  description: string | null;
  fromLocation: string | null;
  toLocation: string | null;
  date: string | null;
  endDate: string | null;
  flightNumber: string | null;
};

export type TripLocation = {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
};

export type TripDetail = {
  id: string;
  name: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  dayCount: number | null;
  status: string | null;
  days: TripPlanDay[];
  notes: TripNote[];
  checklists: TripChecklist[];
  lodging: TripLodging[];
  transport: TripTransport[];
  locations: TripLocation[];
};

/** Trip summary plus its day-by-day plan, resolved in one round of calls. */
export async function getTripDetail(
  collectionId: string,
  options: ClientOptions = {},
): Promise<TripDetail> {
  const id = encodeURIComponent(collectionId);
  const [collection, days, items] = await Promise.all([
    requestJson(`/api/collections/${id}`, collectionDetailSchema, options),
    requestJson(`/api/collections/${id}/days`, itineraryDaysSchema, options),
    requestJson(
      `/api/collections/${id}/itinerary-items`,
      itineraryItemsSchema,
      options,
    ),
  ]);

  // The itinerary item's `object_name` is the model class name in AdventureLog
  // v0.14, not the record's display name. Resolve names from the collection's
  // records so stops, notes, lodging and transport stay readable offline.
  const recordNames = new Map<string, string>();
  for (const location of collection.locations ?? []) {
    recordNames.set(`location:${location.id}`, location.name);
  }
  for (const note of collection.notes ?? []) {
    recordNames.set(`note:${note.id}`, note.name);
  }
  for (const lodging of collection.lodging ?? []) {
    recordNames.set(`lodging:${lodging.id}`, lodging.name);
  }
  for (const transport of collection.transportations ?? []) {
    recordNames.set(`transportation:${transport.id}`, transport.name);
  }

  const planItems: TripPlanItem[] = items.map((item) => ({
    id: item.id,
    contentType: item.content_type,
    objectId: item.object_id,
    objectName:
      recordNames.get(`${item.content_type}:${item.object_id}`) ??
      item.object_name ??
      null,
    dayIndex: item.day_index ?? null,
    order: item.order ?? null,
    startTime: item.start_time ?? null,
    endTime: item.end_time ?? null,
  }));

  return {
    id: collection.id,
    name: collection.name ?? "Untitled trip",
    description: collection.description ?? null,
    startDate: collection.start_date ?? null,
    endDate: collection.end_date ?? null,
    dayCount: collection.day_count ?? null,
    status: collection.status ?? null,
    days: days
      .slice()
      .sort((a, b) => a.index - b.index)
      .map((day) => ({
        id: day.id,
        index: day.index,
        date: day.date ?? null,
        name: day.name ?? null,
        description: day.description ?? null,
        items: planItems
          .filter((item) => item.dayIndex === day.index)
          .sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
      })),
    notes: (collection.notes ?? []).map((note) => ({
      id: note.id,
      name: note.name,
      content: note.content ?? null,
      date: note.date ?? null,
    })),
    checklists: collection.checklists.map((checklist) => ({
      id: checklist.id,
      name: checklist.name,
      items: checklist.items.map((item, index) => ({
        id: item.id ?? `${checklist.id}-${index}`,
        name: item.name ?? "Item",
        isChecked: item.is_checked,
      })),
    })),
    lodging: (collection.lodging ?? []).map((lodging) => ({
      id: lodging.id,
      name: lodging.name,
      description: lodging.description ?? null,
      location: lodging.location ?? null,
      checkIn: lodging.check_in ?? null,
      checkOut: lodging.check_out ?? null,
    })),
    transport: (collection.transportations ?? []).map((transport) => ({
      id: transport.id,
      type: transport.type ?? null,
      name: transport.name,
      description: transport.description ?? null,
      fromLocation: transport.from_location ?? null,
      toLocation: transport.to_location ?? null,
      date: transport.date ?? null,
      endDate: transport.end_date ?? null,
      flightNumber: transport.flight_number ?? null,
    })),
    locations: (collection.locations ?? []).map((location) => ({
      id: location.id,
      name: location.name,
      latitude: location.latitude ?? null,
      longitude: location.longitude ?? null,
    })),
  };
}

export async function getChecklistProgress(
  collectionId: string,
  options: ClientOptions = {},
): Promise<ChecklistProgress> {
  const data = await requestJson(
    `/api/collections/${encodeURIComponent(collectionId)}`,
    collectionDetailSchema,
    options,
  );

  let checked = 0;
  let total = 0;
  for (const checklist of data.checklists) {
    for (const item of checklist.items) {
      total += 1;
      if (item.is_checked) {
        checked += 1;
      }
    }
  }

  return { checked, total };
}

/**
 * Everything the admin travel widget needs. Never throws for an unavailable
 * service: the caller renders the degraded state from `configured`.
 */
export async function getTravelOverview(
  options: ClientOptions & { limit?: number } = {},
): Promise<TravelOverview> {
  const config =
    options.config === undefined ? getAdventureLogEnv() : options.config;

  if (!config) {
    return { upcomingTrips: [], nextTrip: null, configured: false };
  }

  const clientOptions: ClientOptions = { ...options, config };
  const upcomingTrips = await listUpcomingTrips(clientOptions);
  const next = upcomingTrips[0] ?? null;

  if (!next) {
    return { upcomingTrips, nextTrip: null, configured: true };
  }

  let checklist: ChecklistProgress | null = null;
  try {
    checklist = await getChecklistProgress(next.id, clientOptions);
  } catch {
    // The checklist is a bonus: keep the trip list when only this fails.
    checklist = null;
  }

  return {
    upcomingTrips,
    nextTrip: { ...next, checklist },
    configured: true,
  };
}

// ---------------------------------------------------------------------------
// Planner writes
// ---------------------------------------------------------------------------

const placeSearchResultSchema = z.object({
  name: z.string().nullable().optional(),
  display_name: z.string().nullable().optional(),
  lat: z.number().nullable().optional(),
  lon: z.number().nullable().optional(),
  place_id: z.string().nullable().optional(),
  type: z.string().nullable().optional(),
  category: z.string().nullable().optional(),
  provider: z.string().nullable().optional(),
});

const placeSearchResponseSchema = z.object({
  count: z.number().int().nonnegative(),
  results: z.array(placeSearchResultSchema),
});

export type PlaceSearchResult = {
  name: string;
  displayName: string | null;
  latitude: number | null;
  longitude: number | null;
  placeId: string | null;
  type: string | null;
  category: string | null;
  provider: string | null;
};

/** Free-text place search used when charting a trip. Read-only. */
export async function searchPlaces(
  query: string,
  options: ClientOptions = {},
): Promise<PlaceSearchResult[]> {
  const params = new URLSearchParams({ q: query });

  const data = await requestJson(
    `/api/places/search/?${params.toString()}`,
    placeSearchResponseSchema,
    options,
  );

  return data.results.map((result) => ({
    name: result.name ?? "Unknown place",
    displayName: result.display_name ?? null,
    latitude: result.lat ?? null,
    longitude: result.lon ?? null,
    placeId: result.place_id ?? null,
    type: result.type ?? null,
    category: result.category ?? null,
    provider: result.provider ?? null,
  }));
}

const createdTripSchema = z.object({
  id: z.string().min(1),
  name: z.string().optional(),
  description: z.string().nullable().optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  day_count: z.number().int().nullable().optional(),
});

export type CreatedTrip = {
  id: string;
  name: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  dayCount: number | null;
};

export type CreateTripInput = {
  name: string;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
};

/** Create a trip collection. AdventureLog requires only a name. */
export async function createTrip(
  input: CreateTripInput,
  options: ClientOptions = {},
): Promise<CreatedTrip> {
  const data = await requestJson(
    "/api/collections",
    createdTripSchema,
    options,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: input.name,
        type: "trip",
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.startDate ? { start_date: input.startDate } : {}),
        ...(input.endDate ? { end_date: input.endDate } : {}),
      }),
    },
  );

  return {
    id: data.id,
    name: data.name ?? input.name,
    description: data.description ?? null,
    startDate: data.start_date ?? null,
    endDate: data.end_date ?? null,
    dayCount: data.day_count ?? null,
  };
}

function toPlanItem(item: z.infer<typeof itineraryItemSchema>): TripPlanItem {
  return {
    id: item.id,
    contentType: item.content_type,
    objectId: item.object_id,
    objectName: item.object_name ?? null,
    dayIndex: item.day_index ?? null,
    order: item.order ?? null,
    startTime: item.start_time ?? null,
    endTime: item.end_time ?? null,
  };
}

export type ItineraryContentType =
  "location" | "lodging" | "transportation" | "note" | "checklist" | "visit";

export type AddItineraryItemInput = {
  collectionId: string;
  contentType: ItineraryContentType;
  objectId: string;
  dayIndex?: number | null;
  order?: number | null;
  startTime?: string | null;
  endTime?: string | null;
};

/** Place an existing record (location, note, lodging, …) on the plan. */
export async function addItineraryItem(
  input: AddItineraryItemInput,
  options: ClientOptions = {},
): Promise<TripPlanItem> {
  const data = await requestJson(
    `/api/collections/${encodeURIComponent(input.collectionId)}/itinerary-items`,
    itineraryItemSchema,
    options,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        content_type: input.contentType,
        object_id: input.objectId,
        ...(input.dayIndex !== undefined ? { day_index: input.dayIndex } : {}),
        ...(input.order !== undefined ? { order: input.order } : {}),
        ...(input.startTime !== undefined
          ? { start_time: input.startTime }
          : {}),
        ...(input.endTime !== undefined ? { end_time: input.endTime } : {}),
      }),
    },
  );

  return toPlanItem(data);
}

export type MoveItineraryItemInput = {
  collectionId: string;
  itemId: string;
  dayIndex?: number | null;
  order?: number | null;
  startTime?: string | null;
  endTime?: string | null;
};

/** Move an item to another day/position, or change its times. */
export async function moveItineraryItem(
  input: MoveItineraryItemInput,
  options: ClientOptions = {},
): Promise<TripPlanItem> {
  const data = await requestJson(
    `/api/collections/${encodeURIComponent(input.collectionId)}/itinerary-items/${encodeURIComponent(input.itemId)}`,
    itineraryItemSchema,
    options,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(input.dayIndex !== undefined ? { day_index: input.dayIndex } : {}),
        ...(input.order !== undefined ? { order: input.order } : {}),
        ...(input.startTime !== undefined
          ? { start_time: input.startTime }
          : {}),
        ...(input.endTime !== undefined ? { end_time: input.endTime } : {}),
      }),
    },
  );

  return toPlanItem(data);
}

/** Remove an item from the plan. The placed record itself is kept. */
export async function deleteItineraryItem(
  input: { collectionId: string; itemId: string },
  options: ClientOptions = {},
): Promise<void> {
  await requestJson(
    `/api/collections/${encodeURIComponent(input.collectionId)}/itinerary-items/${encodeURIComponent(input.itemId)}`,
    z.void(),
    options,
    { method: "DELETE" },
  );
}

// ---------------------------------------------------------------------------
// Planner writes: trip metadata, days, reorder, notes, checklists, lodging,
// transport. Mapped results never carry prices or reservation numbers.
// ---------------------------------------------------------------------------

function toCreatedTrip(
  data: z.infer<typeof createdTripSchema>,
  fallbackName: string,
): CreatedTrip {
  return {
    id: data.id,
    name: data.name ?? fallbackName,
    description: data.description ?? null,
    startDate: data.start_date ?? null,
    endDate: data.end_date ?? null,
    dayCount: data.day_count ?? null,
  };
}

export type UpdateTripInput = {
  collectionId: string;
  name?: string;
  description?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  timezone?: string;
  etag?: string | null;
};

export type TripWriteResult =
  | { ok: true; trip: CreatedTrip; etag: string | null }
  | { ok: false; conflict: CreatedTrip; etag: string | null };

/**
 * PATCH a trip. Without an ETag the current one is read first; a 412 re-reads
 * the collection, re-applies the same patch and retries exactly once.
 */
export async function updateTrip(
  input: UpdateTripInput,
  options: ClientOptions = {},
): Promise<TripWriteResult> {
  const path = `/api/collections/${encodeURIComponent(input.collectionId)}`;
  const body = JSON.stringify({
    ...(input.name !== undefined ? { name: input.name } : {}),
    ...(input.description !== undefined
      ? { description: input.description }
      : {}),
    ...(input.startDate !== undefined ? { start_date: input.startDate } : {}),
    ...(input.endDate !== undefined ? { end_date: input.endDate } : {}),
    ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
  });

  let etag = input.etag ?? null;
  if (!etag) {
    etag = (await requestJsonResponse(path, createdTripSchema, options)).etag;
  }

  let conflict: CreatedTrip | null = null;

  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const { data, etag: nextEtag } = await requestJsonResponse(
        path,
        createdTripSchema,
        options,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            ...(etag ? { "If-Match": etag } : {}),
          },
          body,
        },
      );
      return {
        ok: true,
        trip: toCreatedTrip(data, input.name ?? "Trip"),
        etag: nextEtag,
      };
    } catch (cause) {
      if (
        !(cause instanceof AdventureLogUnavailableError) ||
        cause.status !== 412
      ) {
        throw cause;
      }
      const current = await requestJsonResponse(
        path,
        createdTripSchema,
        options,
      );
      conflict = toCreatedTrip(current.data, "Trip");
      etag = current.etag;
    }
  }

  return { ok: false, conflict: conflict as CreatedTrip, etag };
}

const planStateSchema = z.object({
  itinerary_days: z.array(itineraryDaySchema),
});

const planStateWithDaySchema = planStateSchema.extend({
  day: z.string(),
});

export type CreatedDay = {
  id: string;
  index: number | null;
  date: string | null;
  name: string | null;
  description: string | null;
};

function toCreatedDay(day: z.infer<typeof itineraryDaySchema>): CreatedDay {
  return {
    id: day.id,
    index: day.index ?? null,
    date: day.date ?? null,
    name: day.name ?? null,
    description: day.description ?? null,
  };
}

/** Insert a day; `position` becomes that day's index (default: last). */
export async function createDay(
  input: {
    collectionId: string;
    position?: number | null;
    name?: string | null;
    description?: string | null;
  },
  options: ClientOptions = {},
): Promise<CreatedDay> {
  const data = await requestJson(
    `/api/collections/${encodeURIComponent(input.collectionId)}/days`,
    planStateWithDaySchema,
    options,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(input.position ? { position: input.position } : {}),
        ...(input.name ? { name: input.name } : {}),
        ...(input.description ? { description: input.description } : {}),
      }),
    },
  );

  const day = data.itinerary_days.find((entry) => entry.id === data.day);
  if (!day) {
    throw new AdventureLogUnavailableError(
      "invalid_response",
      "AdventureLog did not return the new day",
    );
  }
  return toCreatedDay(day);
}

export async function updateDay(
  input: {
    collectionId: string;
    dayId: string;
    name?: string | null;
    description?: string | null;
    date?: string | null;
  },
  options: ClientOptions = {},
): Promise<CreatedDay> {
  const data = await requestJson(
    `/api/collections/${encodeURIComponent(input.collectionId)}/days/${encodeURIComponent(input.dayId)}`,
    itineraryDaySchema,
    options,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.date !== undefined ? { date: input.date } : {}),
      }),
    },
  );

  return toCreatedDay(data);
}

export type ReorderEntry = {
  id: string;
  order: number;
  dayIndex?: number | null;
};

const reorderResultSchema = z.object({
  items: z.array(itineraryItemSchema),
});

/** Set the day/order of several items in one call. */
export async function reorderItineraryItems(
  input: { collectionId: string; items: ReorderEntry[] },
  options: ClientOptions = {},
): Promise<TripPlanItem[]> {
  const data = await requestJson(
    `/api/collections/${encodeURIComponent(input.collectionId)}/itinerary/reorder`,
    reorderResultSchema,
    options,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        items: input.items.map((entry) => ({
          id: entry.id,
          order: entry.order,
          ...(entry.dayIndex !== undefined
            ? { day_index: entry.dayIndex }
            : {}),
        })),
      }),
    },
  );

  return data.items.map(toPlanItem);
}

function toNote(note: z.infer<typeof tripNoteSchema>): TripNote {
  return {
    id: note.id,
    name: note.name,
    content: note.content ?? null,
    date: note.date ?? null,
  };
}

export async function createNote(
  input: {
    collectionId: string;
    name: string;
    content?: string | null;
    date?: string | null;
  },
  options: ClientOptions = {},
): Promise<TripNote> {
  const data = await requestJson("/api/notes", tripNoteSchema, options, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.name,
      content: input.content ?? "",
      date: input.date ?? null,
      collection: input.collectionId,
    }),
  });

  return toNote(data);
}

export async function updateNote(
  input: {
    noteId: string;
    name?: string;
    content?: string | null;
    date?: string | null;
  },
  options: ClientOptions = {},
): Promise<TripNote> {
  const data = await requestJson(
    `/api/notes/${encodeURIComponent(input.noteId)}`,
    tripNoteSchema,
    options,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.content !== undefined ? { content: input.content } : {}),
        ...(input.date !== undefined ? { date: input.date } : {}),
      }),
    },
  );

  return toNote(data);
}

export type ChecklistItemInput = {
  id?: string;
  name: string;
  isChecked: boolean;
};

function toChecklist(
  checklist: z.infer<typeof checklistSchema>,
): TripChecklist {
  return {
    id: checklist.id,
    name: checklist.name,
    items: checklist.items.map((item, index) => ({
      id: item.id ?? `${checklist.id}-${index}`,
      name: item.name ?? "Item",
      isChecked: item.is_checked,
    })),
  };
}

function toChecklistItemBody(item: ChecklistItemInput) {
  return {
    ...(item.id ? { id: item.id } : {}),
    name: item.name,
    is_checked: item.isChecked,
  };
}

export async function createChecklist(
  input: {
    collectionId: string;
    name: string;
    items?: ChecklistItemInput[];
  },
  options: ClientOptions = {},
): Promise<TripChecklist> {
  const data = await requestJson("/api/checklists", checklistSchema, options, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.name,
      collection: input.collectionId,
      items: (input.items ?? []).map(toChecklistItemBody),
    }),
  });

  return toChecklist(data);
}

/** Rename a checklist and/or save its items (ids keep existing rows). */
export async function updateChecklist(
  input: {
    checklistId: string;
    name?: string;
    items?: ChecklistItemInput[];
  },
  options: ClientOptions = {},
): Promise<TripChecklist> {
  const data = await requestJson(
    `/api/checklists/${encodeURIComponent(input.checklistId)}`,
    checklistSchema,
    options,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.items !== undefined
          ? { items: input.items.map(toChecklistItemBody) }
          : {}),
      }),
    },
  );

  return toChecklist(data);
}

function toLodging(lodging: z.infer<typeof tripLodgingSchema>): TripLodging {
  return {
    id: lodging.id,
    name: lodging.name,
    description: lodging.description ?? null,
    location: lodging.location ?? null,
    checkIn: lodging.check_in ?? null,
    checkOut: lodging.check_out ?? null,
  };
}

export type LodgingInput = {
  collectionId: string;
  name: string;
  description?: string | null;
  location?: string | null;
  checkIn?: string | null;
  checkOut?: string | null;
};

export async function createLodging(
  input: LodgingInput,
  options: ClientOptions = {},
): Promise<TripLodging> {
  const data = await requestJson("/api/lodgings", tripLodgingSchema, options, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: input.name,
      collection: input.collectionId,
      description: input.description ?? "",
      location: input.location ?? null,
      check_in: input.checkIn ?? null,
      check_out: input.checkOut ?? null,
    }),
  });

  return toLodging(data);
}

export async function updateLodging(
  input: Partial<Omit<LodgingInput, "collectionId">> & { lodgingId: string },
  options: ClientOptions = {},
): Promise<TripLodging> {
  const data = await requestJson(
    `/api/lodgings/${encodeURIComponent(input.lodgingId)}`,
    tripLodgingSchema,
    options,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.location !== undefined ? { location: input.location } : {}),
        ...(input.checkIn !== undefined ? { check_in: input.checkIn } : {}),
        ...(input.checkOut !== undefined ? { check_out: input.checkOut } : {}),
      }),
    },
  );

  return toLodging(data);
}

function toTransport(
  transport: z.infer<typeof tripTransportationSchema>,
): TripTransport {
  return {
    id: transport.id,
    type: transport.type ?? null,
    name: transport.name,
    description: transport.description ?? null,
    fromLocation: transport.from_location ?? null,
    toLocation: transport.to_location ?? null,
    date: transport.date ?? null,
    endDate: transport.end_date ?? null,
    flightNumber: transport.flight_number ?? null,
  };
}

export type TransportationInput = {
  collectionId: string;
  name: string;
  type: string;
  description?: string | null;
  fromLocation?: string | null;
  toLocation?: string | null;
  date?: string | null;
  endDate?: string | null;
  flightNumber?: string | null;
};

export async function createTransportation(
  input: TransportationInput,
  options: ClientOptions = {},
): Promise<TripTransport> {
  const data = await requestJson(
    "/api/transportations",
    tripTransportationSchema,
    options,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: input.name,
        type: input.type,
        collection: input.collectionId,
        description: input.description ?? "",
        from_location: input.fromLocation ?? null,
        to_location: input.toLocation ?? null,
        date: input.date ?? null,
        end_date: input.endDate ?? null,
        flight_number: input.flightNumber ?? null,
      }),
    },
  );

  return toTransport(data);
}

export async function updateTransportation(
  input: Partial<Omit<TransportationInput, "collectionId">> & {
    transportationId: string;
  },
  options: ClientOptions = {},
): Promise<TripTransport> {
  const data = await requestJson(
    `/api/transportations/${encodeURIComponent(input.transportationId)}`,
    tripTransportationSchema,
    options,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.type !== undefined ? { type: input.type } : {}),
        ...(input.description !== undefined
          ? { description: input.description }
          : {}),
        ...(input.fromLocation !== undefined
          ? { from_location: input.fromLocation }
          : {}),
        ...(input.toLocation !== undefined
          ? { to_location: input.toLocation }
          : {}),
        ...(input.date !== undefined ? { date: input.date } : {}),
        ...(input.endDate !== undefined ? { end_date: input.endDate } : {}),
        ...(input.flightNumber !== undefined
          ? { flight_number: input.flightNumber }
          : {}),
      }),
    },
  );

  return toTransport(data);
}

const recommendationSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.string(),
  description: z.string().nullable().optional(),
  latitude: z.number(),
  longitude: z.number(),
  address: z.string().nullable().optional(),
  distance_km: z.number().nullable().optional(),
});

const recommendationResponseSchema = z.object({
  count: z.number().int().nonnegative(),
  category: z.string(),
  results: z.array(recommendationSchema),
  warnings: z.array(z.string()).optional(),
});

export const RECOMMENDATION_CATEGORIES = [
  "attractions",
  "culture",
  "nature",
  "food",
  "nightlife",
  "lodging",
  "activities",
  "tourism",
] as const;

export type RecommendationCategory = (typeof RECOMMENDATION_CATEGORIES)[number];

export type RecommendedPlace = {
  id: string;
  name: string;
  category: string;
  description: string | null;
  latitude: number;
  longitude: number;
  address: string | null;
  distanceKm: number | null;
};

/** Nearby suggestions for a day, from AdventureLog's recommendation sources. */
export async function getRecommendations(
  input: {
    category: string;
    latitude?: number | null;
    longitude?: number | null;
    limit?: number;
  },
  options: ClientOptions = {},
): Promise<RecommendedPlace[]> {
  const params = new URLSearchParams({
    category: input.category,
    limit: String(input.limit ?? 10),
  });
  if (input.latitude !== null && input.latitude !== undefined) {
    params.set("lat", String(input.latitude));
  }
  if (input.longitude !== null && input.longitude !== undefined) {
    params.set("lon", String(input.longitude));
  }

  const data = await requestJson(
    `/api/recommendations?${params.toString()}`,
    recommendationResponseSchema,
    options,
  );

  return data.results.map((result) => ({
    id: result.id,
    name: result.name,
    category: result.category,
    description: result.description ?? null,
    latitude: result.latitude,
    longitude: result.longitude,
    address: result.address ?? null,
    distanceKm: result.distance_km ?? null,
  }));
}
