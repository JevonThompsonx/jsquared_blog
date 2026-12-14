import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { redirectMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((href: string) => {
    throw new Error(`NEXT_REDIRECT:${href}`);
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
}));

vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));

vi.mock("@/components/layout/site-header", () => ({
  SiteHeader: () => null,
}));

vi.mock("@/lib/auth/session", () => ({
  requireAdminSession: vi.fn(),
}));

vi.mock("@/lib/adventurelog/client", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/adventurelog/client")>();
  return {
    ...actual,
    getTripDetail: vi.fn(),
    getRecommendations: vi.fn(),
    searchPlaces: vi.fn(),
    createDay: vi.fn(),
    updateChecklist: vi.fn(),
  };
});

import {
  addStopAction,
  createDayAction,
  toggleChecklistItemAction,
} from "@/app/admin/travel/[collectionId]/actions";
import AdminTripPlannerPage from "@/app/admin/travel/[collectionId]/page";
import {
  AdventureLogUnavailableError,
  createDay,
  getRecommendations,
  getTripDetail,
  searchPlaces,
  updateChecklist,
  type TripDetail,
} from "@/lib/adventurelog/client";
import { requireAdminSession } from "@/lib/auth/session";

const TRIP: TripDetail = {
  id: "trip-1",
  name: "Big Sur",
  description: "Coast weekend",
  startDate: "2027-03-01",
  endDate: "2027-03-03",
  dayCount: 2,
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
          dayIndex: 1,
          order: 0,
          startTime: "09:00",
          endTime: null,
        },
        {
          id: "item-2",
          contentType: "location",
          objectId: "loc-2",
          objectName: "Nepenthe",
          dayIndex: 1,
          order: 1,
          startTime: null,
          endTime: null,
        },
      ],
    },
    {
      id: "day-2",
      index: 2,
      date: "2027-03-02",
      name: null,
      description: null,
      items: [],
    },
  ],
  notes: [],
  checklists: [],
  lodging: [],
  transport: [],
  locations: [],
};

function renderPage(
  searchParams: {
    q?: string;
    error?: string;
    day?: string;
    category?: string;
  } = {},
  collectionId = "trip-1",
) {
  return AdminTripPlannerPage({
    params: Promise.resolve({ collectionId }),
    searchParams: Promise.resolve(searchParams),
  });
}

describe("Admin trip planner page", () => {
  beforeEach(() => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { role: "admin" },
    } as never);
    vi.mocked(getTripDetail).mockResolvedValue(TRIP);
    vi.mocked(searchPlaces).mockResolvedValue([]);
    vi.mocked(getRecommendations).mockResolvedValue([]);
  });

  it("renders the day plan with move and remove controls", async () => {
    const html = renderToStaticMarkup(await renderPage());

    expect(html).toContain("Big Sur");
    expect(html).toContain("Day 1 · 2027-03-01 · Arrival");
    expect(html).toContain("Bixby Bridge");
    expect(html).toContain("Nepenthe");
    expect(html).toContain("Move Bixby Bridge down");
    expect(html).toContain("Remove Nepenthe");
    // The first item cannot move up.
    expect(html).not.toContain("Move Bixby Bridge up");
  });

  it("searches a place and offers an add-stop form for a day", async () => {
    vi.mocked(searchPlaces).mockResolvedValue([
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

    const html = renderToStaticMarkup(await renderPage({ q: "golden gate" }));

    expect(searchPlaces).toHaveBeenCalledWith("golden gate");
    expect(html).toContain("Golden Gate Bridge");
    expect(html).toContain("Add stop");
    expect(html).toContain('value="37.8199"');
    expect(html).toContain('value="-122.4783"');
    expect(html).toContain("Day 1 · 2027-03-01");
  });

  it("degrades to a status message when AdventureLog is down", async () => {
    vi.mocked(getTripDetail).mockRejectedValue(
      new AdventureLogUnavailableError("http", "down", 503),
    );

    const html = renderToStaticMarkup(await renderPage());

    expect(html).toContain("temporarily unavailable");
    expect(html).not.toContain("Bixby Bridge");
  });

  it("shows the action error banner", async () => {
    const html = renderToStaticMarkup(
      await renderPage({ error: "unavailable" }),
    );

    expect(html).toContain("AdventureLog did not answer");
  });

  it("redirects a signed-in non-admin to the dashboard", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { role: "reader" },
    } as never);

    await expect(renderPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirectMock).toHaveBeenCalledWith("/admin");
  });

  it("rejects an add-stop form with no coordinates", async () => {
    const formData = new FormData();
    formData.set("collectionId", "trip-1");
    formData.set("dayIndex", "1");
    formData.set("name", "Nowhere");
    formData.set("latitude", "");
    formData.set("longitude", "");

    await expect(addStopAction(formData)).rejects.toThrow(
      "NEXT_REDIRECT:/admin/travel/trip-1?error=invalid-stop",
    );
  });
});

describe("Admin trip planner panels and actions", () => {
  beforeEach(() => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { role: "admin" },
    } as never);
    vi.mocked(getTripDetail).mockResolvedValue(TRIP);
    vi.mocked(searchPlaces).mockResolvedValue([]);
    vi.mocked(getRecommendations).mockResolvedValue([]);
  });

  it("shows recommended stops near the selected day", async () => {
    vi.mocked(getTripDetail).mockResolvedValue({
      ...TRIP,
      locations: [
        {
          id: "loc-1",
          name: "Bixby Bridge",
          latitude: 36.27,
          longitude: -121.8,
        },
      ],
    });
    vi.mocked(getRecommendations).mockResolvedValue([
      {
        id: "rec-1",
        name: "Nepenthe",
        category: "food",
        description: null,
        latitude: 36.2,
        longitude: -121.7,
        address: "Highway 1",
        distanceKm: 2.4,
      },
    ]);

    const html = renderToStaticMarkup(
      await renderPage({ day: "1", category: "food" }),
    );

    expect(getRecommendations).toHaveBeenCalledWith({
      category: "food",
      latitude: 36.27,
      longitude: -121.8,
      limit: 8,
    });
    expect(html).toContain("Nepenthe");
    expect(html).toContain("Highway 1");
    expect(html).toContain("Add stop");
  });

  it("degrades recommendations when AdventureLog cannot serve them", async () => {
    vi.mocked(getTripDetail).mockResolvedValue({
      ...TRIP,
      locations: [
        {
          id: "loc-1",
          name: "Bixby Bridge",
          latitude: 36.27,
          longitude: -121.8,
        },
      ],
    });
    vi.mocked(getRecommendations).mockRejectedValue(
      new AdventureLogUnavailableError("http", "down", 503),
    );

    const html = renderToStaticMarkup(
      await renderPage({ day: "1", category: "food" }),
    );

    expect(html).toContain("Recommendations are unavailable right now");
  });

  it("renders the notes, checklists, lodging and transport panels", async () => {
    const html = renderToStaticMarkup(await renderPage());

    expect(html).toContain("Add note");
    expect(html).toContain("Add checklist");
    expect(html).toContain("Add lodging");
    expect(html).toContain("Add transport");
    expect(html).toContain("Times and removal");
  });

  it("adds a day through the server action", async () => {
    const formData = new FormData();
    formData.set("collectionId", "trip-1");
    formData.set("position", "3");

    await expect(createDayAction(formData)).rejects.toThrow(
      "NEXT_REDIRECT:/admin/travel/trip-1",
    );
    expect(createDay).toHaveBeenCalledWith({
      collectionId: "trip-1",
      name: null,
      position: 3,
    });
  });

  it("toggles one checklist item without losing ids", async () => {
    vi.mocked(getTripDetail).mockResolvedValue({
      ...TRIP,
      checklists: [
        {
          id: "list-1",
          name: "Packing",
          items: [
            { id: "ci-1", name: "Tent", isChecked: false },
            { id: "ci-2", name: "Stove", isChecked: true },
          ],
        },
      ],
    });
    vi.mocked(updateChecklist).mockResolvedValue({
      id: "list-1",
      name: "Packing",
      items: [],
    });

    const formData = new FormData();
    formData.set("collectionId", "trip-1");
    formData.set("checklistId", "list-1");
    formData.set("itemId", "ci-1");

    await expect(toggleChecklistItemAction(formData)).rejects.toThrow(
      "NEXT_REDIRECT:/admin/travel/trip-1",
    );
    expect(updateChecklist).toHaveBeenCalledWith({
      checklistId: "list-1",
      items: [
        { id: "ci-1", name: "Tent", isChecked: true },
        { id: "ci-2", name: "Stove", isChecked: true },
      ],
    });
  });
});
