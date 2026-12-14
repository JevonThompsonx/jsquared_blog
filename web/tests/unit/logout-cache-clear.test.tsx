// @vitest-environment jsdom

import ReactDOMClient from "react-dom/client";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/travel/offline-cache", () => ({
  clearOfflineTripCache: vi.fn().mockResolvedValue(undefined),
}));

import { LogoutLink } from "@/components/auth/logout-link";
import { clearOfflineTripCache } from "@/lib/travel/offline-cache";

describe("LogoutLink", () => {
  const originalLocation = window.location;

  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: originalLocation,
    });
  });

  it("clears the offline cache before navigating to logout", async () => {
    const assign = vi.fn();
    Object.defineProperty(window, "location", {
      configurable: true,
      value: { ...originalLocation, assign },
    });

    const container = document.createElement("div");
    document.body.appendChild(container);
    const root = ReactDOMClient.createRoot(container);
    await act(async () => {
      root.render(<LogoutLink href="/api/auth/logout">Sign out</LogoutLink>);
    });

    const anchor = container.querySelector("a");
    expect(anchor?.getAttribute("href")).toBe("/api/auth/logout");

    await act(async () => {
      anchor?.dispatchEvent(
        new MouseEvent("click", { bubbles: true, cancelable: true }),
      );
    });

    expect(clearOfflineTripCache).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith("/api/auth/logout");

    root.unmount();
  });
});
