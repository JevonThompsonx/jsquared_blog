"use client";

import { openConsentSettings } from "@/lib/consent-store";

export function PrivacyChoicesButton({ className }: { className?: string }) {
  return (
    <button className={className} onClick={openConsentSettings} type="button">
      Privacy choices
    </button>
  );
}
