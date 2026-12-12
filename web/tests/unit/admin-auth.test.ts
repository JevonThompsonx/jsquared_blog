import { afterEach, describe, expect, it, vi } from "vitest";
import type { JWT } from "next-auth/jwt";

vi.mock("@/lib/env", () => ({
  getServerEnv: vi.fn(() => ({
    AUTH_SECRET: "abcdefghijklmnopqrstuvwxyz123456",
    AUTH_GITHUB_ID: "github-client-id",
    AUTH_GITHUB_SECRET: "github-client-secret",
    AUTH_ADMIN_GITHUB_IDS: "12345",
  })),
}));

vi.mock("@/server/auth/admin-users", () => ({
  ensureGitHubAdminUser: vi.fn(),
  getAdminAccountByGitHubId: vi.fn(),
}));

import {
  buildAdminAuthOptions,
  ADMIN_SESSION_MAX_AGE_SECONDS,
} from "@/lib/auth/admin";
import { getServerEnv } from "@/lib/env";
import { getAdminAccountByGitHubId } from "@/server/auth/admin-users";

type JwtCallback = NonNullable<
  NonNullable<ReturnType<typeof buildAdminAuthOptions>["callbacks"]>["jwt"]
>;

describe("buildAdminAuthOptions", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("keeps githubLogin sourced from the GitHub profile login while using the persisted shared admin avatar", async () => {
    vi.mocked(getAdminAccountByGitHubId).mockResolvedValue({
      userId: "github-user-12345",
      role: "admin",
      displayName: "Jevon + Jessica",
      avatarUrl: "/images/us.webp",
      email: "admin@example.com",
      providerUserId: "12345",
    });

    const options = buildAdminAuthOptions();
    const jwtCallback = options.callbacks?.jwt as JwtCallback;
    const token = await jwtCallback({
      token: {} as JWT,
      account: {
        provider: "github",
        type: "oauth",
        providerAccountId: "12345",
      },
      profile: {
        id: 12345,
        login: "octocat",
        email: "admin@example.com",
        name: "The Octocat",
        avatar_url: "https://avatars.example.com/octocat.png",
      } as Record<string, unknown>,
      user: {
        id: "github-user-12345",
        email: "admin@example.com",
      },
      trigger: "signIn",
      isNewUser: false,
      session: undefined,
    });

    expect(token).toMatchObject({
      userId: "github-user-12345",
      role: "admin",
      githubLogin: "octocat",
      avatarUrl: "/images/us.webp",
    });
  });

  it("uses a short session lifetime instead of NextAuth's 30-day default", () => {
    const options = buildAdminAuthOptions();

    expect(options.session?.maxAge).toBe(ADMIN_SESSION_MAX_AGE_SECONDS);
    expect(ADMIN_SESSION_MAX_AGE_SECONDS).toBeLessThan(30 * 24 * 60 * 60);
  });

  it("revokes admin claims when the GitHub id is no longer allowlisted", async () => {
    const jwtCallback = buildAdminAuthOptions().callbacks?.jwt as JwtCallback;

    vi.mocked(getServerEnv).mockReturnValueOnce({
      AUTH_SECRET: "abcdefghijklmnopqrstuvwxyz123456",
      AUTH_GITHUB_ID: "github-client-id",
      AUTH_GITHUB_SECRET: "github-client-secret",
      AUTH_ADMIN_GITHUB_IDS: "999",
    } as never);

    const token = await jwtCallback({
      token: {
        userId: "github-user-12345",
        role: "admin",
        githubId: "12345",
        githubLogin: "octocat",
        avatarUrl: null,
      } as JWT,
      user: { id: "github-user-12345" },
      account: null,
    });

    expect(token.userId).toBeUndefined();
    expect(token.role).toBeUndefined();
    expect(getAdminAccountByGitHubId).not.toHaveBeenCalled();
  });

  it("revokes admin claims when the persisted account is no longer an admin", async () => {
    vi.mocked(getAdminAccountByGitHubId).mockResolvedValue({
      userId: "github-user-12345",
      role: "author",
      displayName: "Jevon + Jessica",
      avatarUrl: null,
      email: "admin@example.com",
      providerUserId: "12345",
    });

    const jwtCallback = buildAdminAuthOptions().callbacks?.jwt as JwtCallback;
    const token = await jwtCallback({
      token: {
        userId: "github-user-12345",
        role: "admin",
        githubId: "12345",
      } as JWT,
      user: { id: "github-user-12345" },
      account: null,
    });

    expect(token.userId).toBeUndefined();
    expect(token.role).toBeUndefined();
  });

  it("refreshes role and avatar for a still-authorized admin", async () => {
    vi.mocked(getAdminAccountByGitHubId).mockResolvedValue({
      userId: "github-user-12345",
      role: "admin",
      displayName: "Jevon + Jessica",
      avatarUrl: "/images/new.webp",
      email: "admin@example.com",
      providerUserId: "12345",
    });

    const jwtCallback = buildAdminAuthOptions().callbacks?.jwt as JwtCallback;
    const token = await jwtCallback({
      token: {
        userId: "stale-user",
        role: "reader",
        githubId: "12345",
        githubLogin: "octocat",
      } as JWT,
      user: { id: "github-user-12345" },
      account: null,
    });

    expect(token).toMatchObject({
      userId: "github-user-12345",
      role: "admin",
      githubId: "12345",
      githubLogin: "octocat",
      avatarUrl: "/images/new.webp",
    });
  });
});
