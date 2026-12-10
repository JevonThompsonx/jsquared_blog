import { existsSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import manifest from "@/app/manifest";

describe("PWA manifest", () => {
  const m = manifest();

  it("exposes a short_name and full name", () => {
    expect(m.name).toBeTruthy();
    expect(m.short_name).toBeTruthy();
    expect(m.name?.length ?? 0).toBeGreaterThanOrEqual(
      (m.short_name?.length ?? 0) - 2,
    );
  });

  it("includes the W3C standard lang field set to English", () => {
    expect(m.lang).toBe("en");
  });

  it("exposes the standard travel/lifestyle PWA categories", () => {
    expect(m.categories).toEqual(
      expect.arrayContaining(["travel", "blog", "lifestyle"]),
    );
    expect(m.categories?.length).toBeGreaterThanOrEqual(3);
  });

  it("declares at least one icon for install", () => {
    expect(Array.isArray(m.icons)).toBe(true);
    expect(m.icons?.length).toBeGreaterThan(0);
    const icon = m.icons?.[0];
    expect(icon?.src).toBeTruthy();
    expect(icon?.sizes).toBeTruthy();
  });

  it("declares the PWA display mode and start URL", () => {
    expect(m.start_url).toBe("/");
    expect(["standalone", "fullscreen", "minimal-ui"]).toContain(m.display);
  });

  it("only declares screenshots that actually ship (no 404s)", () => {
    // Screenshots are optional; when present every entry must resolve to a
    // real file under public/ or browsers log 404s and the PWA audit fails.
    for (const shot of m.screenshots ?? []) {
      expect(shot.src).toBeTruthy();
      expect(shot.sizes).toBeTruthy();
      const relative = shot.src.replace(/^\//, "");
      expect(existsSync(join(process.cwd(), "public", relative))).toBe(true);
    }
  });

  it("keeps the existing theme + background colors", () => {
    expect(m.theme_color).toBeTruthy();
    expect(m.background_color).toBeTruthy();
  });
});
