export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SiteHeader } from "@/components/layout/site-header";
import {
  AdventureLogUnavailableError,
  listTrips,
  type AdventureLogTrip,
} from "@/lib/adventurelog/client";
import { getAdminServerSession } from "@/lib/auth/session";
import { absoluteUrl } from "@/lib/seo";
import { listPublishedTrips } from "@/server/dal/travel";

export const metadata: Metadata = {
  title: "Trips",
  description: "Day-by-day travel plans from J² Adventures.",
  alternates: { canonical: absoluteUrl("/travel") },
  robots: { index: false, follow: false },
};

const ADVENTURELOG_PUBLIC_URL = "https://travel.jsquaredadventures.com";

function tripRange(trip: AdventureLogTrip): string {
  if (!trip.startDate) return "No dates yet";
  if (!trip.endDate || trip.endDate === trip.startDate) return trip.startDate;
  return `${trip.startDate} → ${trip.endDate}`;
}

export default async function TravelIndexPage() {
  const adminSession = await getAdminServerSession();
  if (adminSession?.user?.role !== "admin") {
    notFound();
  }

  let trips: AdventureLogTrip[] = [];
  let unavailable = false;
  let published = new Map<string, string>();

  try {
    [trips, published] = await Promise.all([
      listTrips({ limit: 50 }),
      listPublishedTrips().then(
        (rows) => new Map(rows.map((row) => [row.collectionId, row.slug])),
      ),
    ]);
  } catch (error) {
    if (error instanceof AdventureLogUnavailableError) {
      unavailable = true;
    } else {
      throw error;
    }
  }

  return (
    <main
      id="main-content"
      className="min-h-screen pb-16 pt-20 sm:pt-24"
      style={{ background: "var(--background)" }}
    >
      <SiteHeader />
      <div className="container mx-auto mt-6 max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
              Admin preview
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
              Trips
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
              Plans are written in AdventureLog and mirrored here when they are
              published. Unpublished trips stay private.
            </p>
          </div>
          <a
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
            href={ADVENTURELOG_PUBLIC_URL}
            rel="noopener noreferrer"
            target="_blank"
          >
            Open AdventureLog ↗
          </a>
        </div>

        {unavailable ? (
          <p
            className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 text-sm text-[var(--text-secondary)]"
            role="status"
          >
            AdventureLog is temporarily unavailable.
          </p>
        ) : trips.length === 0 ? (
          <p className="mt-8 text-sm text-[var(--text-secondary)]">
            No trips yet.
          </p>
        ) : (
          <ul className="mt-8 grid gap-4 sm:grid-cols-2">
            {trips.map((trip) => {
              const slug = published.get(trip.id);
              return (
                <li
                  key={trip.id}
                  className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-5 shadow-lg"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="text-lg font-bold text-[var(--text-primary)]">
                      {trip.name}
                    </h2>
                    <span className="text-xs uppercase tracking-wide text-[var(--accent)]">
                      {trip.status ?? ""}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-[var(--text-secondary)]">
                    {tripRange(trip)}
                    {trip.dayCount ? ` · ${trip.dayCount} days` : ""}
                  </p>
                  <div className="mt-4 flex items-center gap-3 text-sm">
                    {slug ? (
                      <Link
                        className="font-semibold text-[var(--accent)] hover:underline"
                        href={`/trips/${slug}`}
                      >
                        Blog page →
                      </Link>
                    ) : (
                      <span className="text-[var(--text-secondary)]">
                        Not published
                      </span>
                    )}
                    <a
                      className="text-[var(--text-secondary)] hover:underline"
                      href={`${ADVENTURELOG_PUBLIC_URL}/collections/${trip.id}`}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      AdventureLog ↗
                    </a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}
