import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "J²Adventures",
    short_name: "J²Adventures",
    description: "A travel blog for our adventures.",
    lang: "en",
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#4a5d4e", // Sage green (from the primary theme)
    categories: ["travel", "blog", "lifestyle"],
    icons: [
      {
        // SVG is scalable — use `sizes: 'any'` per Web App Manifest spec.
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      // PNG variants (generated from /icon.svg) so Chrome on Android can
      // install the PWA on the home screen.
      {
        src: "/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        // Full-bleed sage background with the mark inside the safe zone, so
        // Android can crop it to any mask shape.
        src: "/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
    // Real captures of the app shell (light theme, 2026-12-12) for the
    // install prompt / app listings. `form_factor` differentiates mobile
    // from desktop.
    screenshots: [
      {
        src: "/screenshots/home-desktop.png",
        sizes: "1280x720",
        type: "image/png",
        form_factor: "wide",
        label: "J²Adventures home — desktop",
      },
      {
        src: "/screenshots/home-mobile.png",
        sizes: "390x844",
        type: "image/png",
        form_factor: "narrow",
        label: "J²Adventures home — mobile",
      },
    ],
  };
}
