import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { describe, expect, it, vi } from "vitest";

import { isServiceWorkerCacheablePath } from "@/lib/pwa-cache";

const SW_SOURCE = fs.readFileSync(
  path.resolve(process.cwd(), "public/sw.js"),
  "utf8",
);

function loadServiceWorker(options?: {
  fetchImpl?: (input: RequestInfo | URL) => Promise<Response>;
  cacheEntries?: Map<string, Response>;
}) {
  const listeners = new Map<string, (event: unknown) => void>();
  const put = vi.fn().mockResolvedValue(undefined);
  const cache = {
    put,
    match: vi.fn(
      async (request: RequestInfo | URL) =>
        options?.cacheEntries?.get(
          typeof request === "string" ? request : String(request),
        ) ?? null,
    ),
  } as {
    put: typeof put;
    match: ReturnType<typeof vi.fn>;
  };
  const caches = {
    open: vi.fn().mockResolvedValue(cache),
    match: vi.fn(
      async (request: RequestInfo | URL) =>
        options?.cacheEntries?.get(
          typeof request === "string" ? request : String(request),
        ) ?? null,
    ),
    keys: vi.fn().mockResolvedValue([]),
    delete: vi.fn().mockResolvedValue(true),
  };
  const fetchMock =
    options?.fetchImpl ?? vi.fn().mockResolvedValue(new Response("ok"));
  const context = {
    self: {
      location: { origin: "https://example.test" },
      addEventListener: (type: string, listener: (event: unknown) => void) => {
        listeners.set(type, listener);
      },
      skipWaiting: vi.fn(),
      clients: { claim: vi.fn() },
    },
    caches,
    fetch: fetchMock,
    Response,
    URL,
    console,
  };
  vm.runInNewContext(SW_SOURCE, context, { filename: "sw.js" });
  return { listeners, cache, caches, fetchMock, put };
}

function navigationEvent(pathname: string) {
  let responded: Promise<Response> | undefined;
  let waited: Promise<unknown> | undefined;
  const event = {
    request: {
      url: `https://example.test${pathname}`,
      method: "GET",
      mode: "navigate",
    },
    respondWith: (promise: Promise<Response>) => {
      responded = Promise.resolve(promise);
    },
    waitUntil: (promise: Promise<unknown>) => {
      waited = promise;
    },
  };
  return {
    event,
    getResponded: () => responded,
    getWaited: () => waited,
  };
}

describe("service worker asset caching", () => {
  it("does not cache Next.js static chunks", () => {
    expect(isServiceWorkerCacheablePath("/_next/static/chunks/app.js")).toBe(
      false,
    );
    expect(
      isServiceWorkerCacheablePath(
        "/_next/static/chunks/[turbopack]_browser_dev_hmr-client.js",
      ),
    ).toBe(false);
  });

  it("continues caching non-Next static assets", () => {
    expect(isServiceWorkerCacheablePath("/icons/icon-512.png")).toBe(true);
    expect(isServiceWorkerCacheablePath("/styles/app.css")).toBe(true);
  });
});

describe("service worker offline rules", () => {
  it("leaves /admin and /api completely untouched", async () => {
    const { listeners } = loadServiceWorker();

    for (const pathname of ["/admin/travel", "/api/auth/logout"]) {
      const nav = navigationEvent(pathname);
      listeners.get("fetch")?.(nav.event);
      expect(nav.getResponded()).toBeUndefined();
    }
  });

  it("never stores trip or travel HTML in the HTTP cache", async () => {
    const fetchMock = vi.fn().mockImplementation(
      async () =>
        new Response("<html>trip</html>", {
          headers: { "cache-control": "public, max-age=0" },
        }),
    );
    const { listeners, put } = loadServiceWorker({ fetchImpl: fetchMock });

    for (const pathname of ["/trips/big-sur-abc12345", "/travel"]) {
      const nav = navigationEvent(pathname);
      listeners.get("fetch")?.(nav.event);
      const response = await nav.getResponded();
      expect(await response?.text()).toContain("trip");
    }

    expect(put).not.toHaveBeenCalled();
  });

  it("serves the cached offline shell when a trip navigation fails offline", async () => {
    const offlineShell = new Response("<html>offline shell</html>", {
      headers: { "content-type": "text/html" },
    });
    const { listeners } = loadServiceWorker({
      fetchImpl: vi.fn().mockRejectedValue(new Error("offline")),
      cacheEntries: new Map([["/offline.html", offlineShell]]),
    });
    const nav = navigationEvent("/trips/big-sur-abc12345");

    listeners.get("fetch")?.(nav.event);
    const response = await nav.getResponded();

    expect(await response?.text()).toContain("offline shell");
  });

  it("precaches the offline shell and its assets", async () => {
    const fetchMock = vi.fn().mockImplementation(
      async () =>
        new Response("asset", {
          headers: { "cache-control": "public, max-age=0" },
        }),
    );
    const { listeners, put } = loadServiceWorker({ fetchImpl: fetchMock });
    const waited: Promise<unknown>[] = [];

    listeners.get("install")?.({
      waitUntil: (promise: Promise<unknown>) => waited.push(promise),
    });
    await Promise.all(waited);

    const fetched = fetchMock.mock.calls.map(
      (call) => (call as unknown as [RequestInfo | URL])[0],
    );
    expect(fetched).toEqual(
      expect.arrayContaining([
        "/",
        "/offline.html",
        "/offline.js",
        "/offline.css",
      ]),
    );
    expect(put).toHaveBeenCalled();
  });
});
