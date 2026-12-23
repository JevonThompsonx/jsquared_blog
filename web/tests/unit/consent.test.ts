import { describe, expect, it } from "vitest";

import {
  ACCEPT_ALL,
  CONSENT_MAX_AGE_MS,
  createConsentRecord,
  parseConsentRecord,
} from "@/lib/consent";

const NOW = Date.parse("2026-12-23T00:00:00.000Z");
const stored = (overrides: Record<string, unknown> = {}) =>
  JSON.stringify({ ...createConsentRecord(ACCEPT_ALL, NOW), ...overrides });

describe("parseConsentRecord", () => {
  it("round-trips a saved choice", () => {
    expect(parseConsentRecord(stored(), NOW)).toEqual(
      createConsentRecord(ACCEPT_ALL, NOW),
    );
  });

  it("asks again when nothing usable is stored", () => {
    for (const raw of [null, "", "{", "null", "[]", '"yes"']) {
      expect(parseConsentRecord(raw, NOW)).toBeNull();
    }
  });

  it("asks again after a version change, expiry, or a bad date", () => {
    expect(parseConsentRecord(stored({ version: 0 }), NOW)).toBeNull();
    expect(parseConsentRecord(stored({ decidedAt: "soon" }), NOW)).toBeNull();
    expect(parseConsentRecord(stored(), NOW - 1)).toBeNull();
    expect(
      parseConsentRecord(stored(), NOW + CONSENT_MAX_AGE_MS - 1),
    ).not.toBeNull();
    expect(parseConsentRecord(stored(), NOW + CONSENT_MAX_AGE_MS)).toBeNull();
  });

  it("grants only an explicit true", () => {
    expect(
      parseConsentRecord(stored({ analytics: "true", embeds: 1 }), NOW),
    ).toMatchObject({
      analytics: false,
      errorMonitoring: true,
      embeds: false,
    });
  });
});
