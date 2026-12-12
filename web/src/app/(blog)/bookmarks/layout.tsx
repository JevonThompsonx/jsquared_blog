import type { Metadata } from "next";

import { NOINDEX_ROBOTS } from "@/lib/seo";

// The bookmarks page is a client component, so its metadata lives here.
export const metadata: Metadata = {
  robots: NOINDEX_ROBOTS,
};

export default function BookmarksLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
