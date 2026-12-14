import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { cookiesMock } = vi.hoisted(() => ({
  cookiesMock: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: cookiesMock,
}));

vi.mock("@/components/admin/admin-dashboard", () => ({
  AdminDashboard: () => <div data-testid="admin-dashboard">Dashboard</div>,
}));

vi.mock("@/components/layout/site-header", () => ({
  SiteHeader: () => null,
}));

vi.mock("@/lib/auth/session", () => ({
  getAdminAccessState: vi.fn(),
}));

vi.mock("@/server/forms/admin-post-list", () => ({
  parseAdminPostListSearchParams: vi.fn(() => ({
    query: "",
    page: 1,
    pageSize: 24,
    sort: "updated-desc",
  })),
}));

vi.mock("@/server/queries/admin-dashboard", () => ({
  getAdminDashboardData: vi.fn(async () => ({
    counts: { total: 0, published: 0, draft: 0, scheduled: 0 },
    posts: {
      posts: [],
      totalCount: 0,
      page: 1,
      pageSize: 24,
      totalPages: 1,
      filters: {
        query: "",
        page: 1,
        pageSize: 24,
        sort: "updated-desc",
      },
    },
  })),
  getAdminDashboardMetadata: vi.fn(async () => ({ categories: [] })),
}));

import AdminPage from "@/app/admin/page";
import { getAdminAccessState } from "@/lib/auth/session";
import { parseAdminPostListSearchParams } from "@/server/forms/admin-post-list";
import {
  getAdminDashboardData,
  getAdminDashboardMetadata,
} from "@/server/queries/admin-dashboard";

function makeCookieStore(initialValues: Record<string, string> = {}) {
  const values = new Map(Object.entries(initialValues));

  return {
    get(name: string) {
      const value = values.get(name);
      return value === undefined ? undefined : { value };
    },
  };
}

describe("AdminPage", () => {
  beforeEach(() => {
    vi.mocked(getAdminAccessState).mockResolvedValue({
      session: null,
      stale: false,
      viewer: null,
    });
  });

  afterEach(() => {
    vi.clearAllMocks();
    cookiesMock.mockReset();
  });

  it("renders the dashboard for admin sessions", async () => {
    vi.mocked(getAdminAccessState).mockResolvedValue({
      session: {
        user: {
          id: "admin-1",
          role: "admin",
        },
      } as never,
      stale: false,
      viewer: null,
    });
    cookiesMock.mockResolvedValue(makeCookieStore());

    const markup = renderToStaticMarkup(await AdminPage({}));

    expect(markup).toContain('data-testid="admin-dashboard"');
    expect(markup).not.toContain("Admin pages");
    expect(markup).not.toContain("Editorial control center");
    expect(markup).not.toContain("switch account");
    expect(getAdminDashboardData).toHaveBeenCalled();
    expect(getAdminDashboardMetadata).toHaveBeenCalled();
  });

  it("keeps admin quick links hidden when there is no admin session", async () => {
    vi.mocked(getAdminAccessState).mockResolvedValue({
      session: null,
      stale: false,
      viewer: null,
    });
    cookiesMock.mockResolvedValue(makeCookieStore());

    const markup = renderToStaticMarkup(await AdminPage({}));

    expect(markup).not.toContain("Admin pages");
    expect(markup).not.toContain('href="/admin/wishlist"');
    expect(getAdminDashboardData).not.toHaveBeenCalled();
    expect(getAdminDashboardMetadata).not.toHaveBeenCalled();
  });

  it("offers WorkOS sign-in to anonymous visitors", async () => {
    vi.mocked(getAdminAccessState).mockResolvedValue({
      session: null,
      stale: false,
      viewer: null,
    });
    cookiesMock.mockResolvedValue(makeCookieStore());

    const markup = renderToStaticMarkup(await AdminPage({}));

    expect(markup).toContain('href="/api/auth/login?returnTo=%2Fadmin"');
    expect(markup).toContain("Sign in with WorkOS");
    expect(markup).toContain("one-time code");
    expect(markup).toContain("10 minutes");
    expect(markup).not.toContain("Sign out and switch account");
    expect(markup).not.toContain("Admin pages");
  });

  it("offers sign-out and account-switch recovery to a signed-in non-admin", async () => {
    vi.mocked(getAdminAccessState).mockResolvedValue({
      session: null,
      stale: false,
      viewer: {
        id: "user_workos_reader",
        email: "reader@example.com",
        name: "Reader",
      },
    });
    cookiesMock.mockResolvedValue(makeCookieStore());

    const markup = renderToStaticMarkup(await AdminPage({}));

    expect(markup).toContain("Signed in as");
    expect(markup).toContain("Reader");
    expect(markup).toContain("This account does not have admin access.");
    expect(markup).toContain("Sign out and switch account");
    expect(markup).toContain('href="/api/auth/logout?returnTo=%2Fadmin"');
    expect(markup.match(/Sign out and switch account/g)).toHaveLength(1);
    expect(markup.match(/\/api\/auth\/logout/g)).toHaveLength(1);
    expect(markup).not.toContain(">Sign out</a>");
    expect(markup).not.toContain("Sign in with WorkOS");
    expect(markup).not.toContain("Admin pages");
    expect(getAdminDashboardData).not.toHaveBeenCalled();
    expect(getAdminDashboardMetadata).not.toHaveBeenCalled();
  });

  it("offers forced reauthentication for a live but stale admin session", async () => {
    vi.mocked(getAdminAccessState).mockResolvedValue({
      session: null,
      stale: true,
      viewer: null,
    });
    cookiesMock.mockResolvedValue(makeCookieStore());

    const markup = renderToStaticMarkup(await AdminPage({}));

    expect(markup).toContain("Re-authenticate");
    expect(markup).toContain(
      "/api/auth/login?returnTo=%2Fadmin&amp;maxAge=300",
    );
    expect(markup).not.toContain("Admin pages");
  });

  it("shows denied sign-in feedback from the query string", async () => {
    vi.mocked(getAdminAccessState).mockResolvedValue({
      session: null,
      stale: false,
      viewer: null,
    });
    cookiesMock.mockResolvedValue(makeCookieStore());

    const markup = renderToStaticMarkup(
      await AdminPage({
        searchParams: Promise.resolve({ error: "AccessDenied" }),
      }),
    );

    expect(markup).toContain("Sign-in was denied.");
  });

  it("shows retired-route and post workflow feedback from the query string", async () => {
    vi.mocked(getAdminAccessState).mockResolvedValue({
      session: {
        user: {
          id: "admin-1",
          role: "admin",
        },
      } as never,
      stale: false,
      viewer: null,
    });
    cookiesMock.mockResolvedValue(
      makeCookieStore({ "j2-admin-flash": "saved" }),
    );

    const markup = renderToStaticMarkup(
      await AdminPage({
        searchParams: Promise.resolve({
          saved: "1",
          cloned: "1",
          editRemoved: "1",
        }),
      }),
    );

    expect(markup).toContain("Post saved successfully.");
    expect(markup).not.toContain("Draft clone created successfully.");
    expect(markup).not.toContain(
      "The legacy post edit route has moved into the admin dashboard.",
    );
  });

  it("does not trust flash query params without the matching cookie", async () => {
    vi.mocked(getAdminAccessState).mockResolvedValue({
      session: {
        user: {
          id: "admin-1",
          role: "admin",
        },
      } as never,
      stale: false,
      viewer: null,
    });
    cookiesMock.mockResolvedValue(makeCookieStore());

    const markup = renderToStaticMarkup(
      await AdminPage({
        searchParams: Promise.resolve({
          saved: "1",
          cloned: "1",
          editRemoved: "1",
        }),
      }),
    );

    expect(markup).not.toContain("Post saved successfully.");
    expect(markup).not.toContain("Draft clone created successfully.");
    expect(markup).not.toContain(
      "The legacy post edit route has moved into the admin dashboard.",
    );
  });

  it("does not parse admin dashboard filters for public visitors", async () => {
    vi.mocked(getAdminAccessState).mockResolvedValue({
      session: null,
      stale: false,
      viewer: null,
    });
    cookiesMock.mockResolvedValue(makeCookieStore());

    await AdminPage({
      searchParams: Promise.resolve({ status: "not-a-real-status" }),
    });

    expect(parseAdminPostListSearchParams).not.toHaveBeenCalled();
    expect(getAdminDashboardData).not.toHaveBeenCalled();
    expect(getAdminDashboardMetadata).not.toHaveBeenCalled();
  });
});
