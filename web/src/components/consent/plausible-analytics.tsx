"use client";

import Script from "next/script";

import { useConsent } from "@/lib/consent-store";

export function PlausibleAnalytics({ domain }: { domain: string }) {
  if (!useConsent("analytics")) return null;

  return (
    <Script
      data-api="https://plausible.io/api/event"
      data-domain={domain}
      defer
      src="https://plausible.io/js/script.js"
      strategy="afterInteractive"
    />
  );
}
