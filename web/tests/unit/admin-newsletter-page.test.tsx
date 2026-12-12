import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

const redirectError = new Error("NEXT_REDIRECT");

vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw redirectError;
  }),
}));

vi.mock("next/link", () => ({
  default: ({ children }: { children: unknown }) => children,
}));

vi.mock("@/components/layout/site-header", () => ({
  SiteHeader: () => null,
}));

vi.mock("@/lib/auth/session", () => ({
  requireAdminSession: vi.fn(),
}));

vi.mock("@/server/services/newsletter", () => ({
  getNewsletterOverview: vi.fn(),
}));

import AdminNewsletterPage from "@/app/admin/newsletter/page";
import { requireAdminSession } from "@/lib/auth/session";
import { getNewsletterOverview } from "@/server/services/newsletter";

describe("AdminNewsletterPage", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("redirects unauthenticated visitors before loading the overview", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue(null);

    await expect(AdminNewsletterPage()).rejects.toThrow(redirectError);
    expect(getNewsletterOverview).not.toHaveBeenCalled();
  });

  it("renders the segment name, contact count and local consent stats", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);
    vi.mocked(getNewsletterOverview).mockResolvedValue({
      configured: true,
      segmentId: "seg-1",
      segment: {
        id: "seg-1",
        name: "Newsletter",
        createdAt: "2026-10-06 22:59:55.977+00",
      },
      contactCount: 42,
      resendError: null,
      local: {
        confirmed: 7,
        pending: 2,
        unsubscribed: 1,
        lastConfirmedAt: new Date("2026-12-01T00:00:00Z"),
      },
    });

    const markup = renderToStaticMarkup(await AdminNewsletterPage());

    expect(markup).toContain("Newsletter");
    expect(markup).toContain("42");
    expect(markup).toContain("2026-12-01");
    expect(markup).toContain("7");
  });

  it("explains how to configure an unconfigured newsletter", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);
    vi.mocked(getNewsletterOverview).mockResolvedValue({
      configured: false,
      segmentId: null,
      segment: null,
      contactCount: null,
      resendError: null,
      local: {
        confirmed: 0,
        pending: 0,
        unsubscribed: 0,
        lastConfirmedAt: null,
      },
    });

    const markup = renderToStaticMarkup(await AdminNewsletterPage());

    expect(markup).toContain("RESEND_NEWSLETTER_SEGMENT_ID");
  });

  it("shows the Resend error without hiding local stats", async () => {
    vi.mocked(requireAdminSession).mockResolvedValue({
      user: { id: "admin-1", role: "admin" },
    } as never);
    vi.mocked(getNewsletterOverview).mockResolvedValue({
      configured: true,
      segmentId: "seg-1",
      segment: null,
      contactCount: null,
      resendError: "Resend request failed with status 500",
      local: {
        confirmed: 3,
        pending: 0,
        unsubscribed: 0,
        lastConfirmedAt: null,
      },
    });

    const markup = renderToStaticMarkup(await AdminNewsletterPage());

    expect(markup).toContain("Resend request failed with status 500");
    expect(markup).toContain("3");
  });
});
