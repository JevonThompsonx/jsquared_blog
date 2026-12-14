import Link from "next/link";
import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/layout/site-header";
import {
  AdventureLogUnavailableError,
  getRecommendations,
  getTripDetail,
  searchPlaces,
  type PlaceSearchResult,
  type RecommendedPlace,
  type TripDetail,
} from "@/lib/adventurelog/client";
import { requireAdminSession } from "@/lib/auth/session";

import {
  AddStopPanel,
  ChecklistsPanel,
  DayPlan,
  LodgingPanel,
  NotesPanel,
  RecommendationsPanel,
  TransportPanel,
} from "./planner-ui";

const ADVENTURELOG_PUBLIC_URL = "https://travel.jsquaredadventures.com";

const ERROR_MESSAGES: Record<string, string> = {
  "invalid-stop": "That stop was missing a name or coordinates. Search again.",
  "invalid-move": "That move was not valid.",
  "invalid-delete": "That stop could not be removed.",
  "invalid-times": "Those times were not valid.",
  "invalid-day": "That day could not be created.",
  "invalid-note": "That note was not valid.",
  "invalid-checklist": "That checklist change was not valid.",
  "invalid-lodging": "That lodging entry was not valid.",
  "invalid-transport": "That transport entry was not valid.",
  unavailable: "AdventureLog did not answer. Try again in a moment.",
};

type PlannerPageProps = {
  params: Promise<{ collectionId: string }>;
  searchParams: Promise<{
    q?: string;
    error?: string;
    day?: string;
    category?: string;
  }>;
};

function formatRange(start: string | null, end: string | null): string {
  if (!start) return "No dates yet";
  if (!end || end === start) return start;
  return `${start} → ${end}`;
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
  const { q, error, day, category } = await searchParams;
  const query = q?.trim() ?? "";
  const selectedDayIndex = day ? Number.parseInt(day, 10) : null;
  const selectedCategory = category?.trim() ?? "";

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

  let recommendations: RecommendedPlace[] = [];
  let recommendFailed = false;
  let hasCoordinates = false;

  if (
    trip &&
    selectedDayIndex !== null &&
    Number.isInteger(selectedDayIndex) &&
    selectedCategory
  ) {
    const selectedDay = trip.days.find(
      (entry) => entry.index === selectedDayIndex,
    );
    const locationIds = new Set(trip.locations.map((entry) => entry.id));
    const dayLocationId = selectedDay?.items.find(
      (item) =>
        item.contentType === "location" && locationIds.has(item.objectId),
    )?.objectId;

    const point =
      trip.locations.find((entry) => entry.id === dayLocationId) ??
      trip.locations.find(
        (entry) => entry.latitude !== null && entry.longitude !== null,
      );

    if (point && point.latitude !== null && point.longitude !== null) {
      hasCoordinates = true;
      try {
        recommendations = await getRecommendations({
          category: selectedCategory,
          latitude: point.latitude,
          longitude: point.longitude,
          limit: 8,
        });
      } catch (cause) {
        if (cause instanceof AdventureLogUnavailableError) {
          recommendFailed = true;
        } else {
          throw cause;
        }
      }
    }
  } else if (trip) {
    hasCoordinates = trip.locations.some(
      (entry) => entry.latitude !== null && entry.longitude !== null,
    );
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
            <div className="space-y-6">
              <DayPlan
                collectionId={collectionId}
                dayCount={trip.dayCount}
                days={trip.days}
              />
              <NotesPanel collectionId={collectionId} notes={trip.notes} />
              <ChecklistsPanel
                collectionId={collectionId}
                checklists={trip.checklists}
              />
              <LodgingPanel
                collectionId={collectionId}
                lodging={trip.lodging}
              />
              <TransportPanel
                collectionId={collectionId}
                transport={trip.transport}
              />
            </div>
            <div className="space-y-6">
              <AddStopPanel
                collectionId={collectionId}
                days={trip.days}
                query={query}
                results={searchResults}
                searchFailed={searchFailed}
              />
              <RecommendationsPanel
                category={selectedCategory}
                collectionId={collectionId}
                dayIndex={
                  selectedDayIndex !== null &&
                  Number.isInteger(selectedDayIndex)
                    ? selectedDayIndex
                    : null
                }
                days={trip.days}
                failed={recommendFailed}
                hasCoordinates={hasCoordinates}
                recommendations={recommendations}
              />
            </div>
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
