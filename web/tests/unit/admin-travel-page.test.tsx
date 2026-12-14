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
    listTrips: vi.fn(),
    getChecklistProgress: vi.fn(),
  };
});

vi.mock("@/server/dal/travel", () => ({
  listPublishedTrips: vi.fn(async () => []),
  listTravelPostOptions: vi.fn(async () => []),
  listTravelLinksWithPosts: vi.fn(async () => []),
}));

import AdminTravelPage from "@/app/admin/travel/page";
import {
  AdventureLogUnavailableError,
  getChecklistProgress,
  listTrips,
} from "@/lib/adventurelog/client";
import { requireAdminSession } from "@/lib/auth/session";
import {
  listPublishedTrips,
  listTravelLinksWithPosts,
  listTravelPostOptions,
} from "@/server/dal/travel";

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

const PAST_TRIP = {
  ...TRIP,
  id: "trip-0",
  name: "Older trip",
  startDate: "2026-01-01",
  endDate: "2026-01-03",
  daysUntilStart: -300,
  status: "past",
};

const PUBLISHED = {
  id: "pub-1",
  collectionId: "trip-0",
  slug: "older-trip-abc12345",
  publishedAt: new Date("2026-01-10T00:00:00Z"),
  showCosts: false,
  showReservations: false,
  showNotes: true,
  publishedByUserId: "admin-1",
  createdAt: new Date("2026-01-10T00:00:00Z"),
  updatedAt: new Date("2026-01-10T00:00:00Z"),
};

function renderPage(searchParams: { error?: string } = {}) {
  return AdminTravelPage({ searchParams: Promise.resolve(searchParams) });
}

describe("Admin travel page", () => {
  beforeEach(() => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { role: "admin" },
    } as never);
    vi.mocked(listTrips).mockResolvedValue([TRIP, PAST_TRIP]);
    vi.mocked(getChecklistProgress).mockResolvedValue({ checked: 1, total: 2 });
    vi.mocked(listPublishedTrips).mockResolvedValue([]);
    vi.mocked(listTravelPostOptions).mockResolvedValue([]);
    vi.mocked(listTravelLinksWithPosts).mockResolvedValue([]);
  });

  it("renders one table row per trip with dates and checklist progress", async () => {
    const html = renderToStaticMarkup(await renderPage());

    expect(html).toContain("Big Sur");
    expect(html).toContain("Older trip");
    expect(html).toContain("2027-03-01 → 2027-03-03");
    expect(html).toContain("1/2 (50%)");
    expect(listTrips).toHaveBeenCalledWith({ limit: 100 });
    expect(getChecklistProgress).toHaveBeenCalledTimes(2);
  });

  it("publishes and unpublishes from the same table, past trips included", async () => {
    vi.mocked(listPublishedTrips).mockResolvedValue([PUBLISHED]);

    const html = renderToStaticMarkup(await renderPage());

    expect(html).toContain("/trips/older-trip-abc12345");
    expect(html).toContain("Unpublish");
    expect(html).toContain("Publish trip");
    expect(html).toContain('value="trip-1"');
    expect(html).toContain('value="trip-0"');
  });

  it("shows the linked post with an unlink control", async () => {
    vi.mocked(listTravelLinksWithPosts).mockResolvedValue([
      {
        id: "link-1",
        postId: "post-1",
        targetType: "trip",
        targetId: "trip-1",
        label: null,
        createdAt: new Date("2026-01-10T00:00:00Z"),
        postTitle: "Big Sur weekend",
        postSlug: "big-sur-weekend",
      },
    ]);

    const html = renderToStaticMarkup(await renderPage());

    expect(html).toContain("Big Sur weekend");
    expect(html).toContain("Unlink");
    expect(html).toContain('value="post-1"');
  });

  it("keeps publishing controls when AdventureLog is down", async () => {
    vi.mocked(listTrips).mockRejectedValue(
      new AdventureLogUnavailableError("http", "down", 503),
    );
    vi.mocked(listPublishedTrips).mockResolvedValue([PUBLISHED]);

    const html = renderToStaticMarkup(await renderPage());

    expect(html).toContain("temporarily unavailable");
    expect(html).toContain("/trips/older-trip-abc12345");
    expect(html).toContain("Unpublish");
  });

  it("renders a dash when checklist progress fails", async () => {
    vi.mocked(getChecklistProgress).mockRejectedValue(new Error("boom"));

    const html = renderToStaticMarkup(await renderPage());

    expect(html).toContain("Big Sur");
    expect(html).toContain("–");
  });

  it("surfaces the action error flag", async () => {
    const html = renderToStaticMarkup(
      await renderPage({ error: "invalid-trip" }),
    );

    expect(html).toContain("That trip change was not valid.");
  });

  it("redirects a signed-in non-admin to the dashboard", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { role: "reader" },
    } as never);

    await expect(renderPage()).rejects.toThrow("NEXT_REDIRECT");
    expect(redirectMock).toHaveBeenCalledWith("/admin");
  });

  it("links a trip to a post when post options exist", async () => {
    vi.mocked(listTravelPostOptions).mockResolvedValue([
      { id: "post-1", title: "Big Sur weekend", slug: "big-sur-weekend" },
    ]);

    const html = renderToStaticMarkup(await renderPage());

    expect(html).toContain("Link a trip to a post");
    expect(html).toContain("Big Sur weekend");
  });
});
