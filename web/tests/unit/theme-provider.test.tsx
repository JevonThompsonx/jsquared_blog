// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PostDate } from "@/components/blog/post-date";
import {
  NextThemeProvider,
  useNextTheme,
} from "@/components/theme/theme-provider";
import {
  DARK_LOOK_STORAGE_KEY,
  LIGHT_LOOK_STORAGE_KEY,
  MODE_STORAGE_KEY,
} from "@/lib/theme";

function createMemoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear: () => values.clear(),
    getItem: (key: string) => values.get(key) ?? null,
    key: (index: number) => Array.from(values.keys())[index] ?? null,
    removeItem: (key: string) => {
      values.delete(key);
    },
    setItem: (key: string, value: string) => {
      values.set(key, String(value));
    },
  };
}

function blockLocalStorage() {
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    get() {
      throw new DOMException("storage is blocked", "SecurityError");
    },
  });
}

function stubMatchMedia(matches: boolean) {
  const query = {
    matches,
    media: "(prefers-color-scheme: dark)",
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  };
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    value: vi.fn(() => query),
  });
  vi.stubGlobal("matchMedia", window.matchMedia);
}

function ThemeProbe() {
  const { mode, look, lightLook, darkLook } = useNextTheme();
  return (
    <span data-testid="probe">{`${mode}|${look}|${lightLook}|${darkLook}`}</span>
  );
}

function renderThemeProvider() {
  act(() => {
    root.render(
      <NextThemeProvider>
        <ThemeProbe />
      </NextThemeProvider>,
    );
  });
  return container.querySelector("[data-testid='probe']")?.textContent;
}

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const storage = createMemoryStorage();
  Object.defineProperty(window, "localStorage", {
    configurable: true,
    value: storage,
  });
  vi.stubGlobal("localStorage", storage);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => {
    root.unmount();
  });
  container.remove();
  vi.unstubAllGlobals();
});

describe("NextThemeProvider", () => {
  it("uses the system dark preference when nothing is stored", () => {
    stubMatchMedia(true);

    expect(renderThemeProvider()).toBe("dark|lichen|sage|lichen");
  });

  it("lets a stored preference win over the system preference", () => {
    stubMatchMedia(true);
    window.localStorage.setItem(MODE_STORAGE_KEY, "light");
    window.localStorage.setItem(LIGHT_LOOK_STORAGE_KEY, "lichen");
    window.localStorage.setItem(DARK_LOOK_STORAGE_KEY, "sage");

    expect(renderThemeProvider()).toBe("light|lichen|lichen|sage");
  });

  it("still renders when localStorage is blocked", () => {
    stubMatchMedia(false);
    blockLocalStorage();

    expect(renderThemeProvider()).toBe("light|sage|sage|lichen");
  });

  it("renders the saved cookie theme on the server with a nonced preset stylesheet", () => {
    const markup = renderToStaticMarkup(
      <NextThemeProvider
        initialPreference={{
          mode: "dark",
          lightLook: "sage",
          darkLook: "lichen",
        }}
        nonce="test-nonce"
      >
        <div>content</div>
      </NextThemeProvider>,
    );

    expect(markup).toContain('data-theme-mode="dark"');
    expect(markup).toContain('data-theme-look="lichen"');
    expect(markup).toContain('data-theme-preference=""');
    expect(markup).toContain('nonce="test-nonce"');
    expect(markup).toContain("@media (prefers-color-scheme: dark)");
    expect(markup).toContain(
      '.theme-root[data-theme-mode="dark"][data-theme-look="sage"]',
    );
    // No inline preset before hydration: the stylesheet decides first paint.
    expect(markup).not.toMatch(/class="theme-root[^"]*"[^>]*style=/);
  });
});

describe("PostDate", () => {
  it("renders when localStorage is blocked", () => {
    blockLocalStorage();

    act(() => {
      root.render(<PostDate dateString="2026-01-01T00:00:00.000Z" />);
    });

    expect(container.textContent).toBe("Winter 2026");
  });
});
