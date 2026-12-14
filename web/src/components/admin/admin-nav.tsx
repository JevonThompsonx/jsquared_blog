"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { adminDashboardHref, adminNavLinks } from "@/lib/admin/navigation";

export function AdminNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Admin" className="flex flex-wrap items-center gap-1">
      {adminNavLinks.map((link) => {
        const isActive =
          link.href === adminDashboardHref
            ? pathname === adminDashboardHref
            : pathname === link.href || pathname.startsWith(`${link.href}/`);

        return (
          <Link
            key={link.href}
            aria-current={isActive ? "page" : undefined}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold transition-colors ${
              isActive
                ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                : "text-[var(--text-secondary)] hover:bg-[var(--accent-soft)]/50 hover:text-[var(--text-primary)]"
            }`}
            href={link.href}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
