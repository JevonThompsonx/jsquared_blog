import Link from "next/link";
import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/layout/site-header";
import {
  AdventureLogUnavailableError,
  getTravelOverview,
  type AdventureLogTrip,
  type TravelOverview,
} from "@/lib/adventurelog/client";
import { requireAdminSession } from "@/lib/auth/session";
import { buildTripSlug } from "@/lib/travel/slug";
import {
  listPublishedTrips,
  listTravelPostOptions,
  type PublishedTrip,
  type TravelPostOption,
} from "@/server/dal/travel";

import {
  linkTripToPostAction,
  publishTripAction,
  unpublishTripAction,
} from "./actions";

const ADVENTURELOG_PUBLIC_URL = "https://travel.jsquaredadventures.com";

const TRAVEL_LINKS = [
  { href: `${ADVENTURELOG_PUBLIC_URL}/dashboard`, label: "Dashboard" },
  { href: `${ADVENTURELOG_PUBLIC_URL}/collections`, label: "Collections" },
  { href: `${ADVENTURELOG_PUBLIC_URL}/map`, label: "Map" },
  { href: `${ADVENTURELOG_PUBLIC_URL}/calendar`, label: "Calendar" },
] as const;

function formatTripRange(trip: AdventureLogTrip): string {
  if (!trip.startDate) {
    return "No dates yet";
  }

  const start = trip.startDate;
  const end = trip.endDate;
  if (!end || end === start) {
    return start;
  }

  return `${start} → ${end}`;
}

function countdownLabel(trip: AdventureLogTrip): string {
  const days = trip.daysUntilStart;
  if (days === null || days === undefined) {
    return "";
  }
  if (days === 0) {
    return "Starts today";
  }
  if (days < 0) {
    return `Started ${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} ago`;
  }
  return `${days} day${days === 1 ? "" : "s"} until start`;
}

function ChecklistBar({ checked, total }: { checked: number; total: number }) {
  const percent = total === 0 ? 0 : Math.round((checked / total) * 100);

  return (
    <div>
      <div className="flex items-center justify-between text-xs text-[var(--text-secondary)]">
        <span>Checklist</span>
        <span>
          {checked}/{total} ({percent}%)
        </span>
      </div>
      <div
        className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--border)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={checked}
        aria-label="Next trip checklist progress"
      >
        <div
          className="h-full rounded-full bg-[var(--accent)] transition-[width]"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function TripCard({ trip }: { trip: AdventureLogTrip }) {
  return (
    <li className="rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="font-semibold text-[var(--text-primary)]">{trip.name}</p>
        <p className="text-xs uppercase tracking-wide text-[var(--accent)]">
          {countdownLabel(trip)}
        </p>
      </div>
      <p className="mt-1 text-sm text-[var(--text-secondary)]">
        {formatTripRange(trip)}
        {trip.dayCount ? ` · ${trip.dayCount} days` : ""}
        {trip.locationCount ? ` · ${trip.locationCount} stops` : ""}
      </p>
      {trip.description ? (
        <p className="mt-2 line-clamp-2 text-sm text-[var(--text-secondary)]">
          {trip.description}
        </p>
      ) : null}
    </li>
  );
}

export default async function AdminTravelPage() {
  const session = await requireAdminSession();
  if (session?.user?.role !== "admin") {
    redirect("/admin");
  }

  let overview: TravelOverview | null = null;
  let unavailable = false;
  let publishedTrips: PublishedTrip[] = [];
  let postOptions: TravelPostOption[] = [];

  try {
    overview = await getTravelOverview({ limit: 50 });
  } catch (error) {
    if (error instanceof AdventureLogUnavailableError) {
      console.error(
        `[admin travel] AdventureLog unavailable (${error.reason}${
          error.status ? ` ${error.status}` : ""
        })`,
      );
      unavailable = true;
    } else {
      throw error;
    }
  }

  try {
    [publishedTrips, postOptions] = await Promise.all([
      listPublishedTrips(),
      listTravelPostOptions(),
    ]);
  } catch (error) {
    console.error("[admin travel] Failed to load publishing data", error);
  }

  const publishedByCollection = new Map(
    publishedTrips.map((trip) => [trip.collectionId, trip]),
  );

  const nextTrip = overview?.nextTrip ?? null;
  const upcomingTrips = overview?.upcomingTrips ?? [];
  const unconfigured = overview !== null && !overview.configured;

  return (
    <main
      id="main-content"
      className="min-h-screen px-4 pb-12 pt-24 sm:px-6 lg:px-8"
      style={{ background: "var(--background)" }}
    >
      <SiteHeader />

      <section className="container mx-auto max-w-[min(72rem,calc(100vw-2rem))]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
              Admin
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--text-primary)]">
              Travel planner
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
              A read-only window into the self-hosted AdventureLog instance.
              Plan trips there; this page shows what is coming up next.
            </p>
          </div>
          <Link
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
            href="/admin"
          >
            ← Dashboard
          </Link>
        </div>

        <div className="mb-6 flex flex-wrap gap-2">
          {TRAVEL_LINKS.map((link) => (
            <a
              key={link.href}
              className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
              href={link.href}
              rel="noopener noreferrer"
              target="_blank"
            >
              {link.label} ↗
            </a>
          ))}
        </div>

        {unavailable ? (
          <div
            className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 text-sm text-[var(--text-secondary)]"
            role="status"
          >
            AdventureLog is temporarily unavailable. The trip planner itself is
            unaffected; try again in a moment.
          </div>
        ) : unconfigured ? (
          <div
            className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 text-sm text-[var(--text-secondary)]"
            role="status"
          >
            AdventureLog is not configured for this environment (
            <code>ADVENTURELOG_BASE_URL</code> and{" "}
            <code>ADVENTURELOG_API_KEY</code> are unset). The planner at{" "}
            <a
              className="underline"
              href={ADVENTURELOG_PUBLIC_URL}
              rel="noopener noreferrer"
              target="_blank"
            >
              travel.jsquaredadventures.com
            </a>{" "}
            still works on its own.
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                Next trip
              </h2>
              {nextTrip ? (
                <div className="mt-4 space-y-4">
                  <div>
                    <p className="text-2xl font-bold text-[var(--text-primary)]">
                      {nextTrip.name}
                    </p>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                      {formatTripRange(nextTrip)}
                    </p>
                    <p className="mt-2 text-sm font-semibold text-[var(--accent)]">
                      {countdownLabel(nextTrip)}
                    </p>
                  </div>
                  {nextTrip.checklist ? (
                    <ChecklistBar
                      checked={nextTrip.checklist.checked}
                      total={nextTrip.checklist.total}
                    />
                  ) : (
                    <p className="text-sm text-[var(--text-secondary)]">
                      Checklist progress is unavailable.
                    </p>
                  )}
                  <a
                    className="inline-block rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-contrast,white)]"
                    href={`${ADVENTURELOG_PUBLIC_URL}/collections/${nextTrip.id}`}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    Open in AdventureLog ↗
                  </a>
                </div>
              ) : (
                <p className="mt-4 text-sm text-[var(--text-secondary)]">
                  No upcoming trips. Create one in AdventureLog and it will show
                  up here.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                Upcoming
              </h2>
              {upcomingTrips.length > 0 ? (
                <ul className="mt-4 space-y-3">
                  {upcomingTrips.map((trip) => (
                    <TripCard key={trip.id} trip={trip} />
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-[var(--text-secondary)]">
                  Nothing on the calendar yet.
                </p>
              )}
            </div>
          </div>
        )}

        {upcomingTrips.length > 0 ? (
          <section className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl">
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              Blog publishing
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
              A trip is private until it is published here. AdventureLog
              visibility is not the switch; this allowlist is.
            </p>
            <ul className="mt-5 space-y-4">
              {upcomingTrips.map((trip) => {
                const published = publishedByCollection.get(trip.id);
                return (
                  <li
                    key={trip.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-4"
                  >
                    <div>
                      <p className="font-semibold text-[var(--text-primary)]">
                        {trip.name}
                      </p>
                      {published ? (
                        <p className="text-xs text-[var(--text-secondary)]">
                          Published at{" "}
                          <Link
                            className="underline"
                            href={`/trips/${published.slug}`}
                          >
                            /trips/{published.slug}
                          </Link>
                        </p>
                      ) : (
                        <p className="text-xs text-[var(--text-secondary)]">
                          Not published
                        </p>
                      )}
                    </div>
                    {published ? (
                      <form action={unpublishTripAction}>
                        <input
                          name="collectionId"
                          type="hidden"
                          value={trip.id}
                        />
                        <input name="name" type="hidden" value={trip.name} />
                        <button
                          className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                          type="submit"
                        >
                          Unpublish
                        </button>
                      </form>
                    ) : (
                      <form
                        action={publishTripAction}
                        className="flex flex-wrap items-center gap-3"
                      >
                        <input
                          name="collectionId"
                          type="hidden"
                          value={trip.id}
                        />
                        <input name="name" type="hidden" value={trip.name} />
                        <input
                          className="rounded-lg border border-[var(--border)] bg-[var(--input-bg,var(--card-bg))] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                          defaultValue={buildTripSlug(trip.name, trip.id)}
                          name="slug"
                          pattern="[a-z0-9-]+"
                          required
                          size={34}
                          title="Lowercase letters, numbers and dashes"
                        />
                        <label className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                          <input name="showNotes" type="checkbox" /> notes
                        </label>
                        <label className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                          <input name="showCosts" type="checkbox" /> costs
                        </label>
                        <label className="flex items-center gap-1 text-xs text-[var(--text-secondary)]">
                          <input name="showReservations" type="checkbox" />{" "}
                          reservations
                        </label>
                        <button
                          className="rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-contrast,white)]"
                          type="submit"
                        >
                          Publish
                        </button>
                      </form>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {postOptions.length > 0 && upcomingTrips.length > 0 ? (
          <section className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl">
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              Link a trip to a post
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
              The linked trip card appears under the post.
            </p>
            <form
              action={linkTripToPostAction}
              className="mt-5 flex flex-wrap items-end gap-3"
            >
              <label className="text-sm text-[var(--text-secondary)]">
                Post
                <select
                  className="mt-1 block rounded-lg border border-[var(--border)] bg-[var(--input-bg,var(--card-bg))] px-3 py-2 text-sm text-[var(--text-primary)]"
                  name="postId"
                  required
                >
                  {postOptions.map((post) => (
                    <option key={post.id} value={post.id}>
                      {post.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm text-[var(--text-secondary)]">
                Trip
                <select
                  className="mt-1 block rounded-lg border border-[var(--border)] bg-[var(--input-bg,var(--card-bg))] px-3 py-2 text-sm text-[var(--text-primary)]"
                  name="collectionId"
                  required
                >
                  {upcomingTrips.map((trip) => (
                    <option key={trip.id} value={trip.id}>
                      {trip.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm text-[var(--text-secondary)]">
                Label (optional)
                <input
                  className="mt-1 block rounded-lg border border-[var(--border)] bg-[var(--input-bg,var(--card-bg))] px-3 py-2 text-sm text-[var(--text-primary)]"
                  maxLength={120}
                  name="label"
                />
              </label>
              <button
                className="rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-contrast,white)]"
                type="submit"
              >
                Link
              </button>
            </form>
          </section>
        ) : null}
      </section>
    </main>
  );
}
