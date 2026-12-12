export type VideoProvider = "youtube" | "vimeo";

export type VideoEmbed = {
  provider: VideoProvider;
  videoId: string;
};

const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID_PATTERN = /^\d{6,12}$/;

function isVideoProvider(value: unknown): value is VideoProvider {
  return value === "youtube" || value === "vimeo";
}

/**
 * Extracts a video from a YouTube or Vimeo URL. Anything else (other hosts,
 * other schemes, malformed ids) returns null, so callers never embed an
 * arbitrary URL.
 */
export function parseVideoUrl(
  raw: string | null | undefined,
): VideoEmbed | null {
  if (!raw) {
    return null;
  }

  const value = raw.trim();
  if (!value) {
    return null;
  }

  let url: URL;
  try {
    url = new URL(
      /^[a-z][a-z0-9+.-]*:/i.test(value) ? value : `https://${value}`,
    );
  } catch {
    return null;
  }

  if (url.protocol !== "https:" && url.protocol !== "http:") {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  const segments = url.pathname.split("/").filter(Boolean);

  if (host === "youtu.be") {
    const id = segments[0] ?? "";
    return YOUTUBE_ID_PATTERN.test(id)
      ? { provider: "youtube", videoId: id }
      : null;
  }

  if (
    host === "youtube.com" ||
    host === "m.youtube.com" ||
    host === "youtube-nocookie.com"
  ) {
    const id =
      url.searchParams.get("v") ??
      (segments[0] === "embed" || segments[0] === "shorts"
        ? segments[1]
        : undefined);

    return id && YOUTUBE_ID_PATTERN.test(id)
      ? { provider: "youtube", videoId: id }
      : null;
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = host === "player.vimeo.com" ? segments[1] : segments[0];
    return id && VIMEO_ID_PATTERN.test(id)
      ? { provider: "vimeo", videoId: id }
      : null;
  }

  return null;
}

/** Returns the one allowed embed URL for a validated video, or null. */
export function getVideoEmbedSrc(embed: VideoEmbed): string | null {
  if (!isVideoProvider(embed.provider) || typeof embed.videoId !== "string") {
    return null;
  }

  if (embed.provider === "youtube" && YOUTUBE_ID_PATTERN.test(embed.videoId)) {
    return `https://www.youtube-nocookie.com/embed/${embed.videoId}`;
  }

  if (embed.provider === "vimeo" && VIMEO_ID_PATTERN.test(embed.videoId)) {
    return `https://player.vimeo.com/video/${embed.videoId}`;
  }

  return null;
}

export function normalizeVideoEmbed(value: {
  provider?: unknown;
  videoId?: unknown;
}): VideoEmbed | null {
  if (!isVideoProvider(value.provider) || typeof value.videoId !== "string") {
    return null;
  }

  const embed: VideoEmbed = {
    provider: value.provider,
    videoId: value.videoId,
  };
  return getVideoEmbedSrc(embed) ? embed : null;
}
