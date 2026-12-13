"use client";

import { useEffect, useState } from "react";

export type ClientAdminSession = {
  user: {
    id: string;
    role: "admin";
    email: string | null;
    name: string;
  };
} | null;

/** Runtime guard for `/api/auth/session`; keeps zod out of the public shell. */
function readAdminSession(value: unknown): ClientAdminSession {
  if (typeof value !== "object" || value === null) return null;
  const session = (value as { session?: unknown }).session;
  if (typeof session !== "object" || session === null) return null;
  const user = (session as { user?: unknown }).user;
  if (typeof user !== "object" || user === null) return null;
  const record = user as Record<string, unknown>;
  if (
    typeof record.id !== "string" ||
    record.role !== "admin" ||
    typeof record.name !== "string"
  ) {
    return null;
  }
  if (record.email !== null && typeof record.email !== "string") return null;
  return {
    user: {
      id: record.id,
      role: "admin",
      email: record.email,
      name: record.name,
    },
  };
}

export function useAdminSession(): {
  session: ClientAdminSession;
  loading: boolean;
} {
  const [session, setSession] = useState<ClientAdminSession>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch("/api/auth/session", {
          cache: "no-store",
        });
        if (!response.ok) throw new Error("Admin session unavailable");
        const payload = readAdminSession(await response.json());
        if (!cancelled) setSession(payload);
      } catch {
        if (!cancelled) setSession(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  return { session, loading };
}
