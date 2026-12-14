import Link from "next/link";
import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/layout/site-header";
import {
  AdventureLogUnavailableError,
  getTripDetail,
  searchPlaces,
  type PlaceSearchResult,
  type TripDetail,
} from "@/lib/adventurelog/client";
import { requireAdminSession } from "@/lib/auth/session";

import { addStopAction, deleteStopAction, moveStopAction } from "./actions";

const ADVENTURELOG_PUBLIC_URL = "https://travel.jsquaredadventures.com";

const ERROR_MESSAGES: Record<string, string> = {
  "invalid-stop": "That stop was missing a name or coordinates. Search again.",
  "invalid-move": "That move was not valid.",
  "invalid-delete": "That stop could not be removed.",
  unavailable: "AdventureLog did not answer. Try again in a moment.",
};

const KIND_LABELS: Record<string, string> = {
  location: "Stop",
  lodging: "Lodging",
  transportation: "Transport",
  note: "Note",
  checklist: "Checklist",
  visit: "Visit",
};

type PlannerPageProps = {
  params: Promise<{ collectionId: string }>;
  searchParams: Promise<{ q?: string; error?: string }>;
};

function formatRange(start: string | null, end: string | null): string {
  if (!start) return "No dates yet";
  if (!end || end === start) return start;
  return `${start} → ${end}`;
}

function SearchResults({
  collectionId,
  days,
  results,
}: {
  collectionId: string;
  days: TripDetail["days"];
  results: PlaceSearchResult[];
}) {
  if (results.length === 0) {
    return (
      <p className="mt-3 text-sm text-[var(--text-secondary)]">
        No places matched. Try a different name.
      </p>
    );
  }

  return (
    <ul className="mt-3 space-y-2">
      {results.map((result, index) => {
        const canAdd = result.latitude !== null && result.longitude !== null;
        return (
          <li
            key={`${result.placeId ?? result.name}-${index}`}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border)] p-3"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold text-[var(--text-primary)]">
                {result.name}
              </p>
              {result.displayName ? (
                <p className="truncate text-xs text-[var(--text-secondary)]">
                  {result.displayName}
                </p>
              ) : null}
            </div>
            {canAdd ? (
              <form
                action={addStopAction}
                className="flex flex-wrap items-center gap-2"
              >
                <input name="collectionId" type="hidden" value={collectionId} />
                <input name="name" type="hidden" value={result.name} />
                <input
                  name="latitude"
                  type="hidden"
                  value={result.latitude ?? ""}
                />
                <input
                  name="longitude"
                  type="hidden"
                  value={result.longitude ?? ""}
                />
                <select
                  aria-label={`Day for ${result.name}`}
                  className="rounded-lg border border-[var(--border)] bg-[var(--input-bg,var(--card-bg))] px-2 py-1.5 text-xs text-[var(--text-primary)]"
                  defaultValue={days[0]?.index ?? ""}
                  name="dayIndex"
                >
                  {days.map((day) => (
                    <option key={day.id} value={day.index}>
                      Day {day.index}
                      {day.date ? ` · ${day.date}` : ""}
                    </option>
                  ))}
                  <option value="">Ideas (no day)</option>
                </select>
                <button
                  className="rounded-full bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-[var(--primary-contrast,white)]"
                  type="submit"
                >
                  Add stop
                </button>
              </form>
            ) : (
              <span className="text-xs text-[var(--text-secondary)]">
                No coordinates
              </span>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default async function AdminTripPlannerPage({
  params,
  searchParams,
}: PlannerPageProps) {
  const session = await requireAdminSession();
  if (session?.user?.role !== "admin") {
    redirect("/admin");
  }

  const { collectionId } = await params;
  const { q, error } = await searchParams;
  const query = q?.trim() ?? "";

  let trip: TripDetail | null = null;
  let unavailable = false;

  try {
    trip = await getTripDetail(collectionId);
  } catch (cause) {
    if (cause instanceof AdventureLogUnavailableError) {
      unavailable = true;
    } else {
      throw cause;
    }
  }

  let searchResults: PlaceSearchResult[] = [];
  let searchFailed = false;

  if (query && !unavailable) {
    try {
      searchResults = await searchPlaces(query);
    } catch (cause) {
      if (cause instanceof AdventureLogUnavailableError) {
        searchFailed = true;
      } else {
        throw cause;
      }
    }
  }

  const errorMessage = error ? ERROR_MESSAGES[error] : undefined;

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
              Admin · Travel planner
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--text-primary)]">
              {trip?.name ?? "Trip planner"}
            </h1>
            {trip ? (
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                {formatRange(trip.startDate, trip.endDate)}
                {trip.dayCount ? ` · ${trip.dayCount} days` : ""}
              </p>
            ) : null}
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
              href="/admin/travel"
            >
              ← All trips
            </Link>
            <a
              className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
              href={`${ADVENTURELOG_PUBLIC_URL}/collections/${collectionId}`}
              rel="noopener noreferrer"
              target="_blank"
            >
              AdventureLog ↗
            </a>
          </div>
        </div>

        {errorMessage ? (
          <p
            className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4 text-sm text-[var(--text-secondary)]"
            role="alert"
          >
            {errorMessage}
          </p>
        ) : null}

        {unavailable ? (
          <div
            className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 text-sm text-[var(--text-secondary)]"
            role="status"
          >
            AdventureLog is temporarily unavailable. The trip cannot be loaded
            right now; try again in a moment.
          </div>
        ) : trip ? (
          <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <section
              aria-labelledby="day-plan-heading"
              className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl"
            >
              <h2
                className="text-xl font-semibold text-[var(--text-primary)]"
                id="day-plan-heading"
              >
                Day plan
              </h2>
              {trip.days.length === 0 ? (
                <p className="mt-4 text-sm text-[var(--text-secondary)]">
                  No days yet. Add days in AdventureLog, or place stops under
                  Ideas.
                </p>
              ) : (
                <div className="mt-4 space-y-5">
                  {trip.days.map((day) => (
                    <section key={day.id}>
                      <h3 className="text-sm font-bold uppercase tracking-wide text-[var(--accent)]">
                        Day {day.index}
                        {day.date ? ` · ${day.date}` : ""}
                        {day.name ? ` · ${day.name}` : ""}
                      </h3>
                      {day.items.length === 0 ? (
                        <p className="mt-1 text-sm text-[var(--text-secondary)]">
                          Nothing planned.
                        </p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {day.items.map((item, position) => {
                            const order = item.order ?? position;
                            return (
                              <li
                                key={item.id}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[var(--background)] px-3 py-2 text-sm"
                              >
                                <div className="flex min-w-0 flex-wrap items-baseline gap-2">
                                  <span className="text-xs font-bold uppercase tracking-wide text-[var(--accent)]">
                                    {KIND_LABELS[item.contentType] ??
                                      item.contentType}
                                  </span>
                                  <span className="truncate text-[var(--text-primary)]">
                                    {item.objectName ?? item.objectId}
                                  </span>
                                  {item.startTime ? (
                                    <span className="text-xs text-[var(--text-secondary)]">
                                      {item.startTime}
                                      {item.endTime ? `–${item.endTime}` : ""}
                                    </span>
                                  ) : null}
                                </div>
                                <div className="flex items-center gap-1">
                                  {order > 0 ? (
                                    <form action={moveStopAction}>
                                      <input
                                        name="collectionId"
                                        type="hidden"
                                        value={collectionId}
                                      />
                                      <input
                                        name="itemId"
                                        type="hidden"
                                        value={item.id}
                                      />
                                      <input
                                        name="dayIndex"
                                        type="hidden"
                                        value={day.index}
                                      />
                                      <input
                                        name="order"
                                        type="hidden"
                                        value={order - 1}
                                      />
                                      <button
                                        aria-label={`Move ${item.objectName ?? "stop"} up`}
                                        className="rounded-full border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                                        type="submit"
                                      >
                                        ↑
                                      </button>
                                    </form>
                                  ) : null}
                                  <form action={moveStopAction}>
                                    <input
                                      name="collectionId"
                                      type="hidden"
                                      value={collectionId}
                                    />
                                    <input
                                      name="itemId"
                                      type="hidden"
                                      value={item.id}
                                    />
                                    <input
                                      name="dayIndex"
                                      type="hidden"
                                      value={day.index}
                                    />
                                    <input
                                      name="order"
                                      type="hidden"
                                      value={order + 1}
                                    />
                                    <button
                                      aria-label={`Move ${item.objectName ?? "stop"} down`}
                                      className="rounded-full border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                                      type="submit"
                                    >
                                      ↓
                                    </button>
                                  </form>
                                  <form action={deleteStopAction}>
                                    <input
                                      name="collectionId"
                                      type="hidden"
                                      value={collectionId}
                                    />
                                    <input
                                      name="itemId"
                                      type="hidden"
                                      value={item.id}
                                    />
                                    <button
                                      aria-label={`Remove ${item.objectName ?? "stop"}`}
                                      className="rounded-full border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                                      type="submit"
                                    >
                                      ✕
                                    </button>
                                  </form>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </section>
                  ))}
                </div>
              )}
            </section>

            <section
              aria-labelledby="add-stop-heading"
              className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl"
            >
              <h2
                className="text-xl font-semibold text-[var(--text-primary)]"
                id="add-stop-heading"
              >
                Add a stop
              </h2>
              <form className="mt-3 flex gap-2" method="get">
                <input
                  className="min-w-0 flex-1 rounded-lg border border-[var(--border)] bg-[var(--input-bg,var(--card-bg))] px-3 py-2 text-sm text-[var(--text-primary)]"
                  defaultValue={query}
                  name="q"
                  placeholder="Search a city, museum, restaurant…"
                  type="search"
                />
                <button
                  className="rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-contrast,white)]"
                  type="submit"
                >
                  Search
                </button>
              </form>

              {searchFailed ? (
                <p
                  className="mt-3 text-sm text-[var(--text-secondary)]"
                  role="status"
                >
                  Place search is temporarily unavailable.
                </p>
              ) : query ? (
                <SearchResults
                  collectionId={collectionId}
                  days={trip.days}
                  results={searchResults}
                />
              ) : (
                <p className="mt-3 text-sm text-[var(--text-secondary)]">
                  Search for a place to add it to the plan.
                </p>
              )}
            </section>
          </div>
        ) : (
          <div
            className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 text-sm text-[var(--text-secondary)]"
            role="status"
          >
            Trip not found.
          </div>
        )}
      </section>
    </main>
  );
}
