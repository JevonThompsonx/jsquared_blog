"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/**
 * Reads the preview token from the URL fragment (which the server never sees),
 * exchanges it for a short-lived HttpOnly cookie, then removes it from the URL.
 */
export function PreviewTokenExchange({ postId }: { postId: string }) {
  const router = useRouter();

  useEffect(() => {
    const match = /^#token=(.+)$/.exec(window.location.hash);
    if (!match) {
      return;
    }

    let token: string;
    try {
      token = decodeURIComponent(match[1]);
    } catch {
      return;
    }

    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch(
          `/api/preview/${encodeURIComponent(postId)}`,
          {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ token }),
          },
        );

        if (!response.ok || cancelled) {
          return;
        }

        const url = new URL(window.location.href);
        url.hash = "";
        window.history.replaceState(null, "", `${url.pathname}${url.search}`);
        router.refresh();
      } catch {
        // Keep the fragment so the visitor can retry by reloading.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [postId, router]);

  return null;
}
