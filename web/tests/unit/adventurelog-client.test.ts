import { describe, expect, it, vi } from "vitest";

import {
  AdventureLogUnavailableError,
  addItineraryItem,
  createTrip,
  deleteItineraryItem,
  getChecklistProgress,
  getTravelOverview,
  getTripDetail,
  createChecklist,
  createDay,
  createLodging,
  createNote,
  createTransportation,
  listUpcomingTrips,
  moveItineraryItem,
  reorderItineraryItems,
  searchPlaces,
  updateChecklist,
  updateDay,
  updateLodging,
  updateNote,
  updateTransportation,
  updateTrip,
} from "@/lib/adventurelog/client";

const CONFIG = {
  baseUrl: "https://travel.example.test",
  apiKey: "al_test_key",
  origin: null,
};

function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

const TRIP = {
  id: "trip-1",
  name: "Big Sur",
  description: "Coast weekend",
  start_date: "2027-03-01",
  end_date: "2027-03-03",
  day_count: 3,
  days_until_start: 12,
  status: "upcoming",
  type: "trip",
  location_count: 4,
  primary_image: null,
};

describe("AdventureLog client", () => {
  it("reports unconfigured when no base URL or key is set", async () => {
    const fetchMock = vi.fn();

    const overview = await getTravelOverview({
      config: null,
      fetchImpl: fetchMock,
    });

    expect(overview).toEqual({
      upcomingTrips: [],
      nextTrip: null,
      configured: false,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("lists upcoming trips with the API key header", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        count: 1,
        results: [TRIP],
      }),
    );

    const trips = await listUpcomingTrips({
      config: CONFIG,
      fetchImpl: fetchMock,
    });

    expect(trips).toEqual([
      {
        id: "trip-1",
        name: "Big Sur",
        description: "Coast weekend",
        startDate: "2027-03-01",
        endDate: "2027-03-03",
        dayCount: 3,
        daysUntilStart: 12,
        status: "upcoming",
        locationCount: 4,
      },
    ]);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/api/collections?");
    expect(url).toContain("status=upcoming");
    expect(url).toContain("type=trip");
    expect((init.headers as Record<string, string>)["X-API-Key"]).toBe(
      "al_test_key",
    );
    expect(init.cache).toBe("no-store");
  });

  it("counts checked checklist items for a collection", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        id: "trip-1",
        checklists: [
          {
            id: "list-1",
            name: "Packing",
            items: [
              { is_checked: true },
              { is_checked: false },
              { is_checked: true },
            ],
          },
          { id: "list-2", name: "Food", items: [{ is_checked: false }] },
        ],
      }),
    );

    const progress = await getChecklistProgress("trip-1", {
      config: CONFIG,
      fetchImpl: fetchMock,
    });

    expect(progress).toEqual({ checked: 2, total: 4 });
  });

  it("builds the overview with checklist progress for the next trip", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ count: 1, results: [TRIP] }))
      .mockResolvedValueOnce(
        jsonResponse({
          id: "trip-1",
          checklists: [
            { id: "list-1", name: "Packing", items: [{ is_checked: true }] },
          ],
        }),
      );

    const overview = await getTravelOverview({
      config: CONFIG,
      fetchImpl: fetchMock,
    });

    expect(overview.configured).toBe(true);
    expect(overview.nextTrip?.name).toBe("Big Sur");
    expect(overview.nextTrip?.checklist).toEqual({ checked: 1, total: 1 });
  });

  it("keeps the trip list when checklist loading fails", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ count: 1, results: [TRIP] }))
      .mockRejectedValueOnce(new Error("boom"));

    const overview = await getTravelOverview({
      config: CONFIG,
      fetchImpl: fetchMock,
    });

    expect(overview.nextTrip?.name).toBe("Big Sur");
    expect(overview.nextTrip?.checklist).toBeNull();
  });

  it("maps an aborted request to a timeout", async () => {
    const timeout = new Error("aborted");
    timeout.name = "TimeoutError";
    const fetchMock = vi.fn().mockRejectedValue(timeout);

    await expect(
      listUpcomingTrips({ config: CONFIG, fetchImpl: fetchMock }),
    ).rejects.toMatchObject({
      name: "AdventureLogUnavailableError",
      reason: "timeout",
    });
  });

  it("maps a non-2xx response to an http failure", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}, 503));

    const failure = listUpcomingTrips({
      config: CONFIG,
      fetchImpl: fetchMock,
    });

    await expect(failure).rejects.toBeInstanceOf(AdventureLogUnavailableError);
    await expect(failure).rejects.toMatchObject({
      reason: "http",
      status: 503,
    });
  });

  it("loads a full trip detail with notes, checklists, lodging and transport", async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.endsWith("/api/collections/trip-1")) {
        return jsonResponse({
          id: "trip-1",
          name: "Big Sur",
          description: "Coast weekend",
          start_date: "2027-03-01",
          end_date: "2027-03-03",
          day_count: 1,
          status: "upcoming",
          locations: [{ id: "loc-1", name: "Bixby Bridge" }],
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
                { id: "ci-1", name: "Tent", is_checked: true },
                { id: "ci-2", name: "Stove", is_checked: false },
              ],
            },
          ],
          lodging: [
            {
              id: "lodging-1",
              name: "Campground",
              description: "Site 12",
              location: "Big Sur",
              check_in: "2027-03-01T15:00:00Z",
              check_out: "2027-03-03T11:00:00Z",
              price: "120.00",
              reservation_number: "ABC123",
            },
          ],
          transportations: [
            {
              id: "transport-1",
              type: "car",
              name: "Road trip",
              description: "Highway 1",
              from_location: "Home",
              to_location: "Big Sur",
              date: "2027-03-01T08:00:00Z",
              end_date: "2027-03-01T12:00:00Z",
              flight_number: null,
              price: "50.00",
            },
          ],
        });
      }
      if (url.endsWith("/api/collections/trip-1/days")) {
        return jsonResponse([
          {
            id: "day-1",
            index: 1,
            date: "2027-03-01",
            name: "Arrival",
            description: "Drive down",
          },
        ]);
      }
      if (url.endsWith("/api/collections/trip-1/itinerary-items")) {
        return jsonResponse([
          {
            id: "item-1",
            content_type: "location",
            object_id: "loc-1",
            object_name: "location",
            day_index: 1,
            order: 0,
            start_time: "09:00",
            end_time: null,
          },
          {
            id: "item-2",
            content_type: "note",
            object_id: "note-1",
            object_name: "note",
            day_index: 1,
            order: 1,
            start_time: null,
            end_time: null,
          },
        ]);
      }
      throw new Error(`unexpected url ${url}`);
    });

    const trip = await getTripDetail("trip-1", {
      config: CONFIG,
      fetchImpl: fetchMock,
    });

    expect(trip.name).toBe("Big Sur");
    expect(trip.days[0]?.items).toEqual([
      {
        id: "item-1",
        contentType: "location",
        objectId: "loc-1",
        objectName: "Bixby Bridge",
        dayIndex: 1,
        order: 0,
        startTime: "09:00",
        endTime: null,
      },
      {
        id: "item-2",
        contentType: "note",
        objectId: "note-1",
        objectName: "Book dinner",
        dayIndex: 1,
        order: 1,
        startTime: null,
        endTime: null,
      },
    ]);
    expect(trip.notes).toEqual([
      {
        id: "note-1",
        name: "Book dinner",
        content: "Nepenthe at sunset",
        date: "2027-03-01",
      },
    ]);
    expect(trip.checklists).toEqual([
      {
        id: "list-1",
        name: "Packing",
        items: [
          { id: "ci-1", name: "Tent", isChecked: true },
          { id: "ci-2", name: "Stove", isChecked: false },
        ],
      },
    ]);
    expect(trip.lodging).toEqual([
      {
        id: "lodging-1",
        name: "Campground",
        description: "Site 12",
        location: "Big Sur",
        checkIn: "2027-03-01T15:00:00Z",
        checkOut: "2027-03-03T11:00:00Z",
      },
    ]);
    expect(trip.transport).toEqual([
      {
        id: "transport-1",
        type: "car",
        name: "Road trip",
        description: "Highway 1",
        fromLocation: "Home",
        toLocation: "Big Sur",
        date: "2027-03-01T08:00:00Z",
        endDate: "2027-03-01T12:00:00Z",
        flightNumber: null,
      },
    ]);
    expect(JSON.stringify(trip)).not.toContain("ABC123");
    expect(JSON.stringify(trip)).not.toContain("120.00");
  });

  it("rejects a malformed payload", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ count: 1, results: [{ id: 42 }] }));

    await expect(
      listUpcomingTrips({ config: CONFIG, fetchImpl: fetchMock }),
    ).rejects.toMatchObject({
      name: "AdventureLogUnavailableError",
      reason: "invalid_response",
    });
  });
});

describe("AdventureLog planner writes", () => {
  it("searches places and maps the provider result", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        count: 1,
        results: [
          {
            name: "Golden Gate Bridge",
            display_name: "Golden Gate Bridge, San Francisco",
            lat: 37.8199,
            lon: -122.4783,
            place_id: "place-1",
            type: "attraction",
            category: "sightseeing",
            provider: "osm",
          },
        ],
      }),
    );

    const results = await searchPlaces("golden gate", {
      config: CONFIG,
      fetchImpl: fetchMock,
    });

    expect(results).toEqual([
      {
        name: "Golden Gate Bridge",
        displayName: "Golden Gate Bridge, San Francisco",
        latitude: 37.8199,
        longitude: -122.4783,
        placeId: "place-1",
        type: "attraction",
        category: "sightseeing",
        provider: "osm",
      },
    ]);
    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toBe(
      "https://travel.example.test/api/places/search/?q=golden+gate",
    );
  });

  it("rejects a malformed place search payload", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ count: 1, results: [{ name: 7 }] }));

    await expect(
      searchPlaces("x", { config: CONFIG, fetchImpl: fetchMock }),
    ).rejects.toMatchObject({
      name: "AdventureLogUnavailableError",
      reason: "invalid_response",
    });
  });

  it("creates a trip collection", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          id: "trip-9",
          name: "Pacific coast",
          description: null,
          start_date: "2027-05-01",
          end_date: "2027-05-04",
          day_count: null,
        },
        201,
      ),
    );

    const trip = await createTrip(
      { name: "Pacific coast", startDate: "2027-05-01" },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(trip).toEqual({
      id: "trip-9",
      name: "Pacific coast",
      description: null,
      startDate: "2027-05-01",
      endDate: "2027-05-04",
      dayCount: null,
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://travel.example.test/api/collections");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      name: "Pacific coast",
      type: "trip",
      start_date: "2027-05-01",
    });
  });

  it("maps a trip create failure to an http error", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}, 400));

    await expect(
      createTrip({ name: "x" }, { config: CONFIG, fetchImpl: fetchMock }),
    ).rejects.toMatchObject({
      name: "AdventureLogUnavailableError",
      reason: "http",
      status: 400,
    });
  });

  it("maps a trip create timeout", async () => {
    const timeout = new Error("aborted");
    timeout.name = "TimeoutError";
    const fetchMock = vi.fn().mockRejectedValue(timeout);

    await expect(
      createTrip({ name: "x" }, { config: CONFIG, fetchImpl: fetchMock }),
    ).rejects.toMatchObject({ reason: "timeout" });
  });

  it("adds an itinerary item to a day", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          id: "item-9",
          content_type: "location",
          object_id: "loc-9",
          object_name: "Museum",
          day_index: 2,
          order: 0,
          start_time: null,
          end_time: null,
        },
        201,
      ),
    );

    const item = await addItineraryItem(
      {
        collectionId: "trip-1",
        contentType: "location",
        objectId: "loc-9",
        dayIndex: 2,
      },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(item).toEqual({
      id: "item-9",
      contentType: "location",
      objectId: "loc-9",
      objectName: "Museum",
      dayIndex: 2,
      order: 0,
      startTime: null,
      endTime: null,
    });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://travel.example.test/api/collections/trip-1/itinerary-items",
    );
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({
      content_type: "location",
      object_id: "loc-9",
      day_index: 2,
    });
  });

  it("rejects a malformed itinerary item payload", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse({ id: "item-9" }, 201));

    await expect(
      addItineraryItem(
        { collectionId: "trip-1", contentType: "location", objectId: "loc-9" },
        { config: CONFIG, fetchImpl: fetchMock },
      ),
    ).rejects.toMatchObject({ reason: "invalid_response" });
  });

  it("moves an itinerary item to a new day and order", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        id: "item-9",
        content_type: "location",
        object_id: "loc-9",
        object_name: "Museum",
        day_index: 1,
        order: 3,
        start_time: "10:00",
        end_time: null,
      }),
    );

    const item = await moveItineraryItem(
      { collectionId: "trip-1", itemId: "item-9", dayIndex: 1, order: 3 },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(item.dayIndex).toBe(1);
    expect(item.order).toBe(3);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://travel.example.test/api/collections/trip-1/itinerary-items/item-9",
    );
    expect(init.method).toBe("PATCH");
    expect(JSON.parse(init.body as string)).toEqual({
      day_index: 1,
      order: 3,
    });
  });

  it("deletes an itinerary item", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));

    await deleteItineraryItem(
      { collectionId: "trip-1", itemId: "item-9" },
      {
        config: { ...CONFIG, origin: "https://travel.example.test" },
        fetchImpl: fetchMock,
      },
    );

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://travel.example.test/api/collections/trip-1/itinerary-items/item-9",
    );
    expect(init.method).toBe("DELETE");
    expect((init.headers as Record<string, string>).Origin).toBe(
      "https://travel.example.test",
    );
  });

  it("maps a delete failure to an http error", async () => {
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse({}, 404));

    await expect(
      deleteItineraryItem(
        { collectionId: "trip-1", itemId: "missing" },
        { config: CONFIG, fetchImpl: fetchMock },
      ),
    ).rejects.toMatchObject({ reason: "http", status: 404 });
  });
});

describe("AdventureLog planner records", () => {
  const COLLECTION = {
    id: "trip-1",
    name: "Big Sur",
    description: "Coast weekend",
    start_date: "2027-03-01",
    end_date: "2027-03-03",
    day_count: 2,
  };

  it("patches a trip with If-Match and returns the new ETag", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(jsonResponse(COLLECTION, 200, { etag: '"v2"' }));

    const result = await updateTrip(
      { collectionId: "trip-1", name: "Big Sur", etag: '"v1"' },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(result).toMatchObject({ ok: true, etag: '"v2"' });
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://travel.example.test/api/collections/trip-1");
    expect(init.method).toBe("PATCH");
    expect((init.headers as Record<string, string>)["If-Match"]).toBe('"v1"');
  });

  it("re-reads and retries a trip patch once after a 412", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 412))
      .mockResolvedValueOnce(jsonResponse(COLLECTION, 200, { etag: '"v2"' }))
      .mockResolvedValueOnce(
        jsonResponse({ ...COLLECTION, name: "Renamed" }, 200, {
          etag: '"v3"',
        }),
      );

    const result = await updateTrip(
      { collectionId: "trip-1", name: "Renamed", etag: '"v1"' },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(result).toMatchObject({
      ok: true,
      trip: { name: "Renamed" },
      etag: '"v3"',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [, retry] = fetchMock.mock.calls[2] as [string, RequestInit];
    expect((retry.headers as Record<string, string>)["If-Match"]).toBe('"v2"');
  });

  it("reports a conflict when the retry also gets a 412", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({}, 412))
      .mockResolvedValueOnce(jsonResponse(COLLECTION, 200, { etag: '"v2"' }))
      .mockResolvedValueOnce(jsonResponse({}, 412))
      .mockResolvedValueOnce(
        jsonResponse({ ...COLLECTION, name: "Theirs" }, 200, {
          etag: '"v3"',
        }),
      );

    const result = await updateTrip(
      { collectionId: "trip-1", name: "Mine", etag: '"v1"' },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(result.ok).toBe(false);
    if (result.ok) throw new Error("expected a conflict");
    expect(result.conflict.name).toBe("Theirs");
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  it("creates a day and returns it from the plan state", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          day: "day-2",
          itinerary_days: [
            { id: "day-1", index: 1 },
            { id: "day-2", index: 2, date: "2027-03-02", name: "Hike" },
          ],
          itinerary: [],
          collection: {},
          lodging: [],
          transportations: [],
          day_activities: [],
          day_trails: [],
          day_images: [],
        },
        201,
      ),
    );

    const day = await createDay(
      { collectionId: "trip-1", position: 2, name: "Hike" },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(day).toEqual({
      id: "day-2",
      index: 2,
      date: "2027-03-02",
      name: "Hike",
      description: null,
    });
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      position: 2,
      name: "Hike",
    });
  });

  it("updates a day", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        id: "day-1",
        index: 1,
        date: null,
        name: "Arrival",
        description: null,
      }),
    );

    const day = await updateDay(
      { collectionId: "trip-1", dayId: "day-1", name: "Arrival" },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(day.name).toBe("Arrival");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://travel.example.test/api/collections/trip-1/days/day-1",
    );
    expect(init.method).toBe("PATCH");
  });

  it("reorders itinerary items in one call", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        items: [
          {
            id: "item-1",
            content_type: "location",
            object_id: "loc-1",
            object_name: "Museum",
            day_index: 1,
            order: 0,
          },
        ],
        updated_objects: [],
      }),
    );

    const items = await reorderItineraryItems(
      {
        collectionId: "trip-1",
        items: [
          { id: "item-1", order: 0, dayIndex: 1 },
          { id: "item-2", order: 1 },
        ],
      },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(items).toHaveLength(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(
      "https://travel.example.test/api/collections/trip-1/itinerary/reorder",
    );
    expect(JSON.parse(init.body as string)).toEqual({
      items: [
        { id: "item-1", order: 0, day_index: 1 },
        { id: "item-2", order: 1 },
      ],
    });
  });

  it("creates and updates a note", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          { id: "note-1", name: "Dinner", content: "Book it", date: null },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          id: "note-1",
          name: "Dinner",
          content: "Booked",
          date: null,
        }),
      );

    const created = await createNote(
      { collectionId: "trip-1", name: "Dinner", content: "Book it" },
      { config: CONFIG, fetchImpl: fetchMock },
    );
    const updated = await updateNote(
      { noteId: "note-1", content: "Booked" },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(created).toEqual({
      id: "note-1",
      name: "Dinner",
      content: "Book it",
      date: null,
    });
    expect(updated.content).toBe("Booked");
    const [createUrl, createInit] = fetchMock.mock.calls[0] as [
      string,
      RequestInit,
    ];
    expect(createUrl).toBe("https://travel.example.test/api/notes");
    expect(JSON.parse(createInit.body as string)).toMatchObject({
      name: "Dinner",
      collection: "trip-1",
    });
  });

  it("creates and updates a checklist with item ids preserved", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            id: "list-1",
            name: "Packing",
            items: [{ id: "ci-1", name: "Tent", is_checked: false }],
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          id: "list-1",
          name: "Packing",
          items: [{ id: "ci-1", name: "Tent", is_checked: true }],
        }),
      );

    const created = await createChecklist(
      {
        collectionId: "trip-1",
        name: "Packing",
        items: [{ name: "Tent", isChecked: false }],
      },
      { config: CONFIG, fetchImpl: fetchMock },
    );
    const updated = await updateChecklist(
      {
        checklistId: "list-1",
        items: [{ id: "ci-1", name: "Tent", isChecked: true }],
      },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(created.items[0]).toEqual({
      id: "ci-1",
      name: "Tent",
      isChecked: false,
    });
    expect(updated.items[0]?.isChecked).toBe(true);
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({
      items: [{ id: "ci-1", name: "Tent", is_checked: true }],
    });
  });

  it("creates lodging without leaking price or reservation number", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(
        {
          id: "lodging-1",
          name: "Campground",
          description: "Site 12",
          location: "Big Sur",
          check_in: "2027-03-01T15:00:00Z",
          check_out: "2027-03-03T11:00:00Z",
          price: "120.00",
          reservation_number: "ABC123",
        },
        201,
      ),
    );

    const lodging = await createLodging(
      {
        collectionId: "trip-1",
        name: "Campground",
        checkIn: "2027-03-01T15:00:00Z",
      },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(lodging).toEqual({
      id: "lodging-1",
      name: "Campground",
      description: "Site 12",
      location: "Big Sur",
      checkIn: "2027-03-01T15:00:00Z",
      checkOut: "2027-03-03T11:00:00Z",
    });
    expect(JSON.stringify(lodging)).not.toContain("ABC123");
    expect(JSON.stringify(lodging)).not.toContain("120.00");
  });

  it("updates lodging", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse({
        id: "lodging-1",
        name: "Motel",
        description: null,
        location: null,
        check_in: null,
        check_out: null,
      }),
    );

    const lodging = await updateLodging(
      { lodgingId: "lodging-1", name: "Motel" },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(lodging.name).toBe("Motel");
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://travel.example.test/api/lodgings/lodging-1");
    expect(init.method).toBe("PATCH");
  });

  it("creates and updates transport without the price field", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        jsonResponse(
          {
            id: "transport-1",
            type: "flight",
            name: "SFO → NRT",
            description: null,
            from_location: "SFO",
            to_location: "NRT",
            date: null,
            end_date: null,
            flight_number: "JL1",
            price: "900.00",
          },
          201,
        ),
      )
      .mockResolvedValueOnce(
        jsonResponse({
          id: "transport-1",
          type: "flight",
          name: "SFO → NRT",
          description: null,
          from_location: "SFO",
          to_location: "NRT",
          date: null,
          end_date: null,
          flight_number: "JL2",
          price: "900.00",
        }),
      );

    const created = await createTransportation(
      {
        collectionId: "trip-1",
        name: "SFO → NRT",
        type: "flight",
        flightNumber: "JL1",
      },
      { config: CONFIG, fetchImpl: fetchMock },
    );
    const updated = await updateTransportation(
      { transportationId: "transport-1", flightNumber: "JL2" },
      { config: CONFIG, fetchImpl: fetchMock },
    );

    expect(created.flightNumber).toBe("JL1");
    expect(updated.flightNumber).toBe("JL2");
    expect(JSON.stringify(created)).not.toContain("900.00");
    const [, init] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toEqual({ flight_number: "JL2" });
  });
});
