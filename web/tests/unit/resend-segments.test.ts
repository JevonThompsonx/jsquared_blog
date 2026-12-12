import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  ResendApiError,
  getResendSegment,
  getResendSegmentContactCount,
} from "@/lib/email/resend";

describe("resend segment helpers", () => {
  const originalApiKey = process.env.RESEND_API_KEY;

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalApiKey === undefined) {
      delete process.env.RESEND_API_KEY;
    } else {
      process.env.RESEND_API_KEY = originalApiKey;
    }
  });

  it("fetches a segment by id with the API key", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        object: "segment",
        id: "seg-1",
        name: "Newsletter",
        created_at: "2026-10-06 22:59:55.977+00",
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getResendSegment("seg-1")).resolves.toEqual({
      id: "seg-1",
      name: "Newsletter",
      createdAt: "2026-10-06 22:59:55.977+00",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "https://api.resend.com/segments/seg-1",
      expect.objectContaining({ method: "GET" }),
    );
  });

  it("returns null without an API key", async () => {
    delete process.env.RESEND_API_KEY;

    await expect(getResendSegment("seg-1")).resolves.toBeNull();
  });

  it("throws a ResendApiError on a failed segment request", async () => {
    process.env.RESEND_API_KEY = "re_test";
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ message: "Segment not found" }),
      }),
    );

    await expect(getResendSegment("missing")).rejects.toBeInstanceOf(
      ResendApiError,
    );
  });

  it("reads the segment contact count from the metrics endpoint", async () => {
    process.env.RESEND_API_KEY = "re_test";
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        object: "metrics",
        metrics: ["all_contacts"],
        totals: { all_contacts: 42 },
        data: [],
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(getResendSegmentContactCount("seg-1")).resolves.toBe(42);

    const [url] = fetchMock.mock.calls[0] as [string];
    expect(url).toContain("https://api.resend.com/segments/metrics?");
    expect(url).toContain("segment_id=seg-1");
    expect(url).toContain("metrics=all_contacts");
  });

  it("returns null for the contact count without an API key", async () => {
    delete process.env.RESEND_API_KEY;

    await expect(getResendSegmentContactCount("seg-1")).resolves.toBeNull();
  });
});
