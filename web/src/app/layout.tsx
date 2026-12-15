import type { Metadata, Viewport } from "next";
import { Lora } from "next/font/google";
import { cookies, headers } from "next/headers";
import Script from "next/script";
import { preconnect } from "react-dom";

import { parseThemeCookie, THEME_COOKIE } from "@/lib/theme";

import { SiteFooter } from "@/components/layout/site-footer";
import { AppProviders } from "@/components/providers/app-providers";
import { ServiceWorkerRegistry } from "@/components/pwa-registry";
import { BackToTop } from "@/components/ui/back-to-top";
import { SiteJsonLd } from "@/components/seo/site-json-ld";
import { ResourceHints } from "@/components/seo/resource-hints";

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
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [{ url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    shortcut: ["/favicon.ico"],
  },
  openGraph: {
    title: "J²Adventures",
    description:
      "Travel stories, maps, camps, hikes, and photo-led field notes from J²Adventures.",
    siteName: "J²Adventures",
    type: "website",
    locale: "en_US",
    images: [
      {
        url: "/images/og-default.jpg",
        width: 1200,
        height: 630,
        alt: "J²Adventures — travel stories from the road",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "J²Adventures",
    description:
      "Travel stories, maps, camps, hikes, and photo-led field notes from J²Adventures.",
    images: ["/images/og-default.jpg"],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  // Next.js applies the CSP nonce to its own scripts automatically, but the
  // theme preset stylesheet is ours, so it needs the request nonce explicitly.
  // The theme cookie lets the server paint a saved choice on the first frame.
  const [headerStore, cookieStore] = await Promise.all([headers(), cookies()]);
  const nonce = headerStore.get("x-nonce") ?? undefined;
  const initialThemePreference = parseThemeCookie(
    cookieStore.get(THEME_COOKIE)?.value,
  );

  // Warm the image CDN connection before the hero/card images are discovered.
  // Self-hosted media is served from this origin, so no third-party preconnect
  // is needed once legacy Cloudinary URLs are migrated.
  preconnect("https://jsquaredadventures.com", { crossOrigin: "anonymous" });

  return (
    <html lang="en" className={lora.variable} data-scroll-behavior="smooth">
      <body className="antialiased">
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>
        <AppProviders
          initialThemePreference={initialThemePreference}
          nonce={nonce}
        >
          {children}
        </AppProviders>
        <SiteFooter />
        <SiteJsonLd />
        <ResourceHints />
        <BackToTop />
        <ServiceWorkerRegistry />
        {process.env.NODE_ENV === "production" ? (
          <Script
            data-api="https://plausible.io/api/event"
            data-domain={
              process.env.NEXT_PUBLIC_SITE_URL
                ? new URL(process.env.NEXT_PUBLIC_SITE_URL).hostname
                : "jsquaredadventures.com"
            }
            defer
            src="https://plausible.io/js/script.js"
            strategy="afterInteractive"
          />
        ) : null}
      </body>
    </html>
  );
}
