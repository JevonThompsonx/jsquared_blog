import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const rowsRef: { current: { status: string; confirmedAt: Date | null }[] } = {
  current: [],
};

vi.mock("@/lib/db", () => ({
  getDb: () => ({
    select: () => ({
      from: async () => rowsRef.current,
    }),
  }),
}));

vi.mock("@/lib/email/resend", () => ({
  getResendApiKey: vi.fn(),
  getResendSegment: vi.fn(),
  getResendSegmentContactCount: vi.fn(),
}));

import {
  getResendApiKey,
  getResendSegment,
  getResendSegmentContactCount,
} from "@/lib/email/resend";
import {
  getNewsletterOverview,
  summarizeSubscriptionRows,
} from "@/server/services/newsletter";

describe("summarizeSubscriptionRows", () => {
  it("counts each status and keeps the latest confirmation date", () => {
    const summary = summarizeSubscriptionRows([
      { status: "confirmed", confirmedAt: new Date("2026-11-01T00:00:00Z") },
      { status: "confirmed", confirmedAt: new Date("2026-12-01T00:00:00Z") },
      { status: "pending", confirmedAt: null },
      { status: "unsubscribed", confirmedAt: new Date("2026-10-01T00:00:00Z") },
    ]);

    expect(summary).toEqual({
      confirmed: 2,
      pending: 1,
      unsubscribed: 1,
      lastConfirmedAt: new Date("2026-12-01T00:00:00Z"),
    });
  });

  it("has no last confirmation date when nothing was confirmed", () => {
    expect(
      summarizeSubscriptionRows([{ status: "pending", confirmedAt: null }]),
    ).toMatchObject({
      lastConfirmedAt: null,
    });
  });
});

describe("getNewsletterOverview", () => {
  const originalSegmentId = process.env.RESEND_NEWSLETTER_SEGMENT_ID;

  afterEach(() => {
    vi.clearAllMocks();
    rowsRef.current = [];
    if (originalSegmentId === undefined) {
      delete process.env.RESEND_NEWSLETTER_SEGMENT_ID;
    } else {
      process.env.RESEND_NEWSLETTER_SEGMENT_ID = originalSegmentId;
    }
  });

  it("reports unconfigured when the segment id is missing", async () => {
    delete process.env.RESEND_NEWSLETTER_SEGMENT_ID;
    vi.mocked(getResendApiKey).mockReturnValue("re_test");

    const overview = await getNewsletterOverview();

    expect(overview.configured).toBe(false);
    expect(vi.mocked(getResendSegment)).not.toHaveBeenCalled();
  });

  it("merges the Resend segment with local consent stats", async () => {
    process.env.RESEND_NEWSLETTER_SEGMENT_ID = "seg-1";
    vi.mocked(getResendApiKey).mockReturnValue("re_test");
    vi.mocked(getResendSegment).mockResolvedValue({
      id: "seg-1",
      name: "Newsletter",
      createdAt: "2026-10-06 22:59:55.977+00",
    });
    vi.mocked(getResendSegmentContactCount).mockResolvedValue(42);
    rowsRef.current = [
      { status: "confirmed", confirmedAt: new Date("2026-12-01T00:00:00Z") },
      { status: "pending", confirmedAt: null },
    ];

    const overview = await getNewsletterOverview();

    expect(overview).toMatchObject({
      configured: true,
      segmentId: "seg-1",
      segment: { id: "seg-1", name: "Newsletter" },
      contactCount: 42,
      resendError: null,
      local: {
        confirmed: 1,
        pending: 1,
        unsubscribed: 0,
        lastConfirmedAt: new Date("2026-12-01T00:00:00Z"),
      },
    });
  });

  it("keeps local stats and reports the error when Resend fails", async () => {
    process.env.RESEND_NEWSLETTER_SEGMENT_ID = "seg-1";
    vi.mocked(getResendApiKey).mockReturnValue("re_test");
    vi.mocked(getResendSegment).mockRejectedValue(
      new Error("Resend request failed with status 500"),
    );
    vi.mocked(getResendSegmentContactCount).mockResolvedValue(null);
    rowsRef.current = [
      { status: "confirmed", confirmedAt: new Date("2026-12-01T00:00:00Z") },
    ];

    const overview = await getNewsletterOverview();

    expect(overview).toMatchObject({
      configured: true,
      segment: null,
      contactCount: null,
      resendError: "Resend request failed with status 500",
      local: { confirmed: 1 },
    });
  });
});
