import { NextResponse } from "next/server";

import { rejectCrossSiteMutation } from "@/lib/auth/csrf";
import { checkRateLimit, getClientIp, tooManyRequests } from "@/lib/rate-limit";
import { getRequestPublicUser } from "@/server/auth/public-users";
import {
  AccountDeletionBlockedError,
  deleteAccountData,
} from "@/server/dal/account";
import { deleteAccountSchema } from "@/server/forms/account";

export const dynamic = "force-dynamic";

/**
 * Deletes the signed-in reader's account and its data. The caller must sign
 * out afterwards (the response carries the sign-out URL) because the WorkOS
 * identity itself is managed by AuthKit, not this app.
 */
export async function DELETE(request: Request): Promise<NextResponse> {
  const crossSite = rejectCrossSiteMutation(request);
  if (crossSite) return crossSite;

  const ipRl = await checkRateLimit(
    `account-delete-ip:${getClientIp(request)}`,
    10,
    60_000,
  );
  if (!ipRl.allowed) return tooManyRequests(ipRl);

  const appUser = await getRequestPublicUser(request);
  if (!appUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const rl = await checkRateLimit(
    `account-delete:${appUser.id}:${getClientIp(request)}`,
    5,
    60_000,
  );
  if (!rl.allowed) return tooManyRequests(rl);

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parse = deleteAccountSchema.safeParse(payload);
  if (!parse.success) {
    return NextResponse.json(
      { error: parse.error.issues[0]?.message ?? "Invalid confirmation" },
      { status: 400 },
    );
  }

  try {
    const result = await deleteAccountData({
      userId: appUser.id,
      email: appUser.email,
    });

    return NextResponse.json({
      ok: true,
      signOutUrl: "/api/auth/logout",
      ...result,
    });
  } catch (error) {
    if (error instanceof AccountDeletionBlockedError) {
      return NextResponse.json(
        {
          error:
            error.reason === "admin"
              ? "Admin accounts cannot be deleted from account settings."
              : "This account still owns posts, revisions or seasons. Remove or transfer them first.",
          reason: error.reason,
        },
        { status: 409 },
      );
    }

    console.error(`[account-delete] Failed for ${appUser.id}`, error);
    return NextResponse.json(
      { error: "Failed to delete account" },
      { status: 500 },
    );
  }
}
