// @vitest-environment jsdom

import ReactDOMClient from "react-dom/client";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/travel/offline-cache", () => ({
  saveCachedTrip: vi.fn().mockResolvedValue(undefined),
}));

import { TripOfflineBanner } from "@/components/blog/trip-offline-banner";
import { saveCachedTrip } from "@/lib/travel/offline-cache";
import type { TripDisplay } from "@/lib/travel/display";

const TRIP: TripDisplay = {
  id: "trip-1",
  name: "Big Sur",
  description: null,
  startDate: null,
  endDate: null,
  dayCount: null,
  status: null,
  days: [],
  notes: [],
  checklists: [],
  lodging: [],
  transport: [],
};

const FETCHED_AT = "2026-12-14T18:00:00.000Z";

describe("TripOfflineBanner", () => {
  const originalNavigator = window.navigator;
  const originalLocation = window.location;

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "navigator", {
      configurable: true,
      value: { ...originalNavigator, onLine: true },
    });
  });

  afterEach(() => {
    document.body.innerHTML = "";
    Object.defineProperty(window, "navigator", {
      configurable: true,
      value: originalNavigator,
    });
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("caches the trip snapshot when mounted online and offers refresh", async () => {
    const reload = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, reload },
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = ReactDOMClient.createRoot(container);
    await act(async () => {
      root.render(
        <TripOfflineBanner
          fetchedAt={FETCHED_AT}
          slug="big-sur-abc12345"
          trip={TRIP}
        />,
      );
    });

    expect(saveCachedTrip).toHaveBeenCalledWith({
      slug: "big-sur-abc12345",
      collectionId: "trip-1",
      fetchedAt: FETCHED_AT,
      trip: TRIP,
    });
    const button = container.querySelector("button");
    expect(button?.textContent).toContain("Refresh");
    await act(async () => {
      button?.click();
    });
    expect(reload).toHaveBeenCalled();

    root.unmount();
  });

  it("shows a staleness banner with fetchedAt and no refresh when offline", async () => {
    Object.defineProperty(window, "navigator", {
      configurable: true,
      value: { ...originalNavigator, onLine: false },
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = ReactDOMClient.createRoot(container);
    await act(async () => {
      root.render(
        <TripOfflineBanner
          fetchedAt={FETCHED_AT}
          slug="big-sur-abc12345"
          trip={TRIP}
        />,
      );
    });

    expect(container.textContent).toContain("Offline");
    expect(container.textContent).toContain(FETCHED_AT);
    expect(container.querySelector("button")).toBeNull();

    root.unmount();
  });
});
