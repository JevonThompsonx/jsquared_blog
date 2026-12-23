import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

describe("maplibre worker", () => {
  it("matches the installed maplibre-gl build", () => {
    // The page loads the library from the bundle but the worker from public/.
    // Refresh it with:
    // cp node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs public/maplibre-worker.js
    const read = (path: string) =>
      readFileSync(join(process.cwd(), path), "utf8");

    expect(
      read("public/maplibre-worker.js") ===
        read("node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs"),
    ).toBe(true);
  });
});
