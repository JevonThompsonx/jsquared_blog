import type { Metadata } from "next";
import Link from "next/link";

import { AdminNav } from "@/components/admin/admin-nav";
import { AdminAuthButton } from "@/components/auth/admin-auth-button";
import { getAdminAccessState } from "@/lib/auth/session";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  robots: NOINDEX_ROBOTS,
};

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session, viewer } = await getAdminAccessState();
  const viewerLabel =
    session?.user?.name ??
    session?.user?.email ??
    viewer?.name ??
    viewer?.email ??
    null;

  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <header className="border-b border-[var(--border)] bg-[var(--card-bg)]">
        <div className="container mx-auto flex max-w-[min(92rem,calc(100vw-2rem))] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <Link
              className="text-sm font-bold uppercase tracking-[0.18em] text-[var(--accent)]"
              href="/admin"
            >
              J² Admin
            </Link>
            <AdminNav />
          </div>
          <div className="flex items-center gap-3">
            {viewerLabel ? (
              <span className="hidden max-w-[16rem] truncate text-xs text-[var(--text-secondary)] sm:inline">
                {viewerLabel}
              </span>
            ) : null}
            <AdminAuthButton
              signedInAs={session?.user ? "admin" : viewer ? "non-admin" : null}
            />
          </div>
        </div>
      </header>
      {children}
    </div>
  );
}
