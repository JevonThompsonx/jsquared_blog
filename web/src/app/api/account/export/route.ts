import { NextResponse } from "next/server";

import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { getRequestPublicUser } from "@/server/auth/public-users";
import { getAccountExport } from "@/server/dal/account";

export const dynamic = "force-dynamic";

/**
 * Returns everything this site stores about the signed-in reader as a JSON
 * download. No credentials, tokens or password material is included.
 */
export async function GET(request: Request): Promise<NextResponse> {
  const ipRl = await checkRateLimit(
    `account-export-ip:${getClientIp(request)}`,
    30,
    60_000,
  );
  if (!ipRl.allowed) return tooManyRequests(ipRl);

  const appUser = await getRequestPublicUser(request);
  if (!appUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(
    `account-export:${appUser.id}:${getClientIp(request)}`,
    10,
    60_000,
  );
  if (!rl.allowed) return tooManyRequests(rl);

  try {
    const data = await getAccountExport(appUser.id);
    if (!data) {
      return NextResponse.json({ error: "Account not found" }, { status: 404 });
    }

    const filename = `j2-account-export-${new Date()
      .toISOString()
      .slice(0, 10)}.json`;

    return new NextResponse(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        "Cache-Control": "no-store",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Type": "application/json; charset=utf-8",
      },
    });
  } catch (error) {
    console.error(`[account-export] Failed for ${appUser.id}`, error);
    return NextResponse.json(
      { error: "Failed to export account data" },
      { status: 500 },
    );
  }
}
