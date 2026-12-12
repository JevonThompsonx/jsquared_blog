// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const getSessionMock = vi.fn();
const getSupabaseBrowserClientMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/posts/zion-sunrise",
}));

vi.mock("@/lib/supabase/client", () => ({
  getSupabaseBrowserClient: () => getSupabaseBrowserClientMock(),
}));

import { BookmarkButton } from "@/components/blog/bookmark-button";

describe("BookmarkButton a11y (T7.2)", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    getSessionMock.mockReset();
    getSupabaseBrowserClientMock.mockReset();
    vi.restoreAllMocks();
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.unstubAllGlobals();
  });

  async function flush() {
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  function button(): HTMLButtonElement | null {
    return container.querySelector("button");
  }

  it("exposes the bookmark state via aria-pressed and toggles it", async () => {
    getSupabaseBrowserClientMock.mockReturnValue({
      auth: {
        getSession: getSessionMock.mockResolvedValue({
          data: { session: { access_token: "token-1" } },
        }),
      },
    });
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ bookmarked: true }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ bookmarked: false }),
      });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<BookmarkButton postId="post-1" />);
    });
    await flush();

    expect(button()?.getAttribute("aria-pressed")).toBe("true");

    await act(async () => {
      button()?.click();
    });
    await flush();

    expect(button()?.getAttribute("aria-pressed")).toBe("false");
  });
});
