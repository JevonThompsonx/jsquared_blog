export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { SiteHeader } from "@/components/layout/site-header";
import {
  AdventureLogUnavailableError,
  getTripDetail,
  listTrips,
  type TripDetail,
} from "@/lib/adventurelog/client";
import { getAdminServerSession } from "@/lib/auth/session";
import { buildTripSlug } from "@/lib/travel/slug";
import { getPublishedTripBySlug } from "@/server/dal/travel";

const ADVENTURELOG_PUBLIC_URL = "https://travel.jsquaredadventures.com";

type TripPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: TripPageProps): Promise<Metadata> {
  const { slug } = await params;
  const published = await getPublishedTripBySlug(slug);

  if (!published) {
    return { title: "Trip", robots: { index: false, follow: false } };
  }

  return {
    title: `${slug.replace(/-[a-z0-9]{8}$/, "").replace(/-/g, " ")} | Trips`,
    description: "A day-by-day travel plan from J² Adventures.",
    alternates: { canonical: `/trips/${slug}` },
  };
}

function formatRange(start: string | null, end: string | null): string {
  if (!start) return "No dates yet";
  if (!end || end === start) return start;
  return `${start} → ${end}`;
}

const KIND_LABELS: Record<string, string> = {
  location: "Stop",
  lodging: "Lodging",
  transportation: "Transport",
  note: "Note",
  checklist: "Checklist",
  visit: "Visit",
};

export default async function TripPage({ params }: TripPageProps) {
  const { slug } = await params;
  const [published, adminSession] = await Promise.all([
    getPublishedTripBySlug(slug),
    getAdminServerSession(),
  ]);
  const isAdmin = adminSession?.user?.role === "admin";

  let collectionId = published?.collectionId ?? null;

  if (!collectionId) {
    if (!isAdmin) {
      notFound();
    }

    try {
      const trips = await listTrips({ limit: 50 });
      collectionId =
        trips.find((trip) => buildTripSlug(trip.name, trip.id) === slug)?.id ??
        null;
    } catch {
      collectionId = null;
    }

    if (!collectionId) {
      notFound();
    }
  }

  let trip: TripDetail | null = null;
  let unavailable = false;

  try {
    trip = await getTripDetail(collectionId);
  } catch (error) {
    if (error instanceof AdventureLogUnavailableError) {
      unavailable = true;
    } else {
      throw error;
    }
  }

  const showNotes = published?.showNotes ?? true;
  const isPublic = published !== null;

  return (
    <main
      id="main-content"
      className="min-h-screen pb-16 pt-20 sm:pt-24"
      style={{ background: "var(--background)" }}
    >
      <SiteHeader />
      <div className="container mx-auto mt-6 max-w-4xl px-4 sm:px-6 lg:px-8">
        <nav
          aria-label="Breadcrumb"
          className="mb-4 flex items-center gap-2 text-sm text-[var(--text-secondary)]"
        >
          <Link className="text-[var(--accent)] hover:underline" href="/">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span>Trips</span>
          <span aria-hidden="true">/</span>
          <span className="truncate text-[var(--text-primary)]">{slug}</span>
        </nav>

        {unavailable ? (
          <p
            className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 text-sm text-[var(--text-secondary)]"
            role="status"
          >
            Trip details are temporarily unavailable.
          </p>
        ) : trip ? (
          <article className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-2xl sm:p-10">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                {!isPublic ? (
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
                    Admin preview · not published
                  </p>
                ) : null}
                <h1 className="mt-1 text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
                  {trip.name}
                </h1>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  {formatRange(trip.startDate, trip.endDate)}
                  {trip.dayCount ? ` · ${trip.dayCount} days` : ""}
                </p>
              </div>
              <a
                className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                href={`${ADVENTURELOG_PUBLIC_URL}/collections/${trip.id}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                AdventureLog ↗
              </a>
            </div>

            {trip.description ? (
              <p className="mt-5 whitespace-pre-line text-[var(--text-secondary)]">
                {trip.description}
              </p>
            ) : null}

            <div className="mt-8 space-y-6">
              {trip.days.map((day) => {
                const items = showNotes
                  ? day.items
                  : day.items.filter((item) => item.contentType !== "note");
                return (
                  <section
                    key={day.id}
                    className="rounded-xl border border-[var(--border)] p-4"
                  >
                    <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                      Day {day.index}
                      {day.date ? ` · ${day.date}` : ""}
                      {day.name ? ` · ${day.name}` : ""}
                    </h2>
                    {day.description ? (
                      <p className="mt-1 text-sm text-[var(--text-secondary)]">
                        {day.description}
                      </p>
                    ) : null}
                    {items.length > 0 ? (
                      <ul className="mt-3 space-y-2">
                        {items.map((item) => (
                          <li
                            key={item.id}
                            className="flex flex-wrap items-baseline gap-2 rounded-lg bg-[var(--background)] px-3 py-2 text-sm"
                          >
                            <span className="text-xs font-bold uppercase tracking-wide text-[var(--accent)]">
                              {KIND_LABELS[item.contentType] ??
                                item.contentType}
                            </span>
                            <span className="text-[var(--text-primary)]">
                              {item.objectName ?? item.objectId}
                            </span>
                            {item.startTime ? (
                              <span className="text-xs text-[var(--text-secondary)]">
                                {item.startTime}
                                {item.endTime ? `–${item.endTime}` : ""}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-sm text-[var(--text-secondary)]">
                        Nothing planned for this day.
                      </p>
                    )}
                  </section>
                );
              })}
            </div>
          </article>
        ) : null}
      </div>
    </main>
  );
}
