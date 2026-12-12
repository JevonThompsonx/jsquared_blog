import type { Metadata } from "next";
import Link from "next/link";

import { SiteHeader } from "@/components/layout/site-header";

export const metadata: Metadata = {
  title: "Newsletter confirmation",
  robots: { index: false, follow: false },
};

const messages = {
  confirmed: {
    heading: "You're on the list",
    body: "Thanks for confirming. The next trail report will land in your inbox.",
  },
  expired: {
    heading: "That link expired",
    body: "Confirmation links last 24 hours. Sign up again and we'll send a fresh one.",
  },
  skipped: {
    heading: "We couldn't finish that",
    body: "The newsletter service is unavailable right now. Please try the link again later.",
  },
  invalid: {
    heading: "That link isn't valid",
    body: "It may have been mistyped or already used. Sign up again and we'll send a fresh confirmation.",
  },
} as const;

type NewsletterConfirmPageProps = {
  searchParams?: Promise<{ status?: string }>;
};

export default async function NewsletterConfirmPage({
  searchParams,
}: NewsletterConfirmPageProps) {
  const resolved = await searchParams;
  const status =
    resolved?.status && resolved.status in messages
      ? (resolved.status as keyof typeof messages)
      : "invalid";
  const message = messages[status];

  return (
    <main
      id="main-content"
      className="min-h-screen pb-20 pt-20 sm:pt-24"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <SiteHeader />

      <div className="container mx-auto max-w-2xl px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
          {message.heading}
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
          {message.body}
        </p>
        <p className="mt-6">
          <Link
            className="font-semibold text-[var(--accent)] underline underline-offset-4"
            href="/"
          >
            Back to the stories
          </Link>
        </p>
      </div>
    </main>
  );
}
