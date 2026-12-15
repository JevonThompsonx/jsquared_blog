// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { useAuthMock, restorePreferenceMock } = vi.hoisted(() => ({
  useAuthMock: vi.fn(),
  restorePreferenceMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: vi.fn() }),
}));

vi.mock("next/image", () => ({
  default: ({
    alt,
    src,
    ...props
  }: React.ImgHTMLAttributes<HTMLImageElement>) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img alt={alt} src={src} {...props} />
  ),
}));

vi.mock("@workos-inc/authkit-nextjs/components", () => ({
  useAuth: () => useAuthMock(),
}));

vi.mock("@/app/account/saved-posts", () => ({
  SavedPosts: () => <div data-testid="saved-posts">Saved posts shell</div>,
}));

vi.mock("@/components/theme/theme-provider", () => ({
  useNextTheme: () => ({
    mode: "light",
    lightLook: "sage",
    darkLook: "lichen",
    lookLabel: "Moss & Linen",
    restorePreference: restorePreferenceMock,
  }),
}));

import { AccountSettings } from "@/app/account/account-settings";

describe("AccountSettings", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    useAuthMock.mockReturnValue({
      user: { id: "reader-1", email: "reader@example.com" },
      loading: false,
    });
    restorePreferenceMock.mockReset();
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("loads the profile with the cookie session and no Authorization header", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        profile: {
          userId: "reader-1",
          displayName: "Trail Reader",
          avatarUrl: null,
          themePreference: null,
          email: "reader@example.com",
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => root.render(<AccountSettings />));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Trail Reader");
    expect(fetchMock).toHaveBeenCalledWith("/api/account/profile");
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(init?.headers).toBeUndefined();
  });

  it("opens the Saved tab when initialTab is saved", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          profile: {
            userId: "reader-1",
            displayName: "Trail Reader",
            avatarUrl: null,
            themePreference: null,
            email: "reader@example.com",
          },
        }),
      }),
    );

    await act(async () => root.render(<AccountSettings initialTab="saved" />));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="saved-posts"]'),
    ).not.toBeNull();
    expect(
      container
        .querySelector("#account-tab-saved")
        ?.getAttribute("aria-selected"),
    ).toBe("true");
  });

  it("delegates one-time-code, passkey, and recovery management to WorkOS AuthKit", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          profile: {
            userId: "reader-1",
            displayName: "Trail Reader",
            avatarUrl: null,
            themePreference: null,
            email: "reader@example.com",
          },
        }),
      }),
    );

    await act(async () => root.render(<AccountSettings />));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.querySelector('input[type="password"]')).toBeNull();
    expect(container.textContent).toContain("WorkOS AuthKit");
    expect(container.textContent).toContain("one-time code");
    expect(container.textContent).toContain("passkey");
    expect(container.textContent).toContain("recovery");
    expect(container.textContent).not.toContain("Email, password");
    expect(
      container.querySelector('a[href="/api/auth/logout"]'),
    ).not.toBeNull();
  });

  it("renders the Saved tab when initialTab is saved and switches back to Settings", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          profile: {
            userId: "reader-1",
            displayName: "Trail Reader",
            avatarUrl: null,
            themePreference: null,
            email: "reader@example.com",
          },
        }),
      }),
    );

    await act(async () => root.render(<AccountSettings initialTab="saved" />));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(
      container.querySelector('[data-testid="saved-posts"]'),
    ).not.toBeNull();
    expect(
      container.querySelector('[data-testid="saved-posts"]')?.textContent,
    ).toContain("Saved posts shell");

    const settingsTab = container.querySelector(
      "#account-tab-settings",
    ) as HTMLButtonElement | null;
    expect(settingsTab).not.toBeNull();
    await act(async () => {
      settingsTab?.click();
    });

    expect(container.querySelector('[data-testid="saved-posts"]')).toBeNull();
    expect(container.textContent).toContain("Account Settings");
  });

  it("finishes loading the profile when provider state changes while the request is pending", async () => {
    let resolveFetch!: (value: {
      ok: boolean;
      json: () => Promise<unknown>;
    }) => void;
    const fetchMock = vi.fn(
      () =>
        new Promise<{ ok: boolean; json: () => Promise<unknown> }>(
          (resolve) => {
            resolveFetch = resolve;
          },
        ),
    );
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => root.render(<AccountSettings />));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    useAuthMock.mockReturnValue({
      user: { id: "reader-1", email: "reader@example.com" },
      loading: false,
    });
    await act(async () => root.render(<AccountSettings initialTab="saved" />));

    await act(async () => {
      resolveFetch({
        ok: true,
        json: async () => ({
          profile: {
            userId: "reader-1",
            displayName: "Trail Reader",
            avatarUrl: null,
            themePreference: null,
            email: "reader@example.com",
          },
        }),
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Trail Reader");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
