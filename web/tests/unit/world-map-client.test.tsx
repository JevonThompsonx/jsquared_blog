// @vitest-environment jsdom

import { act } from "react";
import type { ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/dynamic", () => ({
  default: () => () => <div data-testid="world-map" />,
}));

vi.mock("@/components/blog/world-map", () => ({
  WorldMap: () => null,
}));

import { resetConsentStoreForTests, saveConsent } from "@/lib/consent-store";
import { WorldMapClient } from "@/components/blog/world-map-client";

const props = {
  apiKey: "test-key",
  posts: [],
  wishlistPlaces: [],
} as unknown as ComponentProps<typeof WorldMapClient>;

class MockIntersectionObserver {
  static instances: MockIntersectionObserver[] = [];
  callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
    MockIntersectionObserver.instances.push(this);
  }

  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  trigger(isIntersecting: boolean) {
    this.callback(
      [{ isIntersecting } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver,
    );
  }
}

function stubPointer(coarse: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: coarse,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })),
  );
}

describe("WorldMapClient", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    MockIntersectionObserver.instances = [];
    vi.stubGlobal("IntersectionObserver", MockIntersectionObserver);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    window.localStorage.clear();
    resetConsentStoreForTests();
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
  });

  async function render() {
    await act(async () => {
      root.render(<WorldMapClient {...props} />);
    });
  }

  it("waits for a tap on touch devices instead of initializing the map", async () => {
    stubPointer(true);
    await render();

    expect(container.querySelector('[data-testid="world-map"]')).toBeNull();
    expect(MockIntersectionObserver.instances).toHaveLength(0);

    const button = [...container.querySelectorAll("button")].find((b) =>
      b.textContent?.includes("Load map"),
    );
    expect(button).toBeDefined();
    await act(async () => {
      button?.click();
    });

    expect(container.querySelector('[data-testid="world-map"]')).not.toBeNull();
  });

  it("does not contact the map host on scroll without consent", async () => {
    stubPointer(false);
    await render();

    expect(container.querySelector('[data-testid="world-map"]')).toBeNull();
    expect(MockIntersectionObserver.instances).toHaveLength(0);
  });

  it("loads the map on scroll once maps and media are allowed", async () => {
    stubPointer(false);
    saveConsent({ analytics: false, errorMonitoring: false, embeds: true });
    await render();

    expect(container.querySelector('[data-testid="world-map"]')).toBeNull();
    expect(MockIntersectionObserver.instances).toHaveLength(1);

    await act(async () => {
      MockIntersectionObserver.instances[0]?.trigger(true);
    });

    expect(container.querySelector('[data-testid="world-map"]')).not.toBeNull();
  });
});
