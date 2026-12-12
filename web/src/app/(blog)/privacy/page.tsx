import type { Metadata } from "next";
import Link from "next/link";

import { SiteHeader } from "@/components/layout/site-header";
import { canonicalUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "What J²Adventures collects, why, who processes it, how long we keep it, and how to exercise your privacy choices.",
  alternates: { canonical: canonicalUrl("/privacy") },
};

export default function PrivacyPage() {
  return (
    <main
      id="main-content"
      className="min-h-screen pb-20 pt-20 sm:pt-24"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <SiteHeader />

      <div className="container mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Last updated: December 11, 2026
        </p>

        <section aria-labelledby="who-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="who-heading"
          >
            Who we are
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            J²Adventures (jsquaredadventures.com) is a personal travel blog.
            This policy explains what we collect when you visit, read, comment,
            bookmark or subscribe, and what we do with it.
          </p>
        </section>

        <section aria-labelledby="collect-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="collect-heading"
          >
            What we collect
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-base leading-relaxed text-[var(--text-secondary)]">
            <li>
              <strong className="text-[var(--text-primary)]">
                Account details.
              </strong>{" "}
              If you create an account, we store your email address, display
              name, avatar and the identifier from your sign-in provider. Reader
              accounts use Supabase Auth; the admin area uses GitHub sign-in.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                What you post.
              </strong>{" "}
              Comments, replies, likes, bookmarks and any profile details you
              save.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Newsletter.
              </strong>{" "}
              Your email address, if and when you subscribe.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Technical data.
              </strong>{" "}
              Short-lived rate-limit counters keyed to your IP address, error
              reports when something breaks, and aggregate page-view counts.
            </li>
          </ul>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            We do not run advertising or cross-site tracking, and we do not
            build advertising profiles. Analytics is Plausible, which is
            cookieless.
          </p>
        </section>

        <section aria-labelledby="why-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="why-heading"
          >
            How we use it
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            To run the site and keep you signed in; to show and moderate
            comments and bookmarks; to send the newsletter and comment
            notifications you asked for; to stop abuse and spam; and to find and
            fix errors. We do not sell personal data.
          </p>
        </section>

        <section aria-labelledby="cookies-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="cookies-heading"
          >
            Cookies and local storage
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            We use a small number of essential and preference cookies. The full
            list is on the{" "}
            <Link
              className="font-bold text-[var(--accent)] underline underline-offset-4"
              href="/cookies"
            >
              cookies page
            </Link>
            .
          </p>
        </section>

        <section aria-labelledby="providers-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="providers-heading"
          >
            Service providers
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            We use a small set of providers to operate the blog. They process
            data on our behalf for the purposes below:
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-6 text-base leading-relaxed text-[var(--text-secondary)]">
            <li>
              <strong className="text-[var(--text-primary)]">Vercel</strong> —
              hosting and delivery.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Turso</strong> —
              the database that stores posts, comments, bookmarks and profiles.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Supabase</strong> —
              reader authentication.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">GitHub</strong> —
              admin sign-in.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Cloudinary</strong>{" "}
              — image storage and delivery.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Upstash</strong> —
              rate limiting.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Resend</strong> —
              newsletter and comment-notification email.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Sentry</strong> —
              error monitoring.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">Plausible</strong>{" "}
              — cookieless analytics.
            </li>
            <li>
              <strong className="text-[var(--text-primary)]">
                Stadia Maps
              </strong>{" "}
              — map tiles.
            </li>
          </ul>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            These providers may process data outside your country. Their own
            privacy policies describe how they handle it.
          </p>
        </section>

        <section aria-labelledby="retention-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="retention-heading"
          >
            How long we keep it
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            Account and profile data stay until you delete your account.
            Comments stay until you or a moderator deletes them. Newsletter
            addresses stay until you unsubscribe. Preview links expire after 24
            hours, and rate-limit counters after minutes. Error reports are kept
            only as long as the monitoring service retains them.
          </p>
        </section>

        <section aria-labelledby="rights-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="rights-heading"
          >
            Your choices
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            You can unsubscribe from the newsletter from any email we send. You
            can ask us to access, correct, export or delete your data by
            emailing{" "}
            <a
              className="font-bold text-[var(--accent)] underline underline-offset-4"
              href="mailto:privacy@jsquaredadventures.com"
            >
              privacy@jsquaredadventures.com
            </a>
            . We handle these requests by hand and will confirm what we did. You
            can also clear cookies and local storage in your browser at any
            time.
          </p>
        </section>

        <section aria-labelledby="security-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="security-heading"
          >
            Security
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            We use HTTPS, hashed preview tokens and short-lived admin sessions.
            No system is perfectly secure, but if we learn of a breach affecting
            your data we will tell you as required.
          </p>
        </section>

        <section aria-labelledby="children-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="children-heading"
          >
            Children
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            The site is not directed to children under 13, and we do not
            knowingly collect their data.
          </p>
        </section>

        <section aria-labelledby="changes-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="changes-heading"
          >
            Changes
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            If this policy changes materially we will update the date at the top
            and, where it makes sense, note the change on the site.
          </p>
        </section>
      </div>
    </main>
  );
}
