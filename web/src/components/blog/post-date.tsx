"use client";

import { useState } from "react";
import { formatRelativeDate, formatSeasonYear } from "@/lib/utils";

const STORAGE_KEY = "j2_date_format";

function readStoredFormat(): "absolute" | "relative" {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "relative"
      ? "relative"
      : "absolute";
  } catch {
    // Blocked storage falls back to the default format.
    return "absolute";
  }
}

function storeFormat(value: "absolute" | "relative"): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // The toggle still works for this render when storage is blocked.
  }
}

export function PostDate({
  dateString,
  className,
  interactive = true,
}: {
  dateString: string;
  className?: string;
  /** Set false when rendered inside a link/card to avoid nested interactive elements. */
  interactive?: boolean;
}) {
  const [format, setFormat] = useState<"absolute" | "relative">(() => {
    if (typeof window === "undefined") {
      return "absolute";
    }

    return readStoredFormat();
  });

  function toggle(event: React.MouseEvent<HTMLButtonElement>) {
    event.preventDefault();
    event.stopPropagation();
    const next = format === "absolute" ? "relative" : "absolute";
    setFormat(next);
    storeFormat(next);
  }

  if (!interactive) {
    return (
      <span className={className}>
        <time dateTime={dateString} suppressHydrationWarning>
          {formatSeasonYear(dateString)}
        </time>
      </span>
    );
  }

  const label =
    format === "relative"
      ? formatRelativeDate(dateString)
      : formatSeasonYear(dateString);

  return (
    <button
      className={`min-h-6 cursor-pointer rounded-sm transition-colors hover:text-[var(--accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] ${className ?? ""}`}
      onClick={toggle}
      title={
        format === "relative"
          ? "Click for season and year"
          : "Click for time ago"
      }
      type="button"
    >
      <time dateTime={dateString} suppressHydrationWarning>
        {label}
      </time>
    </button>
  );
}
