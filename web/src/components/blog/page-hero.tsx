import type { ReactNode } from "react";

type PageHeroProps = {
  eyebrow: string;
  title: ReactNode;
  description?: ReactNode;
  leading?: ReactNode;
  meta?: ReactNode;
  children?: ReactNode;
  eyebrowTone?: "accent" | "secondary";
};

/**
 * Shared public page header. Keeps the consistent top offset, eyebrow, title,
 * description, and meta row across public routes.
 */
export function PageHero({
  eyebrow,
  title,
  description,
  leading,
  meta,
  children,
  eyebrowTone = "accent",
}: PageHeroProps) {
  return (
    <div
      className="border-b border-[var(--border)]"
      style={{ background: "var(--card-bg)" }}
    >
      <div className="container mx-auto max-w-5xl px-4 pb-10 pt-28 sm:px-6 sm:pb-14 lg:px-8">
        <div
          className={leading ? "flex items-start gap-4 sm:gap-6" : undefined}
        >
          {leading}
          <div className={leading ? "min-w-0 flex-1" : undefined}>
            <p
              className={`text-xs font-bold uppercase tracking-[0.3em] ${
                eyebrowTone === "accent"
                  ? "text-[var(--accent)]"
                  : "text-[var(--text-secondary)]"
              }`}
            >
              {eyebrow}
            </p>
            <h1 className="mt-1 text-balance text-3xl font-bold leading-tight text-[var(--text-primary)] sm:text-4xl lg:text-5xl">
              {title}
            </h1>
            {description ? (
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-[var(--text-secondary)]">
                {description}
              </p>
            ) : null}
            {meta ? (
              <div className="mt-5 flex flex-wrap items-center gap-3 text-sm">
                {meta}
              </div>
            ) : null}
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/** Skeleton that mirrors PageHero's geometry for route-level loading states. */
export function PageHeroSkeleton({ children }: { children?: ReactNode }) {
  return (
    <div
      className="border-b border-[var(--border)]"
      style={{ background: "var(--card-bg)" }}
    >
      <div className="container mx-auto max-w-5xl px-4 pb-10 pt-28 sm:px-6 sm:pb-14 lg:px-8">
        <div className="animate-pulse space-y-4">
          <div className="h-4 w-20 rounded-full bg-[var(--accent-soft)]" />
          <div className="h-10 w-64 rounded-lg bg-[var(--accent-soft)]" />
          <div className="h-4 w-96 max-w-full rounded-full bg-[var(--accent-soft)]" />
          {children}
        </div>
      </div>
    </div>
  );
}
