"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import {
  ACCEPT_ALL,
  REJECT_ALL,
  type ConsentCategory,
  type ConsentChoices,
} from "@/lib/consent";
import {
  closeConsentSettings,
  saveConsent,
  useConsentState,
} from "@/lib/consent-store";

const CATEGORY_COPY: ReadonlyArray<{
  id: ConsentCategory;
  label: string;
  description: string;
}> = [
  {
    id: "analytics",
    label: "Analytics",
    description: "Cookieless page counts from Plausible.",
  },
  {
    id: "errorMonitoring",
    label: "Error monitoring",
    description: "Crash reports from your browser, sent to Sentry.",
  },
  {
    id: "embeds",
    label: "Maps and media",
    description:
      "Load Stadia maps, Spotify, YouTube, and Vimeo without asking each time.",
  },
];

// Accept and reject share one style on purpose: neither choice is nudged.
const buttonClass =
  "inline-flex min-h-11 flex-1 items-center justify-center rounded-full border border-[var(--primary)] bg-[var(--card-bg)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] sm:flex-none";

function ConsentPanel({
  initialChoices,
  reopened,
}: {
  initialChoices: ConsentChoices;
  reopened: boolean;
}) {
  const [managing, setManaging] = useState(reopened);
  const [choices, setChoices] = useState(initialChoices);
  const headingRef = useRef<HTMLHeadingElement>(null);

  // Only a reader who asked for the settings gets focus moved. The first-visit
  // banner must not interrupt reading.
  useEffect(() => {
    if (reopened) headingRef.current?.focus();
  }, [reopened]);

  return (
    <section
      aria-labelledby="consent-heading"
      className="consent-banner fixed inset-x-3 bottom-3 z-[60] mx-auto max-h-[80dvh] max-w-2xl overflow-y-auto rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4 text-[var(--text-primary)] shadow-2xl sm:p-5"
      data-print-hide
      data-testid="consent-banner"
    >
      <h2
        className="text-base font-bold focus:outline-none"
        id="consent-heading"
        ref={headingRef}
        tabIndex={-1}
      >
        Your privacy choices
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">
        Reading works without any of these. With your OK we also use a few
        outside services. See the{" "}
        <Link
          className="font-semibold text-[var(--accent)] underline"
          href="/privacy"
        >
          privacy policy
        </Link>
        .
      </p>

      {managing ? (
        <fieldset className="mt-3 space-y-1">
          <legend className="sr-only">Optional services</legend>
          {CATEGORY_COPY.map((category) => (
            <label
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg py-1.5"
              key={category.id}
            >
              <input
                checked={choices[category.id]}
                className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--primary)]"
                name={category.id}
                onChange={(event) =>
                  setChoices({
                    ...choices,
                    [category.id]: event.target.checked,
                  })
                }
                type="checkbox"
              />
              <span className="text-sm">
                <span className="font-semibold">{category.label}</span>
                <span className="block text-[var(--text-secondary)]">
                  {category.description}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
      ) : null}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          className={buttonClass}
          onClick={() => saveConsent(ACCEPT_ALL)}
          type="button"
        >
          Accept all
        </button>
        <button
          className={buttonClass}
          onClick={() => saveConsent(REJECT_ALL)}
          type="button"
        >
          Reject all
        </button>
        {managing ? (
          <button
            className={buttonClass}
            onClick={() => saveConsent(choices)}
            type="button"
          >
            Save choices
          </button>
        ) : (
          <button
            className={buttonClass}
            onClick={() => setManaging(true)}
            type="button"
          >
            Choose
          </button>
        )}
        {reopened ? (
          <button
            className={buttonClass}
            onClick={closeConsentSettings}
            type="button"
          >
            Close
          </button>
        ) : null}
      </div>
    </section>
  );
}

export function ConsentBanner() {
  const { ready, record, settingsOpen } = useConsentState();

  if (!ready || (record && !settingsOpen)) return null;

  return (
    <ConsentPanel
      initialChoices={record ?? REJECT_ALL}
      key={settingsOpen ? "settings" : "first-visit"}
      reopened={settingsOpen}
    />
  );
}
