"use client";

export default function PlannerError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main
      id="main-content"
      className="min-h-screen px-4 pb-12 pt-24 sm:px-6 lg:px-8"
      style={{ background: "var(--background)" }}
    >
      <section className="container mx-auto max-w-[min(72rem,calc(100vw-2rem))]">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6">
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">
            The planner hit an error
          </h1>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {error.message || "Something went wrong while loading the trip."}
          </p>
          <button
            className="mt-4 rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--primary-contrast,white)]"
            onClick={reset}
            type="button"
          >
            Try again
          </button>
        </div>
      </section>
    </main>
  );
}
