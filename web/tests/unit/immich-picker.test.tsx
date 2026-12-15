// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ImmichPicker } from "@/components/admin/immich-picker";

const albumId = "11111111-1111-4111-8111-111111111111";
const assetId = "22222222-2222-4222-8222-222222222222";

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("ImmichPicker", () => {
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

  it("imports a picked photo and hands the copied URL to the caller", async () => {
    const onSelect = vi.fn();
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/admin/immich/albums") {
        return {
          ok: true,
          json: async () => ({
            albums: [{ id: albumId, albumName: "Year 2026", assetCount: 1 }],
          }),
        };
      }
      if (url.startsWith("/api/admin/immich/assets?")) {
        return {
          ok: true,
          json: async () => ({
            assets: [{ id: assetId, type: "IMAGE" }],
            nextCursor: null,
          }),
        };
      }
      if (url === "/api/admin/immich/import") {
        return {
          ok: true,
          json: async () => ({
            imageUrl: "/media/editorial/2026/12/picked.webp",
          }),
        };
      }
      throw new Error(`unexpected fetch: ${url}`);
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => root.render(<ImmichPicker onSelect={onSelect} />));
    await act(async () => {
      container.querySelector("button")?.click();
    });
    await flush();

    expect(document.body.textContent).toContain("Import a photo");
    expect(fetchMock).toHaveBeenCalledWith("/api/admin/immich/albums");

    const select = document.body.querySelector("select");
    expect(select).not.toBeNull();
    await act(async () => {
      select!.value = albumId;
      select!.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await flush();

    expect(fetchMock).toHaveBeenCalledWith(
      `/api/admin/immich/assets?albumId=${albumId}`,
    );

    const assetButton = document.body.querySelector(
      'button[aria-label="Select Immich photo"]',
    );
    expect(assetButton).not.toBeNull();
    await act(async () => {
      (assetButton as HTMLButtonElement).click();
    });

    const insertButton = [...document.body.querySelectorAll("button")].find(
      (button) => button.textContent === "Insert photo",
    );
    expect(insertButton).not.toBeUndefined();
    await act(async () => {
      insertButton!.click();
    });
    await flush();

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/admin/immich/import",
      expect.objectContaining({ method: "POST" }),
    );
    expect(onSelect).toHaveBeenCalledWith({
      imageUrl: "/media/editorial/2026/12/picked.webp",
    });
    expect(document.body.textContent).not.toContain("Import a photo");
  });

  it("shows a bounded error when albums cannot load", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        json: async () => ({ error: "Immich is not configured" }),
      })),
    );

    await act(async () => root.render(<ImmichPicker onSelect={vi.fn()} />));
    await act(async () => {
      container.querySelector("button")?.click();
    });
    await flush();

    const alert = document.body.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain("Immich is not configured");
  });
});
