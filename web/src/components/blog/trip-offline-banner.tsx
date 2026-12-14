"use client";

import { useEffect, useState } from "react";

import type { TripDisplay } from "@/lib/travel/display";
import { saveCachedTrip } from "@/lib/travel/offline-cache";

type TripOfflineBannerProps = {
  slug: string;
  trip: TripDisplay;
  fetchedAt: string;
};

export function TripOfflineBanner({
  slug,
  trip,
  fetchedAt,
}: TripOfflineBannerProps) {
  const [online, setOnline] = useState(true);

  useEffect(() => {
    void saveCachedTrip({
      slug,
      collectionId: trip.id,
      fetchedAt,
      trip,
    }).catch(() => {});

    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, [slug, trip, fetchedAt]);

  if (!online) {
    return (
      <div
        className="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-[var(--text-primary)]"
        role="status"
      >
        <p className="font-semibold">Offline — showing cached trip data.</p>
        <p className="mt-1 text-[var(--text-secondary)]">
          Fetched at <time dateTime={fetchedAt}>{fetchedAt}</time>. Reconnect
          and refresh to update.
        </p>
      </div>
    );
  }

  return (
    <div className="mb-6 flex items-center justify-end gap-3 text-sm">
      <span className="text-[var(--text-secondary)]">
        Saved on this device for offline reading.
      </span>
      <button
        className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
        onClick={() => window.location.reload()}
        type="button"
      >
        Refresh
      </button>
    </div>
  );
}
