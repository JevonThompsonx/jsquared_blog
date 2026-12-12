import Link from "next/link";
import { redirect } from "next/navigation";

import { SiteHeader } from "@/components/layout/site-header";
import { requireAdminSession } from "@/lib/auth/session";
import { getNewsletterOverview } from "@/server/services/newsletter";

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function StatCard({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] px-5 py-4">
      <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold text-[var(--text-primary)]">
        {value}
      </p>
      {hint ? (
        <p className="mt-1 text-xs text-[var(--text-secondary)]">{hint}</p>
      ) : null}
    </div>
  );
}

export default async function AdminNewsletterPage() {
  const session = await requireAdminSession();
  if (session?.user?.role !== "admin") {
    redirect("/admin");
  }

  const overview = await getNewsletterOverview();

  return (
    <main
      className="min-h-screen px-4 pb-12 pt-24 sm:px-6 lg:px-8"
      id="main-content"
      style={{ background: "var(--background)" }}
    >
      <SiteHeader />

      <section className="container mx-auto max-w-[min(92rem,calc(100vw-2rem))]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
              Admin
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--text-primary)]">
              Newsletter
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
              The Resend segment the newsletter sends through, its current
              audience size, and the local double opt-in consent records behind
              it.
            </p>
          </div>
          <Link
            className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
            href="/admin"
          >
            ← Dashboard
          </Link>
        </div>

        {!overview.configured ? (
          <div
            className="mb-6 rounded-2xl border border-[var(--color-warning-soft-border)] bg-[var(--color-warning-soft-bg)] p-4 text-sm text-[var(--color-warning-text)]"
            role="alert"
          >
            The newsletter is not configured. Set <code>RESEND_API_KEY</code>{" "}
            and <code>RESEND_NEWSLETTER_SEGMENT_ID</code> to load the Resend
            segment. Local consent records are shown below.
          </div>
        ) : null}

        {overview.resendError ? (
          <div
            className="mb-6 rounded-2xl border border-[var(--color-error-soft-border)] bg-[var(--color-error-soft-bg)] p-4 text-sm text-[var(--color-error-text)]"
            role="alert"
          >
            Resend could not be read: {overview.resendError}
          </div>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            hint={
              overview.segment
                ? `Segment ${overview.segment.id}`
                : "Segment not loaded"
            }
            label="Resend segment"
            value={overview.segment?.name ?? "Unavailable"}
          />
          <StatCard
            hint="all_contacts in this segment (Resend metrics)"
            label="Segment contacts"
            value={
              overview.contactCount === null
                ? "Unavailable"
                : String(overview.contactCount)
            }
          />
          <StatCard
            hint="Confirmed double opt-in records"
            label="Local confirmed"
            value={String(overview.local.confirmed)}
          />
          <StatCard
            hint="Awaiting confirmation"
            label="Local pending"
            value={String(overview.local.pending)}
          />
          <StatCard
            hint="Opted out"
            label="Local unsubscribed"
            value={String(overview.local.unsubscribed)}
          />
          <StatCard
            hint="Most recent confirmed subscription"
            label="Last confirmed"
            value={
              overview.local.lastConfirmedAt
                ? formatDate(overview.local.lastConfirmedAt)
                : "Never"
            }
          />
          <StatCard
            hint="When the Resend segment was created"
            label="Segment created"
            value={overview.segment?.createdAt ?? "Unavailable"}
          />
        </div>
      </section>
    </main>
  );
}
