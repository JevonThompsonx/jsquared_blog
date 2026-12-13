"use client";

import dynamic from "next/dynamic";
import { useState, type FormEvent } from "react";

import type { ClientAdminSession } from "@/lib/auth/use-admin-session";

// The menu sheet carries the Radix dialog code; loading it on first open keeps
// that chunk out of the initial shell of every public page.
const MobileNavMenu = dynamic(
  () => import("./mobile-nav-menu").then((mod) => mod.MobileNavMenu),
  { ssr: false },
);

interface MobileNavProps {
  adminSession: ClientAdminSession | null;
  publicUser: { email: string } | null;
  currentSearch: string;
  onSearchSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onSearchChange: (value: string) => void;
  ThemeToggle: React.ComponentType;
}

function HamburgerIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
    >
      <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      viewBox="0 0 24 24"
    >
      <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
    </svg>
  );
}

export function MobileNav({
  adminSession,
  publicUser,
  currentSearch,
  onSearchSubmit,
  onSearchChange,
  ThemeToggle,
}: MobileNavProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="flex items-center gap-2 md:hidden">
      <ThemeToggle />

      <button
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={isOpen ? "Close menu" : "Open menu"}
        className="nav-link-pill flex h-11 min-w-[2.75rem] items-center justify-center gap-2 px-3 text-sm"
        onClick={() => setIsOpen((open) => !open)}
        type="button"
      >
        {isOpen ? <CloseIcon /> : <HamburgerIcon />}
        <span className="hidden min-[480px]:inline">
          {isOpen ? "Close" : "Menu"}
        </span>
      </button>

      {isOpen ? (
        <MobileNavMenu
          adminSession={adminSession}
          currentSearch={currentSearch}
          onOpenChange={setIsOpen}
          onSearchChange={onSearchChange}
          onSearchSubmit={onSearchSubmit}
          open={isOpen}
          publicUser={publicUser}
        />
      ) : null}
    </div>
  );
}
