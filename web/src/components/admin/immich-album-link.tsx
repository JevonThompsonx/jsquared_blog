"use client";

import { useEffect, useState } from "react";

type ImmichAlbum = {
  id: string;
  albumName: string;
  assetCount: number;
  hasSharedLink: boolean;
  shareUrl: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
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
        hasSharedLink: entry.hasSharedLink === true,
        shareUrl: typeof entry.shareUrl === "string" ? entry.shareUrl : null,
      },
    ];
  });
}

/**
 * Attaches one Immich album link to a post. The album list comes from the same
 * admin route as the photo picker. Selecting an album fills its public share
 * URL when the Immich key can read share links (`sharedLink.read`); otherwise
 * the owner pastes the link.
 */
export function ImmichAlbumLink({
  initialLabel = "",
  initialUrl = "",
}: {
  initialLabel?: string;
  initialUrl?: string;
}): React.JSX.Element {
  const [albums, setAlbums] = useState<ImmichAlbum[]>([]);
  const [albumId, setAlbumId] = useState("");
  const [label, setLabel] = useState(initialLabel);
  const [url, setUrl] = useState(initialUrl);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreatingLink, setIsCreatingLink] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const response = await fetch("/api/admin/immich/albums");
        if (!response.ok) {
          if (!cancelled) setError("Could not load Immich albums.");
          return;
        }

        const parsed = parseAlbums(await response.json());
        if (cancelled) return;
        if (!parsed) {
          setError("Immich returned an invalid response.");
          return;
        }

        setAlbums(parsed);
      } catch {
        if (!cancelled) setError("Immich is unreachable.");
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const selectedAlbum = albums.find((album) => album.id === albumId) ?? null;

  async function createShareLink(): Promise<void> {
    if (!selectedAlbum) return;

    setIsCreatingLink(true);
    setError(null);
    try {
      const response = await fetch(
        `/api/admin/immich/albums/${selectedAlbum.id}/share-link`,
        { method: "POST" },
      );
      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        setError(
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "Could not create a share link.",
        );
        return;
      }

      const shareUrl =
        isRecord(payload) && typeof payload.shareUrl === "string"
          ? payload.shareUrl
          : null;
      if (!shareUrl) {
        setError("Immich returned an invalid response.");
        return;
      }

      setUrl(shareUrl);
      setAlbums((current) =>
        current.map((album) =>
          album.id === selectedAlbum.id
            ? { ...album, hasSharedLink: true, shareUrl }
            : album,
        ),
      );
    } catch {
      setError("Immich is unreachable.");
    } finally {
      setIsCreatingLink(false);
    }
  }

  return (
    <section>
      <p className="text-sm font-semibold uppercase tracking-[0.24em] text-[var(--accent)]">
        Immich album
      </p>
      <p className="mt-2 text-sm leading-7 text-[var(--text-secondary)]">
        Attach one Immich album link to this post. Photos are still imported
        through the Media picker; this only adds a public album link.
      </p>

      <div className="mt-5 space-y-4">
        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[var(--foreground)]">
            Album
          </span>
          <select
            className="mt-1 block w-full rounded-md border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[var(--text-primary)] shadow-sm focus:border-[var(--primary)] focus:ring focus:ring-[var(--primary)] focus:ring-opacity-50"
            disabled={isLoading || albums.length === 0}
            onChange={(event) => {
              const nextId = event.target.value;
              const album = albums.find((entry) => entry.id === nextId);
              setAlbumId(nextId);
              if (album) {
                setLabel(album.albumName);
                setUrl(album.shareUrl ?? "");
              }
            }}
            value={albumId}
          >
            <option value="">
              {isLoading ? "Loading albums…" : "Select an album…"}
            </option>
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

        {selectedAlbum && !selectedAlbum.hasSharedLink ? (
          <div className="space-y-2">
            <p className="text-xs leading-6 text-[var(--text-secondary)]">
              This album has no public share link yet. Create one below, or in
              Immich and paste it.
            </p>
            <button
              className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)] disabled:opacity-50"
              disabled={isCreatingLink}
              onClick={() => void createShareLink()}
              type="button"
            >
              {isCreatingLink ? "Creating…" : "Create public share link"}
            </button>
          </div>
        ) : null}

        {selectedAlbum?.shareUrl ? (
          <p className="text-xs leading-6 text-[var(--text-secondary)]">
            Public share link found and filled in. You can replace it with
            another link.
          </p>
        ) : null}

        {selectedAlbum?.hasSharedLink && !selectedAlbum.shareUrl ? (
          <p className="text-xs leading-6 text-[var(--text-secondary)]">
            This album has a share link, but it could not be read. Paste it
            below.
          </p>
        ) : null}

        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[var(--foreground)]">
            Button label
          </span>
          <input
            className="mt-1 block w-full rounded-md border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[var(--text-primary)] shadow-sm focus:border-[var(--primary)] focus:ring focus:ring-[var(--primary)] focus:ring-opacity-50"
            maxLength={120}
            name="externalGalleryLabel"
            onChange={(event) => setLabel(event.target.value)}
            placeholder="Photo album"
            value={label}
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-semibold text-[var(--foreground)]">
            Public share link
          </span>
          <input
            className="mt-1 block w-full rounded-md border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[var(--text-primary)] shadow-sm focus:border-[var(--primary)] focus:ring focus:ring-[var(--primary)] focus:ring-opacity-50"
            name="externalGalleryUrl"
            onChange={(event) => setUrl(event.target.value)}
            placeholder="https://immich.example.com/share/…"
            type="url"
            value={url}
          />
          <span className="mt-1.5 block text-xs text-[var(--text-secondary)]">
            The album&apos;s public share URL. It appears as a link on the
            published post.
          </span>
        </label>

        {label || url || albumId ? (
          <button
            className="rounded-full border border-[var(--border)] px-4 py-1.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)]"
            onClick={() => {
              setAlbumId("");
              setLabel("");
              setUrl("");
            }}
            type="button"
          >
            Remove album link
          </button>
        ) : null}
      </div>
    </section>
  );
}
