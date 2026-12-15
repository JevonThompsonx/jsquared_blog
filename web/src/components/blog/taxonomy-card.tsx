import Link from "next/link";

import { getCategoryHref, getSeriesHref, getTagHref } from "@/lib/utils";

export type TaxonomyKind = "category" | "tag" | "series";

type TaxonomyCardProps = {
  kind: TaxonomyKind;
  slug: string;
  name: string;
  description: string | null;
  postCount: number;
};

function getPostCountLabel(count: number): string {
  return count === 1 ? "1 adventure" : `${count} adventures`;
}

function getHref(kind: TaxonomyKind, slug: string): string {
  if (kind === "category") return getCategoryHref(slug);
  if (kind === "tag") return getTagHref(slug);
  return getSeriesHref(slug);
}

function TaxonomyIcon({ kind }: { kind: TaxonomyKind }) {
  if (kind === "tag") {
    return (
      <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--accent-soft)]">
        <span
          aria-hidden="true"
          className="text-lg font-black text-[var(--accent)]"
        >
          #
        </span>
      </div>
    );
  }

  return (
    <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--accent-soft)]">
      {kind === "category" ? (
        <svg
          aria-hidden="true"
          className="h-5 w-5 text-[var(--accent)]"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
        </svg>
      ) : (
        <svg
          aria-hidden="true"
          className="h-5 w-5 text-[var(--accent)]"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
          viewBox="0 0 24 24"
        >
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      )}
    </div>
  );
}

export function TaxonomyCard({
  kind,
  slug,
  name,
  description,
  postCount,
}: TaxonomyCardProps) {
  const slugAttribute =
    kind === "category"
      ? { "data-category-slug": slug }
      : kind === "tag"
        ? { "data-tag-slug": slug }
        : { "data-series-slug": slug };

  return (
    <li>
      <Link
        className="group flex h-full flex-col gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-5 shadow-[var(--shadow)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary)] hover:shadow-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]"
        data-taxonomy-kind={kind}
        data-taxonomy-slug={slug}
        data-testid="taxonomy-card"
        href={getHref(kind, slug)}
        {...slugAttribute}
      >
        <div className="flex items-start gap-3">
          <TaxonomyIcon kind={kind} />
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--primary)]">
              {name}
            </h3>
            <p className="mt-0.5 text-xs font-medium text-[var(--text-secondary)]">
              {getPostCountLabel(postCount)}
            </p>
          </div>
        </div>
        {description ? (
          <p className="line-clamp-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            {description}
          </p>
        ) : (
          <p className="text-sm italic text-[var(--text-secondary)]/70">
            No description yet.
          </p>
        )}
      </Link>
    </li>
  );
}
