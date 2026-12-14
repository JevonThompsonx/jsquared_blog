import { cookies } from "next/headers";

import { AdminDashboard } from "@/components/admin/admin-dashboard";
import { AdminAuthButton } from "@/components/auth/admin-auth-button";
import { ADMIN_FLASH_COOKIE_NAME, isAdminFlashKind } from "@/lib/admin-flash";
import { getAdminAccessState } from "@/lib/auth/session";
import type { AdminPostListResult } from "@/server/dal/admin-posts";
import { parseAdminPostListSearchParams } from "@/server/forms/admin-post-list";
import {
  getAdminDashboardData,
  getAdminDashboardMetadata,
} from "@/server/queries/admin-dashboard";

export default async function AdminPage({
  searchParams,
}: {
  searchParams?: Promise<{
    error?: string;
    query?: string;
    status?: string;
    page?: string;
    pageSize?: string;
    sort?: string;
    search?: string;
    category?: string;
    saved?: string;
    cloned?: string;
  }>;
}) {
  const { session, stale, viewer } = await getAdminAccessState();
  const signedInViewer = session?.user ?? viewer;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const cookieStore = await cookies();
  const flashCookieValue = cookieStore.get(ADMIN_FLASH_COOKIE_NAME)?.value;
  const flashKind = isAdminFlashKind(flashCookieValue)
    ? flashCookieValue
    : null;

  const [dashboardData, metadata] =
    session?.user?.role === "admin"
      ? await Promise.all([
          getAdminDashboardData(
            parseAdminPostListSearchParams(resolvedSearchParams),
          ),
          getAdminDashboardMetadata(),
        ])
      : [null, null];

  const defaultPostsResult: AdminPostListResult = {
    posts: [],
    totalCount: 0,
    page: 1,
    pageSize: 24,
    totalPages: 1,
    filters: {
      query: "",
      page: 1,
      pageSize: 24,
      sort: "updated-desc",
    },
  };

  return (
    <main
      id="main-content"
      className="px-4 pb-12 pt-6 sm:px-6 lg:px-8"
      style={{ background: "var(--background)" }}
    >
      <section className="container mx-auto max-w-[min(92rem,calc(100vw-2rem))] rounded-lg border border-[var(--border)] bg-[var(--card-bg)] p-5 shadow-xl sm:p-8 lg:p-10">
        {stale ? (
          <div className="rounded-2xl border border-[var(--color-warning-soft-border)] bg-[var(--color-warning-soft-bg)] px-4 py-3 text-sm text-[var(--color-warning-text)]">
            Your WorkOS session is valid, but admin authentication is no longer
            recent enough. Re-authenticate to continue.
            <a
              className="ml-3 font-semibold underline"
              href="/api/auth/login?returnTo=%2Fadmin&maxAge=300"
            >
              Re-authenticate
            </a>
          </div>
        ) : !session?.user ? (
          <>
            <p className="text-sm font-semibold uppercase tracking-[0.28em] text-[var(--accent)]">
              Admin access
            </p>
            <h1 className="mt-4 text-3xl font-semibold text-[var(--foreground)] sm:text-4xl">
              Editorial control center
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-[var(--muted)]">
              Sign in once, then stay focused on writing, refining, and
              publishing. The system details stay in the background unless you
              need them.
            </p>

            {resolvedSearchParams?.error ? (
              <div className="mt-6 rounded-2xl border border-[var(--color-warning-soft-border)] bg-[var(--color-warning-soft-bg)] px-4 py-3 text-sm text-[var(--color-warning-text)]">
                Sign-in was denied.
              </div>
            ) : null}

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <AdminAuthButton signedInAs={viewer ? "non-admin" : null} />
              {signedInViewer?.id ? (
                <>
                  <span className="min-w-0 break-all text-sm text-[var(--muted)]">
                    Signed in as{" "}
                    <strong className="text-[var(--foreground)]">
                      {signedInViewer.name ??
                        signedInViewer.email ??
                        signedInViewer.id}
                    </strong>
                  </span>
                  <span className="text-sm text-[var(--muted)]">
                    This account does not have admin access.
                  </span>
                </>
              ) : (
                <span className="min-w-0 break-all text-sm text-[var(--muted)]">
                  Admin access requires an allowlisted WorkOS account with a
                  local admin role and recent authentication.
                </span>
              )}
            </div>
          </>
        ) : null}

        {flashKind === "saved" && resolvedSearchParams?.saved ? (
          <div className="mt-6 rounded-2xl border border-[var(--color-success-soft-border)] bg-[var(--color-success-soft-bg)] px-4 py-3 text-sm text-[var(--color-success-text)]">
            Post saved successfully.
          </div>
        ) : null}

        {flashKind === "cloned" && resolvedSearchParams?.cloned ? (
          <div className="mt-6 rounded-2xl border border-[var(--color-success-soft-border)] bg-[var(--color-success-soft-bg)] px-4 py-3 text-sm text-[var(--color-success-text)]">
            Draft clone created successfully.
          </div>
        ) : null}

        {session?.user?.role === "admin" ? (
          <AdminDashboard
            counts={
              dashboardData?.counts ?? {
                total: 0,
                published: 0,
                draft: 0,
                scheduled: 0,
              }
            }
            postsResult={dashboardData?.posts ?? defaultPostsResult}
            categories={metadata?.categories ?? []}
            session={session}
          />
        ) : null}
      </section>
    </main>
  );
}
