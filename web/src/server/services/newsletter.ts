import "server-only";

import { eq } from "drizzle-orm";

import { newsletterSubscriptions } from "@/drizzle/schema";
import { getDb } from "@/lib/db";
import {
  addResendContactToSegmentByEmail,
  createResendContact,
  getResendApiKey,
  getResendConfig,
  getResendContactByEmail,
  getResendSegment,
  getResendSegmentContactCount,
  sendResendEmail,
  updateResendContactByEmail,
} from "@/lib/email/resend";
import { SITE_URL } from "@/lib/utils";
import {
  listNewsletterSubscriptionStates,
  type NewsletterSubscriptionState,
} from "@/server/dal/newsletter";
import type { SubscribeToNewsletterValues } from "@/server/forms/newsletter";

const NEWSLETTER_SEGMENT_ID_ENV_KEY = "RESEND_NEWSLETTER_SEGMENT_ID";
const NEWSLETTER_CONFIRMATION_TTL_MS = 1000 * 60 * 60 * 24;

export type NewsletterSubscriptionResult =
  | { status: "subscribed"; source: "created" | "updated" }
  | { status: "already-subscribed" }
  | { status: "skipped"; reason: "missing-config" };

function getNewsletterSegmentId(): string | null {
  const segmentId = process.env[NEWSLETTER_SEGMENT_ID_ENV_KEY]?.trim();
  return segmentId ? segmentId : null;
}

export function isNewsletterConfigured(): boolean {
  return Boolean(getResendApiKey() && getNewsletterSegmentId());
}

export function buildWelcomeEmail(input: { email: string }): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = "Welcome to Jevon and Jessica's adventure blog";
  const html = [
    `<h1>Welcome to Jevon and Jessica's Adventure Blog!</h1>`,
    `<p>You're now subscribed to the newsletter! You'll get updates on new posts, trail reports, and adventures.</p>`,
    `<p>Every great adventure begins with a single step — and you've just taken yours. Whether you're here for trail tales, gear chatter, or just to see what trouble Jevon and Jessica get into next, we're glad to have you along for the ride.</p>`,
    `<p>Grab a map, lace up your boots, and keep an eye on your inbox. The next trail report is already brewing.</p>`,
    `<p>If you ever want to unsubscribe, just click the unsubscribe link in any email.</p>`,
    `<p>Happy trails,<br/>Jevon & Jessica</p>`,
  ].join("");
  const text = [
    `Welcome to Jevon and Jessica's Adventure Blog!`,
    "",
    "You're now subscribed to the newsletter! You'll get updates on new posts, trail reports, and adventures.",
    "",
    "Every great adventure begins with a single step — and you've just taken yours. Whether you're here for trail tales, gear chatter, or just to see what trouble Jevon and Jessica get into next, we're glad to have you along for the ride.",
    "",
    "Grab a map, lace up your boots, and keep an eye on your inbox. The next trail report is already brewing.",
    "",
    "If you ever want to unsubscribe, just click the unsubscribe link in any email.",
    "",
    "Happy trails,",
    "Jevon & Jessica",
  ].join("\n");
  return { subject, html, text };
}

export async function sendNewsletterWelcomeEmail(input: {
  email: string;
  firstName?: string;
}): Promise<"sent" | "skipped"> {
  const config = getResendConfig();
  if (!config) {
    console.warn("[newsletter] welcome email skipped: missing resend config");
    return "skipped";
  }

  const email = buildWelcomeEmail(input);

  try {
    await sendResendEmail({
      to: input.email,
      subject: email.subject,
      html: email.html,
      text: email.text,
    });
    return "sent";
  } catch (error) {
    console.error("[newsletter] failed to send welcome email", {
      email: input.email,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    return "skipped";
  }
}

export async function subscribeToNewsletter(
  input: SubscribeToNewsletterValues,
): Promise<NewsletterSubscriptionResult> {
  const segmentId = getNewsletterSegmentId();
  if (!segmentId || !getResendApiKey()) {
    return { status: "skipped", reason: "missing-config" };
  }

  const existingContact = await getResendContactByEmail(input.email);

  if (!existingContact) {
    await createResendContact({
      email: input.email,
      firstName: input.firstName,
      lastName: input.lastName,
      unsubscribed: false,
    });

    await addResendContactToSegmentByEmail(input.email, segmentId);

    sendNewsletterWelcomeEmail({
      email: input.email,
      firstName: input.firstName,
    });

    return { status: "subscribed", source: "created" };
  }

  if (existingContact.unsubscribed) {
    await updateResendContactByEmail({
      email: input.email,
      unsubscribed: false,
      firstName: input.firstName ?? existingContact.firstName ?? undefined,
      lastName: input.lastName ?? existingContact.lastName ?? undefined,
    });
  }

  try {
    await addResendContactToSegmentByEmail(input.email, segmentId);
  } catch {
    if (existingContact.unsubscribed) {
      sendNewsletterWelcomeEmail({
        email: input.email,
        firstName: input.firstName,
      });
      return { status: "subscribed", source: "updated" };
    }
    return { status: "already-subscribed" };
  }

  if (existingContact.unsubscribed) {
    sendNewsletterWelcomeEmail({
      email: input.email,
      firstName: input.firstName,
    });
  }

  return { status: "subscribed", source: "updated" };
}

async function sha256Hex(value: string): Promise<string> {
  const encoded = new TextEncoder().encode(value);
  const digest = await crypto.subtle.digest("SHA-256", encoded);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function buildConfirmationEmail(input: { confirmationUrl: string }): {
  subject: string;
  html: string;
  text: string;
} {
  const subject = "Confirm your J²Adventures newsletter subscription";
  const html = [
    `<h1>One more step</h1>`,
    `<p>Someone asked to subscribe this address to the J²Adventures newsletter. Confirm it with the button below:</p>`,
    `<p><a href="${input.confirmationUrl}">Confirm my subscription</a></p>`,
    `<p>If this wasn't you, ignore this email and nothing will change.</p>`,
  ].join("");
  const text = [
    "One more step",
    "",
    "Someone asked to subscribe this address to the J²Adventures newsletter. Confirm it here:",
    input.confirmationUrl,
    "",
    "If this wasn't you, ignore this email and nothing will change.",
  ].join("\n");

  return { subject, html, text };
}

export type NewsletterConfirmationRequestResult =
  { status: "pending" } | { status: "skipped"; reason: "missing-config" };

export async function requestNewsletterConfirmation(
  input: SubscribeToNewsletterValues,
): Promise<NewsletterConfirmationRequestResult> {
  if (!isNewsletterConfigured()) {
    return { status: "skipped", reason: "missing-config" };
  }

  const now = new Date();
  const token = crypto.randomUUID();
  const tokenHash = await sha256Hex(token);
  const expiresAt = new Date(now.getTime() + NEWSLETTER_CONFIRMATION_TTL_MS);
  const db = getDb();

  await db
    .insert(newsletterSubscriptions)
    .values({
      id: crypto.randomUUID(),
      email: input.email,
      status: "pending",
      tokenHash,
      source: input.source ?? null,
      consentedAt: now,
      confirmedAt: null,
      expiresAt,
      createdAt: now,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: newsletterSubscriptions.email,
      set: {
        status: "pending",
        tokenHash,
        source: input.source ?? null,
        consentedAt: now,
        confirmedAt: null,
        expiresAt,
        updatedAt: now,
      },
    });

  const confirmationUrl = `${SITE_URL}/api/newsletter/confirm?token=${encodeURIComponent(token)}`;
  const config = getResendConfig();

  if (config) {
    const email = buildConfirmationEmail({ confirmationUrl });
    try {
      await sendResendEmail({
        to: input.email,
        subject: email.subject,
        html: email.html,
        text: email.text,
      });
    } catch (error) {
      console.error("[newsletter] failed to send confirmation email", {
        email: input.email,
        error: error instanceof Error ? error.message : "Unknown error",
      });
    }
  }

  return { status: "pending" };
}

export type NewsletterConfirmationResult =
  "confirmed" | "invalid" | "expired" | "skipped";

export async function confirmNewsletterSubscription(
  token: string,
): Promise<NewsletterConfirmationResult> {
  const trimmed = token.trim();
  if (!trimmed) {
    return "invalid";
  }

  const tokenHash = await sha256Hex(trimmed);
  const db = getDb();
  const row = await db.query.newsletterSubscriptions.findFirst({
    where: eq(newsletterSubscriptions.tokenHash, tokenHash),
  });

  if (!row) {
    return "invalid";
  }

  // Idempotent: a reused link reports success without creating a second contact.
  if (row.status === "confirmed") {
    return "confirmed";
  }

  if (row.expiresAt.getTime() <= Date.now()) {
    return "expired";
  }

  const subscribeResult = await subscribeToNewsletter({ email: row.email });

  if (subscribeResult.status === "skipped") {
    return "skipped";
  }

  const now = new Date();
  await db
    .update(newsletterSubscriptions)
    .set({ status: "confirmed", confirmedAt: now, updatedAt: now })
    .where(eq(newsletterSubscriptions.id, row.id));

  return "confirmed";
}

export type NewsletterLocalSummary = {
  confirmed: number;
  pending: number;
  unsubscribed: number;
  lastConfirmedAt: Date | null;
};

export function summarizeSubscriptionRows(
  rows: readonly NewsletterSubscriptionState[],
): NewsletterLocalSummary {
  const summary: NewsletterLocalSummary = {
    confirmed: 0,
    pending: 0,
    unsubscribed: 0,
    lastConfirmedAt: null,
  };

  for (const row of rows) {
    if (row.status === "confirmed") {
      summary.confirmed += 1;
    } else if (row.status === "unsubscribed") {
      summary.unsubscribed += 1;
    } else {
      summary.pending += 1;
    }

    if (
      row.confirmedAt &&
      (!summary.lastConfirmedAt || row.confirmedAt > summary.lastConfirmedAt)
    ) {
      summary.lastConfirmedAt = row.confirmedAt;
    }
  }

  return summary;
}

export type NewsletterOverview = {
  configured: boolean;
  segmentId: string | null;
  segment: { id: string; name: string; createdAt: string } | null;
  contactCount: number | null;
  resendError: string | null;
  local: NewsletterLocalSummary;
};

/**
 * Admin-facing snapshot: the Resend segment (name, creation date, contact
 * count) plus the local double-opt-in consent stats. A Resend outage keeps the
 * local half and surfaces the error instead of failing the page.
 */
export async function getNewsletterOverview(): Promise<NewsletterOverview> {
  const segmentId = getNewsletterSegmentId();
  const local = summarizeSubscriptionRows(
    await listNewsletterSubscriptionStates(),
  );

  if (!segmentId || !getResendApiKey()) {
    return {
      configured: false,
      segmentId,
      segment: null,
      contactCount: null,
      resendError: null,
      local,
    };
  }

  try {
    const [segment, contactCount] = await Promise.all([
      getResendSegment(segmentId),
      getResendSegmentContactCount(segmentId),
    ]);

    return {
      configured: true,
      segmentId,
      segment,
      contactCount,
      resendError: null,
      local,
    };
  } catch (error) {
    return {
      configured: true,
      segmentId,
      segment: null,
      contactCount: null,
      resendError:
        error instanceof Error ? error.message : "Unknown Resend error",
      local,
    };
  }
}
