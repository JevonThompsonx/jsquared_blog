"use client";

import type { MouseEvent, ReactNode } from "react";

import { clearOfflineTripCache } from "@/lib/travel/offline-cache";

type LogoutLinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
};

export function LogoutLink({ href, className, children }: LogoutLinkProps) {
  async function handleClick(event: MouseEvent<HTMLAnchorElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    event.preventDefault();
    try {
      await clearOfflineTripCache();
    } catch {
      // Signing out must still work if IndexedDB is unavailable.
    }
    window.location.assign(href);
  }

  return (
    <a className={className} href={href} onClick={handleClick}>
      {children}
    </a>
  );
}
