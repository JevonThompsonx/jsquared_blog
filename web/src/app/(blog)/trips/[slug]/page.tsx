export const dynamic = "force-dynamic";

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { TripOfflineBanner } from "@/components/blog/trip-offline-banner";
import { SiteHeader } from "@/components/layout/site-header";
import {
  AdventureLogUnavailableError,
  getTripDetail,
  listTrips,
  type TripDetail,
} from "@/lib/adventurelog/client";
import { getAdminServerSession } from "@/lib/auth/session";
import { toTripDisplay } from "@/lib/travel/display";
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

function formatWindow(start: string | null, end: string | null): string | null {
  if (!start && !end) return null;
  if (start && end) return `${start} → ${end}`;
  return start ?? end;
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
  const display = trip ? toTripDisplay(trip, { showNotes }) : null;
  const fetchedAt = new Date().toISOString();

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
        ) : display ? (
          <article className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-2xl sm:p-10">
            <TripOfflineBanner
              fetchedAt={fetchedAt}
              slug={slug}
              trip={display}
            />
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                {!isPublic ? (
                  <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
                    Admin preview · not published
                  </p>
                ) : null}
                <h1 className="mt-1 text-3xl font-bold text-[var(--text-primary)] sm:text-4xl">
                  {display.name}
                </h1>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  {formatRange(display.startDate, display.endDate)}
                  {display.dayCount ? ` · ${display.dayCount} days` : ""}
                </p>
              </div>
              <a
                className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                href={`${ADVENTURELOG_PUBLIC_URL}/collections/${display.id}`}
                rel="noopener noreferrer"
                target="_blank"
              >
                AdventureLog ↗
              </a>
            </div>

            {display.description ? (
              <p className="mt-5 whitespace-pre-line text-[var(--text-secondary)]">
                {display.description}
              </p>
            ) : null}

            <div className="mt-8 space-y-6">
              {display.days.length > 0 ? (
                display.days.map((day) => (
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
                    {day.items.length > 0 ? (
                      <ul className="mt-3 space-y-2">
                        {day.items.map((item) => (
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
                ))
              ) : (
                <p className="text-sm text-[var(--text-secondary)]">
                  No days planned yet.
                </p>
              )}
            </div>

            {display.notes.length > 0 ? (
              <section className="mt-8" aria-labelledby="trip-notes-heading">
                <h2
                  className="text-xl font-semibold text-[var(--text-primary)]"
                  id="trip-notes-heading"
                >
                  Notes
                </h2>
                <ul className="mt-3 space-y-3">
                  {display.notes.map((note) => (
                    <li
                      key={note.id}
                      className="rounded-xl border border-[var(--border)] p-4"
                    >
                      <h3 className="font-semibold text-[var(--text-primary)]">
                        {note.name}
                      </h3>
                      {note.date ? (
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {note.date}
                        </p>
                      ) : null}
                      {note.content ? (
                        <p className="mt-2 whitespace-pre-line text-sm text-[var(--text-secondary)]">
                          {note.content}
                        </p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {display.checklists.length > 0 ? (
              <section
                className="mt-8"
                aria-labelledby="trip-checklists-heading"
              >
                <h2
                  className="text-xl font-semibold text-[var(--text-primary)]"
                  id="trip-checklists-heading"
                >
                  Checklists
                </h2>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  {display.checklists.map((checklist) => {
                    const checked = checklist.items.filter(
                      (item) => item.isChecked,
                    ).length;
                    return (
                      <div
                        key={checklist.id}
                        className="rounded-xl border border-[var(--border)] p-4"
                      >
                        <h3 className="flex items-baseline justify-between gap-2 font-semibold text-[var(--text-primary)]">
                          <span>{checklist.name}</span>
                          <span className="text-xs font-normal text-[var(--text-secondary)]">
                            {checked}/{checklist.items.length}
                          </span>
                        </h3>
                        <ul className="mt-2 space-y-1 text-sm">
                          {checklist.items.map((item) => (
                            <li
                              key={item.id}
                              className="flex items-baseline gap-2 text-[var(--text-secondary)]"
                            >
                              <span
                                aria-hidden="true"
                                className="text-[var(--accent)]"
                              >
                                {item.isChecked ? "✓" : "☐"}
                              </span>
                              <span
                                className={
                                  item.isChecked ? "line-through" : undefined
                                }
                              >
                                {item.name}
                              </span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    );
                  })}
                </div>
              </section>
            ) : null}

            {display.lodging.length > 0 ? (
              <section className="mt-8" aria-labelledby="trip-lodging-heading">
                <h2
                  className="text-xl font-semibold text-[var(--text-primary)]"
                  id="trip-lodging-heading"
                >
                  Lodging
                </h2>
                <ul className="mt-3 space-y-3">
                  {display.lodging.map((lodging) => {
                    const window = formatWindow(
                      lodging.checkIn,
                      lodging.checkOut,
                    );
                    return (
                      <li
                        key={lodging.id}
                        className="rounded-xl border border-[var(--border)] p-4"
                      >
                        <h3 className="font-semibold text-[var(--text-primary)]">
                          {lodging.name}
                        </h3>
                        {lodging.location ? (
                          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                            {lodging.location}
                          </p>
                        ) : null}
                        {window ? (
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            {window}
                          </p>
                        ) : null}
                        {lodging.description ? (
                          <p className="mt-2 whitespace-pre-line text-sm text-[var(--text-secondary)]">
                            {lodging.description}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}

            {display.transport.length > 0 ? (
              <section
                className="mt-8"
                aria-labelledby="trip-transport-heading"
              >
                <h2
                  className="text-xl font-semibold text-[var(--text-primary)]"
                  id="trip-transport-heading"
                >
                  Transport
                </h2>
                <ul className="mt-3 space-y-3">
                  {display.transport.map((transport) => {
                    const route =
                      transport.fromLocation || transport.toLocation
                        ? [transport.fromLocation, transport.toLocation]
                            .filter(Boolean)
                            .join(" → ")
                        : null;
                    const window = formatWindow(
                      transport.date,
                      transport.endDate,
                    );
                    return (
                      <li
                        key={transport.id}
                        className="rounded-xl border border-[var(--border)] p-4"
                      >
                        <div className="flex flex-wrap items-baseline gap-2">
                          {transport.type ? (
                            <span className="text-xs font-bold uppercase tracking-wide text-[var(--accent)]">
                              {transport.type}
                            </span>
                          ) : null}
                          <h3 className="font-semibold text-[var(--text-primary)]">
                            {transport.name}
                          </h3>
                        </div>
                        {route ? (
                          <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                            {route}
                          </p>
                        ) : null}
                        {transport.flightNumber ? (
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            Flight {transport.flightNumber}
                          </p>
                        ) : null}
                        {window ? (
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            {window}
                          </p>
                        ) : null}
                        {transport.description ? (
                          <p className="mt-2 whitespace-pre-line text-sm text-[var(--text-secondary)]">
                            {transport.description}
                          </p>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ) : null}
          </article>
        ) : null}
      </div>
    </main>
  );
}
