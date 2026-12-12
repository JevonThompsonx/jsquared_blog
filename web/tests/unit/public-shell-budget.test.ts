import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { shouldEnableSessionReplay } from "@/lib/observability";

// T6.5 regression guard: the public shell must not eagerly pull in the
// Supabase client, the unused NextAuth SessionProvider or Sentry Session
// Replay. Bundle composition cannot be observed in jsdom, so this asserts the
// source-level shape of the deferral plus the replay decision function.

const ROOT = path.resolve(__dirname, "..", "..");

function readSource(relPath: string): string {
  const abs = path.join(ROOT, relPath);
  if (!existsSync(abs)) {
    throw new Error(`Expected source at ${abs} is missing - file moved?`);
  }
  return readFileSync(abs, "utf8");
}

const SUPABASE_CLIENT = "@/lib/supabase/client";

function staticSupabaseImport(source: string): RegExpMatchArray | null {
  return source.match(
    new RegExp(`^import[^;]*["']${SUPABASE_CLIENT}["']`, "m"),
  );
}

function dynamicSupabaseImport(source: string): boolean {
  return new RegExp(`import\\(\\s*["']${SUPABASE_CLIENT}["']\\s*\\)`).test(
    source,
  );
}

describe("public shell budget (T6.5)", () => {
  it("does not wrap the app in the unused NextAuth SessionProvider", () => {
    const source = readSource("src/components/providers/app-providers.tsx");

    expect(source).not.toMatch(/SessionProvider/);
  });

  for (const file of [
    "src/components/layout/site-header.tsx",
    "src/components/providers/user-theme-sync.tsx",
  ]) {
    it(`loads the Supabase client lazily in ${file}`, () => {
      const source = readSource(file);

      expect(staticSupabaseImport(source)).toBeNull();
      expect(dynamicSupabaseImport(source)).toBe(true);
    });
  }
});

describe("shouldEnableSessionReplay", () => {
  it("keeps Sentry Replay off the public shell", () => {
    expect(shouldEnableSessionReplay("/")).toBe(false);
    expect(shouldEnableSessionReplay("/posts/zion-sunrise")).toBe(false);
    expect(shouldEnableSessionReplay("/categories")).toBe(false);
    expect(shouldEnableSessionReplay("/map")).toBe(false);
  });

  it("enables Replay on authenticated surfaces", () => {
    expect(shouldEnableSessionReplay("/admin")).toBe(true);
    expect(shouldEnableSessionReplay("/admin/posts/1")).toBe(true);
    expect(shouldEnableSessionReplay("/account")).toBe(true);
    expect(shouldEnableSessionReplay("/account/settings")).toBe(true);
    expect(shouldEnableSessionReplay("/preview/abc")).toBe(true);
  });

  it("does not treat a lookalike prefix as an authenticated surface", () => {
    expect(shouldEnableSessionReplay("/administrator")).toBe(false);
    expect(shouldEnableSessionReplay("/accounting")).toBe(false);
    expect(shouldEnableSessionReplay("/previews")).toBe(false);
  });
});
