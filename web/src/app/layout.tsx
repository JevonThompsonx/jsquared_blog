import type { Metadata, Viewport } from "next";
import { Lora } from "next/font/google";
import Script from "next/script";

import { SiteFooter } from "@/components/layout/site-footer";
import { AppProviders } from "@/components/providers/app-providers";
import { ServiceWorkerRegistry } from "@/components/pwa-registry";
import { BackToTop } from "@/components/ui/back-to-top";
import { SiteJsonLd } from "@/components/seo/site-json-ld";
import { ResourceHints } from "@/components/seo/resource-hints";
import { DEFAULT_OG_IMAGE } from "@/lib/seo";

import "./globals.css";

const lora = Lora({
  subsets: ["latin"],
  variable: "--font-lora",
  display: "swap",
});

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4efe5" },
    { media: "(prefers-color-scheme: dark)", color: "#111812" },
  ],
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "https://jsquaredadventures.com",
  ),
  title: {
    default: "J²Adventures",
    template: "%s | J²Adventures",
  },
  description:
    "Travel stories, maps, camps, hikes, and photo-led field notes from J²Adventures.",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    shortcut: ["/favicon.ico"],
  },
  openGraph: {
    title: "J²Adventures",
    description:
      "Travel stories, maps, camps, hikes, and photo-led field notes from J²Adventures.",
    siteName: "J²Adventures",
    type: "website",
    images: [{ ...DEFAULT_OG_IMAGE }],
  },
  twitter: {
    card: "summary_large_image",
    title: "J²Adventures",
    description:
      "Travel stories, maps, camps, hikes, and photo-led field notes from J²Adventures.",
    images: [{ ...DEFAULT_OG_IMAGE }],
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={lora.variable} data-scroll-behavior="smooth">
      <body className="antialiased">
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <AppProviders>{children}</AppProviders>
        <SiteFooter />
        <SiteJsonLd />
        <ResourceHints />
        <BackToTop />
        <ServiceWorkerRegistry />
        {process.env.NODE_ENV === "production" ? (
          <Script
            data-api="/_stats/api/event"
            data-domain={
              process.env.NEXT_PUBLIC_SITE_URL
                ? new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname
                : "jsquaredadventures.com"
            }
            defer
            src="/_stats/js/script.js"
            strategy="afterInteractive"
          />
        ) : null}
      </body>
    </html>
  );
}
