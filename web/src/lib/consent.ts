/**
 * Consent record for optional third-party requests (decision memo:
 * docs/decisions/2026-12-13-consent-banner.md). Pure parsing only, so it can be
 * tested without a browser. No record means nothing optional is allowed.
 */
export const CONSENT_STORAGE_KEY = "j2_consent";
export const CONSENT_VERSION = 1;
/** Re-ask after six months. */
export const CONSENT_MAX_AGE_MS = 183 * 24 * 60 * 60 * 1000;

export const CONSENT_CATEGORIES = [
  "analytics",
  "errorMonitoring",
  "embeds",
] as const;

export type ConsentCategory = (typeof CONSENT_CATEGORIES)[number];
export type ConsentChoices = Record<ConsentCategory, boolean>;
export type ConsentRecord = ConsentChoices & {
  version: typeof CONSENT_VERSION;
  decidedAt: string;
};

export const REJECT_ALL: ConsentChoices = {
  analytics: false,
  errorMonitoring: false,
  embeds: false,
};

export const ACCEPT_ALL: ConsentChoices = {
  analytics: true,
  errorMonitoring: true,
  embeds: true,
};

/** Returns a valid, unexpired record, or null when the reader must be asked. */
export function parseConsentRecord(
  raw: string | null,
  now: number = Date.now(),
): ConsentRecord | null {
  if (!raw) return null;

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return null;
  }

  if (typeof value !== "object" || value === null) return null;
  const record = value as Record<string, unknown>;
  if (record.version !== CONSENT_VERSION) return null;
  if (typeof record.decidedAt !== "string") return null;

  const age = now - Date.parse(record.decidedAt);
  // NaN and future dates fail this check too.
  if (!(age >= 0 && age < CONSENT_MAX_AGE_MS)) return null;

  return {
    version: CONSENT_VERSION,
    decidedAt: record.decidedAt,
    analytics: record.analytics === true,
    errorMonitoring: record.errorMonitoring === true,
    embeds: record.embeds === true,
  };
}

export function createConsentRecord(
  choices: ConsentChoices,
  now: number = Date.now(),
): ConsentRecord {
  return {
    version: CONSENT_VERSION,
    decidedAt: new Date(now).toISOString(),
    analytics: choices.analytics,
    errorMonitoring: choices.errorMonitoring,
    embeds: choices.embeds,
  };
}
