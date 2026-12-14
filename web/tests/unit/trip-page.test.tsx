import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("@/components/layout/site-header", () => ({
  SiteHeader: () => null,
}));

vi.mock("@/lib/auth/session", () => ({
  getAdminServerSession: vi.fn(),
}));

vi.mock("@/lib/adventurelog/client", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/adventurelog/client")>();
  return {
    ...actual,
    getTripDetail: vi.fn(),
    listTrips: vi.fn(),
  };
});

vi.mock("@/server/dal/travel", () => ({
  getPublishedTripBySlug: vi.fn(),
}));

import TripPage from "@/app/(blog)/trips/[slug]/page";
import {
  getTripDetail,
  listTrips,
  type TripDetail,
} from "@/lib/adventurelog/client";
import { getAdminServerSession } from "@/lib/auth/session";
import { buildTripSlug } from "@/lib/travel/slug";
import { getPublishedTripBySlug } from "@/server/dal/travel";

const COLLECTION_ID = "9b49fa3e-68c9-4b99-83d5-45f71549d694";
const SLUG = buildTripSlug("Big Sur", COLLECTION_ID);

const DETAIL: TripDetail = {
  id: COLLECTION_ID,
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
          dayIndex: 1,
          order: 0,
          startTime: null,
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
      checkIn: "2027-03-01T15:00:00Z",
      checkOut: "2027-03-03T11:00:00Z",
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
      date: "2027-03-01T08:00:00Z",
      endDate: "2027-03-01T12:00:00Z",
      flightNumber: null,
    },
  ],
  locations: [],
};

function params() {
  return { params: Promise.resolve({ slug: SLUG }) };
}

describe("Trip page", () => {
  beforeEach(() => {
    vi.mocked(getAdminServerSession).mockResolvedValue(null);
    vi.mocked(getPublishedTripBySlug).mockResolvedValue(null);
    vi.mocked(getTripDetail).mockResolvedValue(DETAIL);
    vi.mocked(listTrips).mockResolvedValue([
      {
        id: COLLECTION_ID,
        name: "Big Sur",
        description: null,
        startDate: "2027-03-01",
        endDate: "2027-03-03",
        dayCount: 1,
        daysUntilStart: 10,
        status: "upcoming",
        locationCount: 1,
      },
    ]);
  });

  it("renders a published trip's days and stops", async () => {
    vi.mocked(getPublishedTripBySlug).mockResolvedValue({
      id: "pub-1",
      collectionId: COLLECTION_ID,
      slug: SLUG,
      publishedAt: new Date(),
      showCosts: false,
      showReservations: false,
      showNotes: true,
      publishedByUserId: "user-1",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const html = renderToStaticMarkup(await TripPage(params()));

    expect(html).toContain("Big Sur");
    expect(html).toContain("Day 1");
    expect(html).toContain("Bixby Bridge");
    expect(html).toContain("Book dinner");
    expect(html).toContain("Nepenthe at sunset");
    expect(html).toContain("Packing");
    expect(html).toContain("Tent");
    expect(html).toContain("Campground");
    expect(html).toContain("Road trip");
    expect(html).toContain("Home");
    expect(html).toContain("Refresh");
    expect(html).not.toContain("Admin preview");
  });

  it("hides notes from the public view when the publish flag says so", async () => {
    vi.mocked(getPublishedTripBySlug).mockResolvedValue({
      id: "pub-1",
      collectionId: COLLECTION_ID,
      slug: SLUG,
      publishedAt: new Date(),
      showCosts: false,
      showReservations: false,
      showNotes: false,
      publishedByUserId: "user-1",
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const html = renderToStaticMarkup(await TripPage(params()));

    expect(html).toContain("Bixby Bridge");
    expect(html).not.toContain("Book dinner");
    expect(html).not.toContain("Nepenthe at sunset");
    expect(html).toContain("Packing");
  });

  it("404s an unpublished trip for anonymous visitors", async () => {
    await expect(TripPage(params())).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("lets an admin preview an unpublished trip", async () => {
    vi.mocked(getAdminServerSession).mockResolvedValue({
      user: { role: "admin" },
    } as never);

    const html = renderToStaticMarkup(await TripPage(params()));

    expect(html).toContain("Admin preview");
    expect(html).toContain("Big Sur");
  });
});
