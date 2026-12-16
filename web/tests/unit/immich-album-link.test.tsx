// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ImmichAlbumLink } from "@/components/admin/immich-album-link";

const albumId = "11111111-1111-4111-8111-111111111111";

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

function stubAlbums(hasSharedLink: boolean, shareUrl: string | null = null) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      json: async () => ({
        albums: [
          {
            id: albumId,
            albumName: "Tahoe 2026",
            assetCount: 4,
            hasSharedLink,
            shareUrl,
          },
        ],
      }),
    })),
  );
}

describe("ImmichAlbumLink", () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("fills the label from the selected album and submits both fields", async () => {
    stubAlbums(true);

    await act(async () =>
      root.render(<ImmichAlbumLink initialLabel="" initialUrl="" />),
    );
    await flush();

    expect(fetch).toHaveBeenCalledWith("/api/admin/immich/albums");

    const select = container.querySelector("select") as HTMLSelectElement;
    await act(async () => {
      select.value = albumId;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const label = container.querySelector(
      'input[name="externalGalleryLabel"]',
    ) as HTMLInputElement;
    const url = container.querySelector(
      'input[name="externalGalleryUrl"]',
    ) as HTMLInputElement;

    expect(label.value).toBe("Tahoe 2026");
    expect(label.maxLength).toBe(120);
    expect(url.type).toBe("url");
    expect(url.value).toBe("");
    expect(container.textContent).not.toContain("no public share link");
  });

  it("auto-fills the public share URL when Immich provides one", async () => {
    stubAlbums(true, "https://immich.example.com/share/found");

    await act(async () =>
      root.render(<ImmichAlbumLink initialLabel="" initialUrl="" />),
    );
    await flush();

    const select = container.querySelector("select") as HTMLSelectElement;
    await act(async () => {
      select.value = albumId;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const url = container.querySelector(
      'input[name="externalGalleryUrl"]',
    ) as HTMLInputElement;

    expect(url.value).toBe("https://immich.example.com/share/found");
    expect(container.textContent).toContain("found and filled in");
  });

  it("creates a share link when the album has none", async () => {
    const fetchMock = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const target = String(input);
        if (target === "/api/admin/immich/albums") {
          return {
            ok: true,
            json: async () => ({
              albums: [
                {
                  id: albumId,
                  albumName: "Tahoe 2026",
                  assetCount: 4,
                  hasSharedLink: false,
                  shareUrl: null,
                },
              ],
            }),
          };
        }
        if (target === `/api/admin/immich/albums/${albumId}/share-link`) {
          expect(init?.method).toBe("POST");
          return {
            ok: true,
            json: async () => ({
              shareUrl: "https://immich.example.com/share/created",
            }),
          };
        }
        throw new Error(`unexpected fetch: ${target}`);
      },
    );
    vi.stubGlobal("fetch", fetchMock);

    await act(async () =>
      root.render(<ImmichAlbumLink initialLabel="" initialUrl="" />),
    );
    await flush();

    const select = container.querySelector("select") as HTMLSelectElement;
    await act(async () => {
      select.value = albumId;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const create = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Create public share link",
    );
    expect(create).toBeDefined();
    await act(async () => {
      create!.click();
    });
    await flush();

    const url = container.querySelector(
      'input[name="externalGalleryUrl"]',
    ) as HTMLInputElement;

    expect(url.value).toBe("https://immich.example.com/share/created");
    expect(container.textContent).toContain("found and filled in");
  });

  it("warns when the album has no share link and clears everything on remove", async () => {
    stubAlbums(false);

    await act(async () =>
      root.render(
        <ImmichAlbumLink
          initialLabel="Tahoe 2026"
          initialUrl="https://immich.example.com/share/abc"
        />,
      ),
    );
    await flush();

    const select = container.querySelector("select") as HTMLSelectElement;
    await act(async () => {
      select.value = albumId;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });

    expect(container.textContent).toContain("no public share link");

    const remove = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "Remove album link",
    );
    expect(remove).toBeDefined();
    await act(async () => {
      remove!.click();
    });

    expect(
      (
        container.querySelector(
          'input[name="externalGalleryLabel"]',
        ) as HTMLInputElement
      ).value,
    ).toBe("");
    expect(
      (
        container.querySelector(
          'input[name="externalGalleryUrl"]',
        ) as HTMLInputElement
      ).value,
    ).toBe("");
  });
});
