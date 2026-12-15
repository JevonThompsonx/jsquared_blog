"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";

type ImmichAlbum = {
  id: string;
  albumName: string;
  assetCount: number;
};

type ImmichAsset = {
  id: string;
  type: string;
};

export type ImmichPickedImage = {
  imageUrl: string;
};

type ImportResponse = {
  imageUrl?: string;
  error?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseImportResponse(value: unknown): ImportResponse {
  if (!isRecord(value)) {
    return {};
  }

  return {
    imageUrl: typeof value.imageUrl === "string" ? value.imageUrl : undefined,
    error: typeof value.error === "string" ? value.error : undefined,
  };
}

function parseAlbums(value: unknown): ImmichAlbum[] | null {
  if (!isRecord(value) || !Array.isArray(value.albums)) {
    return null;
  }

  return value.albums.flatMap((entry) => {
    if (
      !isRecord(entry) ||
      typeof entry.id !== "string" ||
      typeof entry.albumName !== "string"
    ) {
      return [];
    }

    return [
      {
        id: entry.id,
        albumName: entry.albumName,
        assetCount: typeof entry.assetCount === "number" ? entry.assetCount : 0,
      },
    ];
  });
}

function parseAssetPage(
  value: unknown,
): { assets: ImmichAsset[]; nextCursor: string | null } | null {
  if (!isRecord(value) || !Array.isArray(value.assets)) {
    return null;
  }

  const assets = value.assets.flatMap((entry) => {
    if (!isRecord(entry) || typeof entry.id !== "string") {
      return [];
    }

    return [{ id: entry.id, type: String(entry.type ?? "IMAGE") }];
  });

  return {
    assets,
    nextCursor: typeof value.nextCursor === "string" ? value.nextCursor : null,
  };
}

async function readErrorMessage(response: Response): Promise<string> {
  try {
    const payload: unknown = await response.json();
    if (isRecord(payload) && typeof payload.error === "string") {
      return payload.error;
    }
  } catch {
    // Fall through to the generic label.
  }

  return "Immich request failed";
}

/**
 * Admin-only photo picker backed by the server-side Immich routes. A picked
 * photo is copied into local media before it is returned, so public pages
 * never talk to Immich and never see the API key.
 */
export function ImmichPicker({
  buttonLabel = "Import from Immich",
  onSelect,
}: {
  buttonLabel?: string;
  onSelect: (image: ImmichPickedImage) => void;
}): React.JSX.Element {
  const [isOpen, setIsOpen] = useState(false);
  const [albums, setAlbums] = useState<ImmichAlbum[]>([]);
  const [albumId, setAlbumId] = useState("");
  const [assets, setAssets] = useState<ImmichAsset[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const close = useCallback(() => {
    if (!isImporting) {
      setIsOpen(false);
    }
  }, [isImporting]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        close();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, close]);

  async function loadAlbums(): Promise<void> {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/immich/albums");
      if (!response.ok) {
        setError(await readErrorMessage(response));
        return;
      }

      const parsed = parseAlbums(await response.json());
      if (!parsed) {
        setError("Immich returned an invalid response");
        return;
      }

      setAlbums(parsed);
    } catch {
      setError("Immich is unreachable");
    } finally {
      setIsLoading(false);
    }
  }

  async function loadAssets(
    nextAlbumId: string,
    cursor: string | null,
    append: boolean,
  ): Promise<void> {
    setIsLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({ albumId: nextAlbumId });
      if (cursor) {
        params.set("cursor", cursor);
      }

      const response = await fetch(
        `/api/admin/immich/assets?${params.toString()}`,
      );
      if (!response.ok) {
        setError(await readErrorMessage(response));
        return;
      }

      const parsed = parseAssetPage(await response.json());
      if (!parsed) {
        setError("Immich returned an invalid response");
        return;
      }

      setAssets((current) =>
        append ? [...current, ...parsed.assets] : parsed.assets,
      );
      setNextCursor(parsed.nextCursor);
    } catch {
      setError("Immich is unreachable");
    } finally {
      setIsLoading(false);
    }
  }

  function open(): void {
    setIsOpen(true);
    setError(null);
    setSelectedAssetId(null);
    if (albums.length === 0) {
      void loadAlbums();
    }
  }

  async function insert(): Promise<void> {
    if (!selectedAssetId) {
      return;
    }

    setIsImporting(true);
    setError(null);

    try {
      const response = await fetch("/api/admin/immich/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId: selectedAssetId }),
      });
      const payload = parseImportResponse(
        await response.json().catch(() => null),
      );

      if (!response.ok || !payload.imageUrl) {
        setError(payload.error ?? "Import failed");
        return;
      }

      onSelect({ imageUrl: payload.imageUrl });
      setIsOpen(false);
      setSelectedAssetId(null);
    } catch {
      setError("Import failed");
    } finally {
      setIsImporting(false);
    }
  }

  return (
    <>
      <button
        className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
        onClick={open}
        type="button"
      >
        {buttonLabel}
      </button>

      {isOpen && typeof document !== "undefined"
        ? createPortal(
            // Portaled to the body so the overlay is not trapped under the
            // editor's sticky toolbars or backdrop-filter stacking contexts.
            <div
              aria-label="Import photos from Immich"
              aria-modal="true"
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
              role="dialog"
            >
              <div className="flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-2xl">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] px-5 py-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
                      Immich
                    </p>
                    <h2 className="mt-1 text-lg font-semibold text-[var(--text-primary)]">
                      Import a photo
                    </h2>
                  </div>
                  <button
                    className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    onClick={close}
                    type="button"
                  >
                    Close
                  </button>
                </div>

                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
                  <label className="block text-sm text-[var(--text-secondary)]">
                    <span className="mb-1 block font-medium text-[var(--text-primary)]">
                      Album
                    </span>
                    <select
                      className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-sm text-[var(--input-text)]"
                      disabled={isLoading || albums.length === 0}
                      onChange={(event) => {
                        const nextAlbumId = event.target.value;
                        setAlbumId(nextAlbumId);
                        setSelectedAssetId(null);
                        setAssets([]);
                        setNextCursor(null);
                        if (nextAlbumId) {
                          void loadAssets(nextAlbumId, null, false);
                        }
                      }}
                      value={albumId}
                    >
                      <option value="">Select an album…</option>
                      {albums.map((album) => (
                        <option key={album.id} value={album.id}>
                          {album.albumName} ({album.assetCount})
                        </option>
                      ))}
                    </select>
                  </label>

                  {error ? (
                    <p
                      className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700"
                      role="alert"
                    >
                      {error}
                    </p>
                  ) : null}

                  {isLoading ? (
                    <p className="text-sm text-[var(--text-secondary)]">
                      Loading…
                    </p>
                  ) : null}

                  {assets.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                      {assets.map((asset) => (
                        <button
                          aria-label="Select Immich photo"
                          aria-pressed={selectedAssetId === asset.id}
                          className={`overflow-hidden rounded-lg border-2 bg-[var(--background)] transition-colors ${
                            selectedAssetId === asset.id
                              ? "border-[var(--primary)]"
                              : "border-transparent hover:border-[var(--border)]"
                          }`}
                          key={asset.id}
                          onClick={() => setSelectedAssetId(asset.id)}
                          type="button"
                        >
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            alt=""
                            className="aspect-[4/3] w-full object-cover"
                            loading="lazy"
                            src={`/api/admin/immich/assets/${asset.id}/thumbnail`}
                          />
                        </button>
                      ))}
                    </div>
                  ) : !isLoading && albumId ? (
                    <p className="text-sm text-[var(--text-secondary)]">
                      No photos in this album.
                    </p>
                  ) : null}

                  {nextCursor ? (
                    <button
                      className="rounded-full border border-[var(--border)] px-3 py-1.5 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                      disabled={isLoading}
                      onClick={() => void loadAssets(albumId, nextCursor, true)}
                      type="button"
                    >
                      Load more
                    </button>
                  ) : null}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] px-5 py-4">
                  <p className="text-xs text-[var(--text-secondary)]">
                    The photo is copied into this site&apos;s media, so public
                    pages never depend on Immich.
                  </p>
                  <button
                    className="rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--on-primary)] disabled:opacity-50"
                    disabled={!selectedAssetId || isImporting}
                    onClick={() => void insert()}
                    type="button"
                  >
                    {isImporting ? "Importing…" : "Insert photo"}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
