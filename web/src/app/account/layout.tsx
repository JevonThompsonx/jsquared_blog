import type { Metadata } from "next";

import { SiteHeader } from "@/components/layout/site-header";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  robots: NOINDEX_ROBOTS,
};

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <SiteHeader />
      <main
        id="main-content"
        className="mx-auto max-w-2xl px-4 pb-16 pt-28"
        tabIndex={-1}
      >
        {children}
      </main>
    </div>
  );
}
