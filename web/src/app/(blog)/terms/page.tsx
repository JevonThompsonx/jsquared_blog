import type { Metadata } from "next";

import { SiteHeader } from "@/components/layout/site-header";
import { canonicalUrl } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Terms of Use",
  description:
    "The rules for using J²Adventures: accounts, comments, content ownership, disclaimers and liability.",
  alternates: { canonical: canonicalUrl("/terms") },
};

export default function TermsPage() {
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
          Terms of Use
        </h1>
        <p className="mt-3 text-sm text-[var(--text-secondary)]">
          Last updated: December 11, 2026
        </p>

        <section aria-labelledby="accept-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="accept-heading"
          >
            Using this site
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            By using J²Adventures you agree to these terms. If you do not agree,
            please do not use the site. J²Adventures is a personal travel blog:
            the stories, opinions and photos are ours and are shared for reading
            and inspiration, not as professional travel, legal, medical or
            financial advice. Conditions on the road change, so verify anything
            that matters before you rely on it.
          </p>
        </section>

        <section aria-labelledby="accounts-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="accounts-heading"
          >
            Accounts
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            You are responsible for activity under your account and for keeping
            access to your sign-in method secure. Give accurate details, and
            tell us if you think someone else has access. We may suspend an
            account that breaks these terms.
          </p>
        </section>

        <section aria-labelledby="content-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="content-heading"
          >
            What you post
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            You keep ownership of comments and other content you write. By
            posting it you give us permission to store, display, format and
            moderate it on the site. You promise you have the right to post it.
          </p>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            Do not post anything unlawful, hateful, harassing, spammy,
            deceptive, or that infringes someone else&apos;s rights or privacy.
            We may remove content or restrict accounts that do. Comments reflect
            their authors, not us.
          </p>
        </section>

        <section aria-labelledby="ours-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="ours-heading"
          >
            Our content
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            The writing, photos and design on this site belong to J² Adventures
            unless noted otherwise. You may read, share links and quote briefly
            with credit. Do not republish whole posts, scrape the site, or reuse
            the images commercially without written permission. Map tiles and
            some other materials come from third parties under their own terms.
          </p>
        </section>

        <section aria-labelledby="links-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="links-heading"
          >
            Third-party links and services
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            We link to other sites and embed a few third-party services (for
            example maps and music). We do not control them and are not
            responsible for their content, availability or privacy practices.
          </p>
        </section>

        <section aria-labelledby="availability-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="availability-heading"
          >
            Availability and disclaimers
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            The site is provided &quot;as is&quot; and may be unavailable,
            change, or lose content. To the extent the law allows, we give no
            warranties beyond those that cannot be excluded, and we are not
            liable for indirect losses or decisions made from reading the site.
            Nothing here limits your mandatory consumer rights, or our liability
            for intentional harm.
          </p>
        </section>

        <section aria-labelledby="changes-terms-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="changes-terms-heading"
          >
            Changes
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            We may update these terms; the date above shows the latest version.
            Continuing to use the site after a change means you accept the
            updated terms.
          </p>
        </section>

        <section aria-labelledby="contact-terms-heading" className="mt-8">
          <h2
            className="text-2xl font-bold text-[var(--text-primary)]"
            id="contact-terms-heading"
          >
            Contact
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
            Questions about these terms:{" "}
            <a
              className="font-bold text-[var(--accent)] underline underline-offset-4"
              href="mailto:legal@jsquaredadventures.com"
            >
              legal@jsquaredadventures.com
            </a>
            . For privacy requests use{" "}
            <a
              className="font-bold text-[var(--accent)] underline underline-offset-4"
              href="mailto:privacy@jsquaredadventures.com"
            >
              privacy@jsquaredadventures.com
            </a>
            .
          </p>
        </section>
      </div>
    </main>
  );
}
