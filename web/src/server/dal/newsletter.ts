import "server-only";

import { newsletterSubscriptions } from "@/drizzle/schema";
import { getDb } from "@/lib/db";

export type NewsletterSubscriptionState = {
  status: "pending" | "confirmed" | "unsubscribed";
  confirmedAt: Date | null;
};

/**
 * Small table (one row per consenting email), so the admin overview reads the
 * status/confirmation columns and summarizes them in the service layer.
 */
export async function listNewsletterSubscriptionStates(): Promise<
  NewsletterSubscriptionState[]
> {
  return getDb()
    .select({
      status: newsletterSubscriptions.status,
      confirmedAt: newsletterSubscriptions.confirmedAt,
    })
    .from(newsletterSubscriptions);
}
