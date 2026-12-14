export default function PlannerLoading() {
  return (
    <main
      id="main-content"
      className="min-h-screen px-4 pb-12 pt-24 sm:px-6 lg:px-8"
      style={{ background: "var(--background)" }}
    >
      <section className="container mx-auto max-w-[min(72rem,calc(100vw-2rem))]">
        <p
          className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 text-sm text-[var(--text-secondary)]"
          role="status"
        >
          Loading the trip…
        </p>
      </section>
    </main>
  );
}
