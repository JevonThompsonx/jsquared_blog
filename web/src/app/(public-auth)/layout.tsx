import type { Metadata } from "next";

import { SiteHeader } from "@/components/layout/site-header";
import { NOINDEX_ROBOTS } from "@/lib/seo";

export const metadata: Metadata = {
  robots: NOINDEX_ROBOTS,
};

export default function PublicAuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen" style={{ background: "var(--background)" }}>
      <SiteHeader />
      <main
        id="main-content"
        className="flex min-h-screen items-center justify-center px-4 pt-24 pb-12"
        tabIndex={-1}
      >
        {children}
      </main>
    </div>
  );
}
