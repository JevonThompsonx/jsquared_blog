"use client";

import { useSyncExternalStore } from "react";

import {
  CONSENT_CATEGORIES,
  CONSENT_STORAGE_KEY,
  createConsentRecord,
  parseConsentRecord,
  type ConsentCategory,
  type ConsentChoices,
  type ConsentRecord,
} from "@/lib/consent";

export type ConsentState = {
  /** False on the server and during hydration, when no choice is known yet. */
  ready: boolean;
  record: ConsentRecord | null;
  settingsOpen: boolean;
};

const SERVER_STATE: ConsentState = {
  ready: false,
  record: null,
  settingsOpen: false,
};

let state: ConsentState | null = null;
const listeners = new Set<() => void>();

function readRecord(): ConsentRecord | null {
  try {
    return parseConsentRecord(window.localStorage.getItem(CONSENT_STORAGE_KEY));
  } catch {
    // Blocked storage: treat as undecided, which grants nothing.
    return null;
  }
}

export function getConsentState(): ConsentState {
  state ??= { ready: true, record: readRecord(), settingsOpen: false };
  return state;
}

function setState(next: ConsentState): void {
  state = next;
  listeners.forEach((listener) => listener());
}

function handleStorage(event: StorageEvent): void {
  if (event.key === CONSENT_STORAGE_KEY || event.key === null) {
    setState({ ...getConsentState(), record: readRecord() });
  }
}

export function subscribeToConsent(listener: () => void): () => void {
  if (listeners.size === 0) window.addEventListener("storage", handleStorage);
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) {
      window.removeEventListener("storage", handleStorage);
    }
  };
}

export function hasConsent(category: ConsentCategory): boolean {
  return getConsentState().record?.[category] === true;
}

export function openConsentSettings(): void {
  setState({ ...getConsentState(), settingsOpen: true });
}

export function closeConsentSettings(): void {
  setState({ ...getConsentState(), settingsOpen: false });
}

export function saveConsent(choices: ConsentChoices): void {
  const previous = getConsentState().record;
  const record = createConsentRecord(choices);
  let stored = true;

  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // Blocked storage: the choice still applies until the page is closed.
    stored = false;
  }

  setState({ ready: true, record, settingsOpen: false });

  // A script that already ran cannot be unloaded, so withdrawing consent
  // reloads the page without it.
  const withdrawn = CONSENT_CATEGORIES.some(
    (category) => previous?.[category] && !record[category],
  );
  if (withdrawn && stored) window.location.reload();
}

export function useConsentState(): ConsentState {
  return useSyncExternalStore(
    subscribeToConsent,
    getConsentState,
    () => SERVER_STATE,
  );
}

export function useConsent(category: ConsentCategory): boolean {
  return useConsentState().record?.[category] === true;
}

/** Test hook: forget the cached state so the next read hits storage again. */
export function resetConsentStoreForTests(): void {
  state = null;
}
