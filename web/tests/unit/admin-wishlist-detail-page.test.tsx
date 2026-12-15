import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const notFoundError = new Error("NEXT_NOT_FOUND");
const redirectError = new Error("NEXT_REDIRECT");

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw notFoundError;
  }),
  redirect: vi.fn(() => {
    throw redirectError;
  }),
}));

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { children: unknown }) => (
    <a href={typeof href === "string" ? href : "#"} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("@/lib/auth/session", () => ({
  requireAdminSession: vi.fn(),
}));

vi.mock("@/server/dal/admin-wishlist-places", () => ({
  getAdminWishlistPlaceById: vi.fn(),
  listAdminWishlistPlaces: vi.fn(),
}));

vi.mock("@/server/dal/travel", () => ({
  listTravelPostOptions: vi.fn(async () => []),
}));

vi.mock("@/app/admin/wishlist/actions", () => ({
  createWishlistPlaceAction: vi.fn(),
  updateWishlistPlaceAction: vi.fn(),
  deleteWishlistPlaceAction: vi.fn(),
  checkOffWishlistPlaceAction: vi.fn(),
  importIOverlanderPlaceAction: vi.fn(),
}));

vi.mock("@/components/admin/wishlist-location-autocomplete", () => ({
  WishlistLocationAutocomplete: () => null,
}));

import AdminWishlistDetailPage from "@/app/admin/wishlist/[placeId]/page";
import { requireAdminSession } from "@/lib/auth/session";
import {
  getAdminWishlistPlaceById,
  listAdminWishlistPlaces,
} from "@/server/dal/admin-wishlist-places";
import { notFound, redirect } from "next/navigation";

const PLACE_ID = "550e8400-e29b-41d4-a716-446655440000";

const PLACE = {
  id: PLACE_ID,
  name: "Glacier National Park",
  locationName: "West Glacier, Montana",
  description: "Alpine peaks and glacier-fed lakes.",
  locationLat: 48.7596,
  locationLng: -113.787,
  locationZoom: 8,
  sortOrder: 3,
  externalUrl: "https://example.com/glacier",
  visited: true,
  isPublic: true,
  isPinned: true,
  visitedYear: 2026,
  imageUrl: "https://images.example.com/glacier.jpg",
  detailSlug: "glacier-national-park",
  linkedPostId: null,
  itemType: "single",
  detailLevel: "full_page",
  parentId: null,
  createdAt: new Date("2026-04-01T00:00:00.000Z"),
  updatedAt: new Date("2026-04-01T00:00:00.000Z"),
};

describe("AdminWishlistDetailPage", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("redirects unauthenticated visitors before loading data", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(null);

    await expect(
      AdminWishlistDetailPage({
        params: Promise.resolve({ placeId: PLACE_ID }),
      }),
    ).rejects.toThrow(redirectError);

    expect(redirect).toHaveBeenCalledWith("/admin");
    expect(getAdminWishlistPlaceById).not.toHaveBeenCalled();
  });

  it("notFounds on an invalid place id before loading data", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);

    await expect(
      AdminWishlistDetailPage({
        params: Promise.resolve({ placeId: "not-a-uuid" }),
      }),
    ).rejects.toThrow(notFoundError);

    expect(getAdminWishlistPlaceById).not.toHaveBeenCalled();
    expect(notFound).toHaveBeenCalled();
  });

  it("notFounds when the place does not exist", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);
    vi.mocked(getAdminWishlistPlaceById).mockResolvedValue(null);
    vi.mocked(listAdminWishlistPlaces).mockResolvedValue([]);

    await expect(
      AdminWishlistDetailPage({
        params: Promise.resolve({ placeId: PLACE_ID }),
      }),
    ).rejects.toThrow(notFoundError);

    expect(notFound).toHaveBeenCalled();
  });

  it("renders one shared edit form plus delete and post-link controls", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);
    vi.mocked(getAdminWishlistPlaceById).mockResolvedValue(PLACE as never);
    vi.mocked(listAdminWishlistPlaces).mockResolvedValue([PLACE] as never);

    const markup = renderToStaticMarkup(
      await AdminWishlistDetailPage({
        params: Promise.resolve({ placeId: PLACE_ID }),
      }),
    );

    expect(markup).toContain("Glacier National Park");
    expect(markup.match(/admin-wishlist-update-form/g)).toHaveLength(1);
    expect(markup).toContain('name="id"');
    expect(markup).toContain(`value="${PLACE_ID}"`);
    expect(markup).toContain("admin-wishlist-delete-form");
    expect(markup).toContain("admin-wishlist-checkoff-form");
    expect(markup).toContain('name="visitedYear"');
    expect(markup).toContain('name="imageUrl"');
    expect(markup).toContain('name="detailSlug"');
    expect(markup).toContain('href="/admin/wishlist"');
  });
});
