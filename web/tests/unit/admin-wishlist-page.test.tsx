import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const redirectError = new Error("NEXT_REDIRECT");

vi.mock("next/navigation", () => ({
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

vi.mock("@/components/layout/site-header", () => ({
  SiteHeader: () => null,
}));

vi.mock("@/lib/auth/session", () => ({
  requireAdminSession: vi.fn(),
}));

vi.mock("@/server/dal/admin-wishlist-places", () => ({
  listAdminWishlistPlaces: vi.fn(),
}));

vi.mock("@/app/admin/wishlist/actions", () => ({
  createWishlistPlaceAction: vi.fn(),
  updateWishlistPlaceAction: vi.fn(),
  deleteWishlistPlaceAction: vi.fn(),
  checkOffWishlistPlaceAction: vi.fn(),
  importIOverlanderPlaceAction: vi.fn(),
}));

vi.mock("@/server/dal/travel", () => ({
  listTravelPostOptions: vi.fn(async () => []),
}));

vi.mock("@/components/admin/wishlist-location-autocomplete", () => ({
  WishlistLocationAutocomplete: () => null,
}));

import AdminWishlistPage from "@/app/admin/wishlist/page";
import { requireAdminSession } from "@/lib/auth/session";
import { listAdminWishlistPlaces } from "@/server/dal/admin-wishlist-places";
import { redirect } from "next/navigation";

describe("AdminWishlistPage", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("redirects unauthenticated visitors before loading wishlist data", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(null);

    await expect(AdminWishlistPage()).rejects.toThrow(redirectError);

    expect(redirect).toHaveBeenCalledWith("/admin");
    expect(listAdminWishlistPlaces).not.toHaveBeenCalled();
  });

  it("redirects non-admin visitors before loading wishlist data", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "reader-1", role: "reader" },
    } as never);

    await expect(AdminWishlistPage()).rejects.toThrow(redirectError);

    expect(redirect).toHaveBeenCalledWith("/admin");
    expect(listAdminWishlistPlaces).not.toHaveBeenCalled();
  });

  it("prefills the create form from the iOverlander import params", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);
    vi.mocked(listAdminWishlistPlaces).mockResolvedValue([]);

    const markup = renderToStaticMarkup(
      await AdminWishlistPage({
        searchParams: Promise.resolve({
          importName: "Alstrom Point",
          importUrl: "https://www.ioverlander.com/places/1",
        }),
      }),
    );

    expect(markup).toContain("admin-wishlist-import-form");
    expect(markup).toContain('value="Alstrom Point"');
    expect(markup).toContain('value="https://www.ioverlander.com/places/1"');
    expect(markup).toContain("Prefill form");
  });

  it("renders the wishlist management shell for admins", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);
    vi.mocked(listAdminWishlistPlaces).mockResolvedValue([
      {
        id: "place-1",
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
        visitedYear: 2026,
        imageUrl: "https://images.example.com/glacier.jpg",
        detailSlug: "glacier-national-park",
        linkedPostId: null,
        createdAt: new Date("2026-04-01T00:00:00.000Z"),
        updatedAt: new Date("2026-04-01T00:00:00.000Z"),
      },
    ] as never);

    const markup = renderToStaticMarkup(await AdminWishlistPage());

    expect(markup).toContain("Travel wishlist");
    expect(markup).toContain("Glacier National Park");
    expect(markup).toContain("Open link");
    expect(markup).toContain("admin-wishlist-create-form");
    expect(markup).toContain('href="/admin/wishlist/place-1"');
    expect(markup).not.toContain("admin-wishlist-update-form");
    expect(markup).not.toContain("admin-wishlist-delete-form");
    expect(markup).not.toContain("admin-wishlist-checkoff-form");
    expect(markup).toContain('name="visitedYear"');
    expect(markup).toContain('name="imageUrl"');
    expect(markup).toContain('name="detailSlug"');
  });

  it("renders the shared form once for creating a destination", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);
    vi.mocked(listAdminWishlistPlaces).mockResolvedValue([]);

    const markup = renderToStaticMarkup(await AdminWishlistPage());

    expect(markup.match(/admin-wishlist-create-form/g)).toHaveLength(1);
  });
});
