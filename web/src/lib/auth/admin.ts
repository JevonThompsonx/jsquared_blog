import "server-only";

import type { NextAuthOptions } from "next-auth";
import type { JWT } from "next-auth/jwt";
import GitHubProvider from "next-auth/providers/github";

import { getServerEnv } from "@/lib/env";
import {
  ensureGitHubAdminUser,
  getAdminAccountByGitHubId,
} from "@/server/auth/admin-users";

function parseAllowlist(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
}

function canAccessAdmin(identity: { id?: number | string | null }) {
  const env = getServerEnv();
  const idAllowlist = parseAllowlist(env.AUTH_ADMIN_GITHUB_IDS);

  if (idAllowlist.length === 0) {
    return false;
  }

  const id = identity.id?.toString().toLowerCase();

  return Boolean(id && idAllowlist.includes(id));
}

function hasGitHubProviderConfig() {
  const env = getServerEnv();
  return Boolean(
    env.AUTH_GITHUB_ID && env.AUTH_GITHUB_SECRET && env.AUTH_SECRET,
  );
}

type AdminToken = {
  userId?: string;
  role?: "reader" | "author" | "admin";
  githubId?: string;
  githubLogin?: string;
  avatarUrl?: string | null;
};

// Admin sessions are short-lived and revalidated on every read, so removing a
// GitHub id from the allowlist (or demoting the account) revokes access
// promptly instead of waiting out NextAuth's 30-day JWT default.
export const ADMIN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

type GitHubProfile = {
  id: number | null;
  login: string | null;
  email: string | null;
  name: string | null;
  avatarUrl: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function readOptionalString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function readOptionalNumber(value: unknown): number | null {
  return typeof value === "number" ? value : null;
}

function parseGitHubProfile(profile: unknown): GitHubProfile | null {
  if (!isRecord(profile)) {
    return null;
  }

  return {
    id: readOptionalNumber(profile["id"]),
    login: readOptionalString(profile["login"]),
    email: readOptionalString(profile["email"]),
    name: readOptionalString(profile["name"]),
    avatarUrl: readOptionalString(profile["avatar_url"]),
  };
}

function revokeAdminToken(token: JWT): JWT {
  const revoked = { ...token } as Record<string, unknown>;
  delete revoked.userId;
  delete revoked.role;
  delete revoked.githubId;
  delete revoked.githubLogin;
  delete revoked.avatarUrl;
  return revoked as JWT;
}

export function buildAdminAuthOptions(): NextAuthOptions {
  const env = getServerEnv();
  const githubClientId = env.AUTH_GITHUB_ID;
  const githubClientSecret = env.AUTH_GITHUB_SECRET;

  if (!hasGitHubProviderConfig() || !githubClientId || !githubClientSecret) {
    return {
      secret: env.AUTH_SECRET,
      providers: [],
      session: { strategy: "jwt", maxAge: ADMIN_SESSION_MAX_AGE_SECONDS },
    };
  }

  return {
    secret: env.AUTH_SECRET,
    session: {
      strategy: "jwt",
      maxAge: ADMIN_SESSION_MAX_AGE_SECONDS,
    },
    pages: {
      signIn: "/admin",
      error: "/admin",
    },
    providers: [
      GitHubProvider({
        clientId: githubClientId,
        clientSecret: githubClientSecret,
      }),
    ],
    callbacks: {
      async signIn({ account, profile }) {
        if (account?.provider !== "github") {
          return false;
        }

        const githubProfile = parseGitHubProfile(profile);

        if (
          !githubProfile?.id ||
          !githubProfile.login ||
          !canAccessAdmin({ id: githubProfile.id })
        ) {
          return false;
        }

        await ensureGitHubAdminUser({
          providerUserId: String(githubProfile.id),
          login: githubProfile.login,
          email: githubProfile.email ?? null,
          name: githubProfile.name ?? null,
          avatarUrl: githubProfile.avatarUrl ?? null,
        });

        return true;
      },
      async jwt({ token, account, profile }) {
        if (account?.provider === "github") {
          const githubProfile = parseGitHubProfile(profile);

          if (githubProfile?.id) {
            const adminAccount = await getAdminAccountByGitHubId(
              String(githubProfile.id),
            );
            if (adminAccount) {
              return {
                ...token,
                userId: adminAccount.userId,
                role: adminAccount.role,
                githubId: String(githubProfile.id),
                githubLogin: githubProfile.login ?? undefined,
                avatarUrl: adminAccount.avatarUrl,
              } satisfies typeof token & AdminToken;
            }
          }
        }

        const existingToken = token as typeof token & Partial<AdminToken>;

        // Revalidate on every session read: the GitHub id must still be on the
        // allowlist and the persisted account must still be an admin. Tokens
        // issued before this check existed have no githubId and are revoked so
        // they cannot outlive the allowlist for their original 30-day expiry.
        if (
          !existingToken.githubId ||
          !canAccessAdmin({ id: existingToken.githubId })
        ) {
          return revokeAdminToken(token);
        }

        const adminAccount = await getAdminAccountByGitHubId(
          existingToken.githubId,
        );

        if (!adminAccount || adminAccount.role !== "admin") {
          return revokeAdminToken(token);
        }

        return {
          ...token,
          userId: adminAccount.userId,
          role: adminAccount.role,
          githubId: existingToken.githubId,
          githubLogin: existingToken.githubLogin,
          avatarUrl: adminAccount.avatarUrl,
        };
      },
      async session({ session, token }) {
        if (session.user) {
          session.user.id = token.userId;
          session.user.role = token.role;
          session.user.githubLogin = token.githubLogin;
          session.user.avatarUrl = token.avatarUrl ?? null;
        }

        return session;
      },
      async redirect({ url, baseUrl }) {
        if (url.startsWith("/")) {
          return `${baseUrl}${url}`;
        }

        try {
          if (new URL(url).origin === baseUrl) {
            return url;
          }
        } catch {
          // Invalid URL format — fall through to default redirect
        }

        return `${baseUrl}/admin`;
      },
    },
  };
}

export function isAdminAuthConfigured() {
  return hasGitHubProviderConfig();
}
