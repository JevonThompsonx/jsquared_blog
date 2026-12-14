import { describe, expect, it, vi } from "vitest";

import {
  AdventureLogUnavailableError,
  getChecklistProgress,
  getTravelOverview,
  listUpcomingTrips,
} from "@/lib/adventurelog/client";

const CONFIG = {
  baseUrl: "https://travel.example.test",
  apiKey: "al_test_key",
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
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
