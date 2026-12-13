import { NextResponse } from "next/server";

import { SITE_URL } from "@/lib/utils";

// Redirect against the public site origin, never `request.url`: in production
// the app sits behind the Cloudflare Tunnel and receives an internal origin
// (http://localhost:3010), which would send browsers to a dead localhost URL.
export function GET() {
  return NextResponse.redirect(new URL("/icon.svg", SITE_URL), 308);
}

export function HEAD() {
  return NextResponse.redirect(new URL("/icon.svg", SITE_URL), 308);
}
