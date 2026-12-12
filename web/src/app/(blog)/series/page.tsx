export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";

import { SiteHeader } from "@/components/layout/site-header";
import { canonicalUrl } from "@/lib/seo";
import { getSeriesHref } from "@/lib/utils";
import { listAllSeries } from "@/server/dal/series";

export const metadata: Metadata = {
  title: "Series",
  description: "Multi-part travel series from J² Adventures, in reading order.",
  alternates: { canonical: canonicalUrl("/series") },
};

export default async function SeriesIndexPage() {
  const allSeries = await listAllSeries();

  return (
    <main
      id="main-content"
      className="min-h-screen pb-20 pt-20 sm:pt-24"
      style={{ background: "var(--background)" }}
      tabIndex={-1}
    >
      <SiteHeader />

      <div className="container mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="mt-8 sm:mt-10">
          <Link
            className="text-xs font-semibold text-[var(--accent)] hover:underline"
            href="/"
          >
            ← All stories
          </Link>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
            Browse
          </p>
          <h1 className="mt-1.5 text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
            Series
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
            Multi-part adventures, in reading order.
          </p>
        </div>

        {allSeries.length === 0 ? (
          <div className="mt-10 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-10 text-center shadow-lg">
            <p className="text-lg font-bold text-[var(--text-primary)]">
              No series yet
            </p>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              Check back soon.
            </p>
          </div>
        ) : (
          <nav aria-label="Series" className="mt-8">
            <ul className="space-y-4">
              {allSeries.map((s) => (
                <li key={s.id}>
                  <Link
                    className="group block rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-5 shadow-lg transition-colors hover:border-[var(--primary)] sm:p-6"
                    href={getSeriesHref(s.slug)}
                  >
                    <h2 className="text-lg font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)] sm:text-xl">
                      {s.title}
                    </h2>
                    {s.description ? (
                      <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {s.description}
                      </p>
                    ) : null}
                    <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[var(--accent)]">
                      View series <span aria-hidden="true">→</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </div>
    </main>
  );
}
