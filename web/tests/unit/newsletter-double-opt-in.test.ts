import { afterEach, describe, expect, it, vi } from "vitest";

const { findFirst, insertValues, onConflictDoUpdate, updateSet, updateWhere } =
  vi.hoisted(() => ({
    findFirst: vi.fn(),
    insertValues: vi.fn(),
    onConflictDoUpdate: vi.fn(),
    updateSet: vi.fn(),
    updateWhere: vi.fn(),
  }));

vi.mock("@/lib/db", () => ({
  getDb: () => ({
    insert: () => ({
      values: (values: unknown) => {
        insertValues(values);
        return { onConflictDoUpdate };
      },
    }),
    query: { newsletterSubscriptions: { findFirst } },
    update: () => ({
      set: (values: unknown) => {
        updateSet(values);
        return { where: updateWhere };
      },
    }),
  }),
}));

vi.mock("@/lib/email/resend", () => ({
  addResendContactToSegmentByEmail: vi.fn(),
  createResendContact: vi.fn(),
  getResendApiKey: vi.fn(),
  getResendConfig: vi.fn(),
  getResendContactByEmail: vi.fn(),
  sendResendEmail: vi.fn(),
  updateResendContactByEmail: vi.fn(),
}));

import {
  addResendContactToSegmentByEmail,
  createResendContact,
  getResendApiKey,
  getResendConfig,
  getResendContactByEmail,
  sendResendEmail,
} from "@/lib/email/resend";
import {
  confirmNewsletterSubscription,
  requestNewsletterConfirmation,
} from "@/server/services/newsletter";

describe("newsletter double opt-in", () => {
  const originalSegmentId = process.env.RESEND_NEWSLETTER_SEGMENT_ID;

  afterEach(() => {
    vi.clearAllMocks();
    findFirst.mockReset();
    insertValues.mockReset();
    onConflictDoUpdate.mockReset();
    updateSet.mockReset();
    updateWhere.mockReset();

    if (originalSegmentId === undefined) {
      delete process.env.RESEND_NEWSLETTER_SEGMENT_ID;
    } else {
      process.env.RESEND_NEWSLETTER_SEGMENT_ID = originalSegmentId;
    }
  });

  it("stores a pending consent record and emails a confirmation without creating a contact", async () => {
    process.env.RESEND_NEWSLETTER_SEGMENT_ID = "segment-1";
    vi.mocked(getResendApiKey).mockReturnValue("resend-key");
    vi.mocked(getResendConfig).mockReturnValue({
      apiKey: "resend-key",
      fromEmail: "news@example.com",
    });

    const result = await requestNewsletterConfirmation({
      email: "reader@example.com",
      source: "footer-form",
    });

    expect(result).toEqual({ status: "pending" });
    expect(createResendContact).not.toHaveBeenCalled();
    expect(sendResendEmail).toHaveBeenCalledTimes(1);

    const message = vi.mocked(sendResendEmail).mock.calls[0][0];
    expect(message.subject).toContain("Confirm");
    expect(message.text).toContain("/api/newsletter/confirm?token=");
    expect(insertValues).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "reader@example.com",
        status: "pending",
      }),
    );
    expect(onConflictDoUpdate).toHaveBeenCalledTimes(1);
  });

  it("creates the Resend contact only after the token is confirmed", async () => {
    process.env.RESEND_NEWSLETTER_SEGMENT_ID = "segment-1";
    vi.mocked(getResendApiKey).mockReturnValue("resend-key");
    findFirst.mockResolvedValue({
      id: "sub-1",
      email: "reader@example.com",
      status: "pending",
      expiresAt: new Date(Date.now() + 60_000),
    });
    vi.mocked(getResendContactByEmail).mockResolvedValue(null);
    vi.mocked(createResendContact).mockResolvedValue({ id: "contact-1" });
    vi.mocked(addResendContactToSegmentByEmail).mockResolvedValue({
      id: "segment-1",
    });

    const result = await confirmNewsletterSubscription("raw-token");

    expect(result).toBe("confirmed");
    expect(createResendContact).toHaveBeenCalledTimes(1);
    expect(updateSet).toHaveBeenCalledWith(
      expect.objectContaining({ status: "confirmed" }),
    );
    expect(updateWhere).toHaveBeenCalledTimes(1);
  });

  it("rejects an expired token without creating a contact", async () => {
    findFirst.mockResolvedValue({
      id: "sub-1",
      email: "reader@example.com",
      status: "pending",
      expiresAt: new Date(Date.now() - 1),
    });

    expect(await confirmNewsletterSubscription("raw-token")).toBe("expired");
    expect(createResendContact).not.toHaveBeenCalled();
  });

  it("rejects an unknown token without creating a contact", async () => {
    findFirst.mockResolvedValue(null);

    expect(await confirmNewsletterSubscription("raw-token")).toBe("invalid");
    expect(createResendContact).not.toHaveBeenCalled();
  });
});
