import Link from "next/link";
import type { Route } from "next";
import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/layout/site-header";
import {
  AdventureLogUnavailableError,
  getChecklistProgress,
  listTrips,
  type AdventureLogTrip,
  type ChecklistProgress,
} from "@/lib/adventurelog/client";
import { requireAdminSession } from "@/lib/auth/session";
import { buildTripSlug } from "@/lib/travel/slug";
import {
  listPublishedTrips,
  listTravelLinksWithPosts,
  listTravelPostOptions,
  type PublishedTrip,
  type TravelLinkWithPost,
  type TravelPostOption,
} from "@/server/dal/travel";

import {
  linkTripToPostAction,
  publishTripAction,
  unpublishTripAction,
  unlinkTripFromPostAction,
} from "./actions";

const ADVENTURELOG_PUBLIC_URL = "https://travel.jsquaredadventures.com";

const ERROR_MESSAGES: Record<string, string> = {
  "invalid-trip": "That trip change was not valid.",
  "no-session": "Your session expired. Sign in and try again.",
  "invalid-link": "That trip/post link was not valid.",
};

type TravelPageProps = {
  searchParams?: Promise<{ error?: string }>;
};

function formatTripRange(trip: AdventureLogTrip): string {
  if (!trip.startDate) return "No dates yet";
  if (!trip.endDate || trip.endDate === trip.startDate) return trip.startDate;
  return `${trip.startDate} → ${trip.endDate}`;
}

function ChecklistCell({ progress }: { progress: ChecklistProgress | null }) {
  if (!progress || progress.total === 0) {
    return <span className="text-[var(--text-secondary)]">–</span>;
  }
  const percent = Math.round((progress.checked / progress.total) * 100);
  return (
    <span className="whitespace-nowrap text-[var(--text-secondary)]">
      {progress.checked}/{progress.total} ({percent}%)
    </span>
  );
}

function PublishControl({
  trip,
  published,
}: {
  trip: AdventureLogTrip;
  published: PublishedTrip | undefined;
}) {
  if (published) {
    return (
      <form action={unpublishTripAction}>
        <input name="collectionId" type="hidden" value={trip.id} />
        <input name="name" type="hidden" value={trip.name} />
        <button
          className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
          type="submit"
        >
          Unpublish
        </button>
      </form>
    );
  }

  return (
    <details>
      <summary className="cursor-pointer rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]">
        Publish
      </summary>
      <form
        action={publishTripAction}
        className="mt-2 flex w-56 flex-col gap-2 rounded-xl border border-[var(--border)] p-3"
      >
        <input name="collectionId" type="hidden" value={trip.id} />
        <input name="name" type="hidden" value={trip.name} />
        <label className="text-xs text-[var(--text-secondary)]">
          Slug
          <input
            className="mt-1 w-full rounded-lg border border-[var(--border)] bg-[var(--input-bg,var(--card-bg))] px-2 py-1 text-xs text-[var(--text-primary)]"
            defaultValue={buildTripSlug(trip.name, trip.id)}
            name="slug"
            pattern="[a-z0-9-]+"
            required
            title="Lowercase letters, numbers and dashes"
          />
        </label>
        <div className="flex flex-wrap gap-2 text-xs text-[var(--text-secondary)]">
          <label className="flex items-center gap-1">
            <input name="showNotes" type="checkbox" /> notes
          </label>
          <label className="flex items-center gap-1">
            <input name="showCosts" type="checkbox" /> costs
          </label>
          <label className="flex items-center gap-1">
            <input name="showReservations" type="checkbox" /> reservations
          </label>
        </div>
        <button
          className="rounded-full bg-[var(--primary)] px-3 py-1.5 text-xs font-semibold text-[var(--primary-contrast,white)]"
          type="submit"
        >
          Publish trip
        </button>
      </form>
    </details>
  );
}

function LinkedPostCell({ link }: { link: TravelLinkWithPost | undefined }) {
  if (!link) {
    return <span className="text-[var(--text-secondary)]">–</span>;
  }

  return (
    <div>
      <Link
        className="underline"
        href={`/admin/posts/${link.postId}/edit` as Route}
      >
        {link.postTitle}
      </Link>
      <form action={unlinkTripFromPostAction} className="mt-1">
        <input name="postId" type="hidden" value={link.postId} />
        <input name="collectionId" type="hidden" value={link.targetId} />
        <button
          className="text-xs text-[var(--text-secondary)] underline hover:text-[var(--text-primary)]"
          type="submit"
        >
          Unlink
        </button>
      </form>
    </div>
  );
}

export default async function AdminTravelPage({
  searchParams,
}: TravelPageProps) {
  const session = await requireAdminSession();
  if (session?.user?.role !== "admin") {
    redirect("/admin");
  }

  const { error } = (searchParams ? await searchParams : {}) as {
    error?: string;
  };

  let trips: AdventureLogTrip[] = [];
  let unavailable = false;

  try {
    trips = await listTrips({ limit: 100 });
  } catch (cause) {
    if (cause instanceof AdventureLogUnavailableError) {
      unavailable = true;
    } else {
      throw cause;
    }
  }

  const checklistByTrip = new Map<string, ChecklistProgress | null>();
  if (!unavailable) {
    // One detail call per trip is deliberate: this is a low-traffic admin
    // page and AdventureLog is local.
    const entries = await Promise.allSettled(
      trips.map((trip) => getChecklistProgress(trip.id)),
    );
    trips.forEach((trip, index) => {
      const entry = entries[index];
      checklistByTrip.set(
        trip.id,
        entry && entry.status === "fulfilled" ? entry.value : null,
      );
    });
  }

  let publishedTrips: PublishedTrip[] = [];
  let postOptions: TravelPostOption[] = [];
  let travelLinks: TravelLinkWithPost[] = [];

  try {
    [publishedTrips, postOptions, travelLinks] = await Promise.all([
      listPublishedTrips(),
      listTravelPostOptions(),
      listTravelLinksWithPosts(),
    ]);
  } catch (cause) {
    console.error("[admin travel] Failed to load publishing data", cause);
  }

  const publishedByCollection = new Map(
    publishedTrips.map((trip) => [trip.collectionId, trip]),
  );
  const linkByCollection = new Map(
    travelLinks
      .filter((link) => link.targetType === "trip")
      .map((link) => [link.targetId, link]),
  );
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
              Admin
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--text-primary)]">
              Travel
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
              Plan trips in the day-by-day planner, then publish the ones that
              should be public. AdventureLog stays the private backend.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
              href={ADVENTURELOG_PUBLIC_URL}
              rel="noopener noreferrer"
              target="_blank"
            >
              Open AdventureLog ↗
            </a>
            <Link
              className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
              href="/admin"
            >
              ← Dashboard
            </Link>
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
          <div className="space-y-6">
            <div
              className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 text-sm text-[var(--text-secondary)]"
              role="status"
            >
              AdventureLog is temporarily unavailable, so trips cannot be
              listed. Publishing controls for already-published trips still work
              below.
            </div>
            {publishedTrips.length > 0 ? (
              <ul className="space-y-2 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6">
                {publishedTrips.map((trip) => (
                  <li
                    key={trip.id}
                    className="flex flex-wrap items-center justify-between gap-3 text-sm"
                  >
                    <Link className="underline" href={`/trips/${trip.slug}`}>
                      /trips/{trip.slug}
                    </Link>
                    <form action={unpublishTripAction}>
                      <input
                        name="collectionId"
                        type="hidden"
                        value={trip.collectionId}
                      />
                      <input name="name" type="hidden" value={trip.slug} />
                      <button
                        className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
                        type="submit"
                      >
                        Unpublish
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : (
          <div className="space-y-8">
            <div className="overflow-x-auto rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xl">
              <table className="w-full min-w-[52rem] text-left text-sm">
                <caption className="sr-only">
                  AdventureLog trips with dates, checklist progress, publishing
                  state and linked post
                </caption>
                <thead className="border-b border-[var(--border)] text-xs uppercase tracking-wide text-[var(--text-secondary)]">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Trip</th>
                    <th className="px-4 py-3 font-semibold">Dates</th>
                    <th className="px-4 py-3 font-semibold">Checklist</th>
                    <th className="px-4 py-3 font-semibold">Published</th>
                    <th className="px-4 py-3 font-semibold">Linked post</th>
                    <th className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {trips.map((trip) => {
                    const published = publishedByCollection.get(trip.id);
                    return (
                      <tr
                        key={trip.id}
                        className="border-b border-[var(--border)] align-top last:border-b-0"
                      >
                        <td className="px-4 py-3">
                          <Link
                            className="font-semibold text-[var(--text-primary)] underline-offset-2 hover:underline"
                            href={`/admin/travel/${trip.id}`}
                          >
                            {trip.name}
                          </Link>
                          {trip.status ? (
                            <p className="text-xs text-[var(--text-secondary)]">
                              {trip.status}
                            </p>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-[var(--text-secondary)]">
                          {formatTripRange(trip)}
                          {trip.dayCount ? ` · ${trip.dayCount} days` : ""}
                        </td>
                        <td className="px-4 py-3">
                          <ChecklistCell
                            progress={checklistByTrip.get(trip.id) ?? null}
                          />
                        </td>
                        <td className="px-4 py-3">
                          {published ? (
                            <Link
                              className="underline"
                              href={`/trips/${published.slug}`}
                            >
                              /trips/{published.slug}
                            </Link>
                          ) : (
                            <span className="text-[var(--text-secondary)]">
                              Not published
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <LinkedPostCell
                            link={linkByCollection.get(trip.id)}
                          />
                        </td>
                        <td className="px-4 py-3">
                          <PublishControl trip={trip} published={published} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {trips.length === 0 ? (
                <p className="px-4 py-6 text-sm text-[var(--text-secondary)]">
                  No trips yet. Create one in AdventureLog and it will appear
                  here.
                </p>
              ) : null}
            </div>

            {postOptions.length > 0 && trips.length > 0 ? (
              <section className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl">
                <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                  Link a trip to a post
                </h2>
                <p className="mt-2 max-w-2xl text-sm text-[var(--text-secondary)]">
                  The linked trip card appears under the post; unlink it from
                  the table above.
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
                      {trips.map((trip) => (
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
          </div>
        )}
      </section>
    </main>
  );
}
