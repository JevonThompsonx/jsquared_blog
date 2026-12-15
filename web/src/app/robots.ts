import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/utils";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/posts/*",
          "/explore",
          "/tag/*",
          "/category/*",
          "/series/*",
          "/author/*",
          "/wishlist/*",
          "/trips/*",
          "/map",
          "/about",
          "/privacy",
          "/terms",
          "/accessibility",
        ],
        disallow: [
          "/admin/*",
          "/api/*",
          "/account/*",
          "/account",
          "/bookmarks",
          "/settings/*",
          "/settings",
          "/preview/*",
          "/login",
          "/signup",
          "/forgot-password",
          "/reset-password",
          "/verify-email",
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
