import type { Metadata } from "next";

import { SiteHeader } from "@/components/layout/site-header";
import { canonicalUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description:
    "The cookies and local-storage entries J²Adventures uses, what each one does, and how to clear them.",
  alternates: { canonical: canonicalUrl("/cookies") },
};

const cookieRows: ReadonlyArray<{
  name: string;
  purpose: string;
  lifetime: string;
  kind: string;
}> = [
  {
    name: "Reader sign-in (Supabase)",
    purpose: "Keeps you signed in to your reader account.",
    lifetime:
      "Set by Supabase Auth; ends when you sign out or the session expires.",
    kind: "Essential",
  },
  {
    name: "Admin sign-in (Auth.js)",
    purpose:
      "Keeps an administrator signed in. Admin sessions are re-checked against the allowlist and expire after 8 hours.",
    lifetime: "Up to 8 hours.",
    kind: "Essential",
  },
  {
    name: "Preview access (j2_preview_)",
    purpose:
      "Lets a preview link opened with a one-time token keep working without the token staying in the URL.",
    lifetime: "30 minutes.",
    kind: "Essential",
  },
  {
    name: "Theme preference (j2_theme + local storage)",
    purpose: "Remembers light/dark mode and your chosen colour look.",
    lifetime: "1 year, or until you clear it.",
    kind: "Preference",
  },
];

export default function CookiesPage() {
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
          Cookie Policy
        </h1>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Last updated: December 11, 2026
        </p>

        <p className="mt-6 text-base leading-relaxed text-[var(--text-secondary)]">
          Cookies are small files a site stores in your browser. We also use
          your browser&apos;s local storage for preferences. We only use what
          the site needs to work and to remember your display choices.
        </p>

        <div className="mt-8 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <caption className="sr-only">
              Cookies and local storage used by J²Adventures
            </caption>
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--text-primary)]">
                <th className="py-2 pr-4 font-semibold" scope="col">
                  Name
                </th>
                <th className="py-2 pr-4 font-semibold" scope="col">
                  Purpose
                </th>
                <th className="py-2 pr-4 font-semibold" scope="col">
                  Lifetime
                </th>
                <th className="py-2 font-semibold" scope="col">
                  Type
                </th>
              </tr>
            </thead>
            <tbody>
              {cookieRows.map((row) => (
                <tr
                  className="border-b border-[var(--border)] align-top text-[var(--text-secondary)]"
                  key={row.name}
                >
                  <td className="py-3 pr-4 font-medium text-[var(--text-primary)]">
                    {row.name}
                  </td>
                  <td className="py-3 pr-4">{row.purpose}</td>
                  <td className="py-3 pr-4">{row.lifetime}</td>
                  <td className="py-3">{row.kind}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <section aria-labelledby="no-ads-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="no-ads-heading"
          >
            What we do not use
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            No advertising cookies, no cross-site tracking pixels, and no
            social-media embeds that silently track you. Our analytics
            (Plausible) is cookieless.
          </p>
        </section>

        <section aria-labelledby="manage-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="manage-heading"
          >
            Managing cookies
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            You can delete or block cookies and local storage in your browser
            settings. Blocking the essential ones will sign you out and may stop
            comments, bookmarks or preview links from working. Clearing the
            preference entries just resets the site to its default appearance.
          </p>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            Questions? Email{" "}
            <a
              className="font-bold text-[var(--accent)] underline underline-offset-4"
              href="mailto:privacy@jsquaredadventures.com"
            >
              privacy@jsquaredadventures.com
            </a>
            . See also our{" "}
            <a
              className="font-bold text-[var(--accent)] underline underline-offset-4"
              href="/privacy"
            >
              privacy policy
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
