"use client";

import { useState } from "react";

import { useConsent } from "@/lib/consent-store";

type EmbedFrameProps = {
  allow?: string;
  height: number;
  provider: string;
  src: string;
  title: string;
};

/**
 * Third-party iframe that contacts its host only after a click, or straight
 * away for readers who allowed maps and media.
 */
export function EmbedFrame({
  allow,
  height,
  provider,
  src,
  title,
}: EmbedFrameProps) {
  const allowed = useConsent("embeds");
  const [clicked, setClicked] = useState(false);

  if (allowed || clicked) {
    return (
      <iframe
        allow={allow}
        className="w-full rounded-xl"
        height={height}
        loading="lazy"
        src={src}
        title={title}
      />
    );
  }

  return (
    <div
      className="flex flex-col items-center justify-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-4 text-center"
      style={{ minHeight: height }}
    >
      <button
        className="inline-flex min-h-11 items-center rounded-full bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-[var(--on-primary)]"
        onClick={() => setClicked(true)}
        type="button"
      >
        Load {provider} player
      </button>
      <p className="text-xs text-[var(--text-secondary)]">
        {provider} receives your IP address and may set cookies.
      </p>
    </div>
  );
}
