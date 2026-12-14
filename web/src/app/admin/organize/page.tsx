import Link from "next/link";

import CategoriesPanel from "@/components/admin/taxonomy/categories-panel";
import SeasonsPanel from "@/components/admin/taxonomy/seasons-panel";
import TagsPanel from "@/components/admin/taxonomy/tags-panel";

const TABS = [
  { id: "categories", label: "Categories" },
  { id: "tags", label: "Tags" },
  { id: "seasons", label: "Seasons" },
] as const;

type TabId = (typeof TABS)[number]["id"];

function isTab(value: string | undefined): value is TabId {
  return TABS.some((tab) => tab.id === value);
}

export default async function AdminOrganizePage({
  searchParams,
}: {
  searchParams?: Promise<{ tab?: string }>;
}) {
  const requested = (searchParams ? await searchParams : {}).tab;
  const tab: TabId = isTab(requested) ? requested : "categories";

  return (
    <div>
      <nav
        aria-label="Organize sections"
        className="container mx-auto max-w-[min(92rem,calc(100vw-2rem))] px-4 pt-6 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap gap-2">
          {TABS.map((entry) => (
            <Link
              key={entry.id}
              aria-current={tab === entry.id ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                tab === entry.id
                  ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border border-[var(--border)] text-[var(--text-secondary)] hover:border-[var(--primary)] hover:text-[var(--primary)]"
              }`}
              href={{ pathname: "/admin/organize", query: { tab: entry.id } }}
            >
              {entry.label}
            </Link>
          ))}
        </div>
      </nav>

      {tab === "categories" ? (
        <CategoriesPanel />
      ) : tab === "tags" ? (
        <TagsPanel />
      ) : (
        <SeasonsPanel />
      )}
    </div>
  );
}
