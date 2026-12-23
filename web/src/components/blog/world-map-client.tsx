"use client";

import nextDynamic from "next/dynamic";
import { useEffect, useRef, useState, type ComponentProps } from "react";

import { useConsent } from "@/lib/consent-store";
import { WorldMap as WorldMapType } from "@/components/blog/world-map";

type WorldMapProps = ComponentProps<typeof WorldMapType>;

// MapLibre (~700KB) is code-split off the public route's initial JS.
// This wrapper lives in a Client Component because `next/dynamic` with
// `ssr: false` is illegal in a Server Component (Turbopack error).
const WorldMap = nextDynamic(
  () => import("@/components/blog/world-map").then((mod) => mod.WorldMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[560px] items-center justify-center rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] text-sm text-[var(--text-secondary)]">
        Loading map…
      </div>
    ),
  },
);

/**
 * Loads MapLibre and the Stadia tiles after an explicit click. Readers who
 * allowed maps and media get it as soon as it scrolls into view, except on
 * touch devices, where initialization must not compete with hydration.
 */
export function WorldMapClient(props: WorldMapProps) {
  const mapsAllowed = useConsent("embeds");
  const [shouldLoad, setShouldLoad] = useState(false);
  const placeholderRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (shouldLoad || !mapsAllowed) return;

    // Touch devices wait for the button below.
    if (window.matchMedia("(pointer: coarse)").matches) return;

    const element = placeholderRef.current;
    if (!element || typeof IntersectionObserver === "undefined") {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "300px" },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [mapsAllowed, shouldLoad]);

  if (shouldLoad) {
    return <WorldMap {...props} />;
  }

  return (
    <div
      className="flex h-[560px] flex-col items-center justify-center gap-4 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] px-6 text-center"
      ref={placeholderRef}
    >
      <p className="max-w-sm text-sm leading-6 text-[var(--text-secondary)]">
        The interactive map comes from Stadia Maps, which receives your IP
        address when it loads.
      </p>
      <button
        className="rounded-full bg-[var(--primary)] px-6 py-3 text-sm font-semibold text-[var(--on-primary)] transition-colors hover:bg-[var(--primary-light)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card-bg)]"
        onClick={() => setShouldLoad(true)}
        type="button"
      >
        Load map
      </button>
    </div>
  );
}
