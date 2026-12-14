import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { redirectMock } = vi.hoisted(() => ({
  redirectMock: vi.fn((_href: string) => {
    throw new Error("NEXT_REDIRECT");
  }),
}));

vi.mock("next/navigation", () => ({
  redirect: redirectMock,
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
    getTravelOverview: vi.fn(),
  };
});

vi.mock("@/server/dal/travel", () => ({
  listPublishedTrips: vi.fn(async () => []),
  listTravelPostOptions: vi.fn(async () => []),
}));

import AdminTravelPage from "@/app/admin/travel/page";
import {
  AdventureLogUnavailableError,
  getTravelOverview,
  type TravelOverview,
} from "@/lib/adventurelog/client";
import { requireAdminSession } from "@/lib/auth/session";

const TRIP = {
  id: "trip-1",
  name: "Big Sur",
  description: "Coast weekend",
  startDate: "2027-03-01",
  endDate: "2027-03-03",
  dayCount: 3,
  daysUntilStart: 12,
  status: "upcoming",
  locationCount: 4,
};

function overview(overrides: Partial<TravelOverview> = {}): TravelOverview {
  return {
    upcomingTrips: [TRIP],
    nextTrip: { ...TRIP, checklist: { checked: 1, total: 2 } },
    configured: true,
    ...overrides,
  };
}

describe("Admin travel page", () => {
  beforeEach(() => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { role: "admin" },
    } as never);
    vi.mocked(getTravelOverview).mockResolvedValue(overview());
  });

  it("renders the next trip, countdown, and checklist progress", async () => {
    const html = renderToStaticMarkup(await AdminTravelPage());

    expect(html).toContain("Big Sur");
    expect(html).toContain("12 days until start");
    expect(html).toContain("1/2 (50%)");
    expect(html).toContain("2027-03-01 → 2027-03-03");
  });

  it("degrades to a status message when AdventureLog is down", async () => {
    vi.mocked(getTravelOverview).mockRejectedValue(
      new AdventureLogUnavailableError("http", "down", 503),
    );

    const html = renderToStaticMarkup(await AdminTravelPage());

    expect(html).toContain("temporarily unavailable");
    expect(html).not.toContain("Big Sur");
  });

  it("explains when the integration is not configured", async () => {
    vi.mocked(getTravelOverview).mockResolvedValue(
      overview({
        upcomingTrips: [],
        nextTrip: null,
        configured: false,
      }),
    );

    const html = renderToStaticMarkup(await AdminTravelPage());

    expect(html).toContain("ADVENTURELOG_BASE_URL");
    expect(html).toContain("still works on its own");
  });

  it("redirects a signed-in non-admin to the dashboard", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { role: "reader" },
    } as never);

    await expect(AdminTravelPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirectMock).toHaveBeenCalledWith("/admin");
  });
});
