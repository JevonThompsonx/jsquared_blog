import "server-only";

import { z } from "zod";

import { getImmichEnv, type ImmichEnv } from "@/lib/env";

const DEFAULT_TIMEOUT_MS = 8_000;
const MAX_PREVIEW_BYTES = 10 * 1024 * 1024;
const MAX_SEARCH_SIZE = 100;
const ALLOWED_PREVIEW_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

const immichAlbumSchema = z.object({
  id: z.string().trim().min(1),
  albumName: z.string(),
  assetCount: z.number().int().nonnegative().default(0),
  /** Whether Immich reports at least one public shared link for the album. */
  hasSharedLink: z.boolean().default(false),
});

const immichSharedLinkSchema = z.object({
  key: z.string().trim().min(1),
  type: z.string(),
  password: z.string().nullable().optional(),
  expiresAt: z.string().nullable().optional(),
  album: z
    .object({ id: z.string().trim().min(1) })
    .passthrough()
    .nullable()
    .optional(),
});

const immichCreatedSharedLinkSchema = z.object({
  key: z.string().trim().min(1),
});

const immichAssetSchema = z.object({
  id: z.string().trim().min(1),
  type: z.string(),
});

const immichSearchSchema = z.object({
  assets: z.object({
    items: z.array(immichAssetSchema),
    nextCursor: z.string().nullable().optional(),
  }),
});

export type ImmichAlbum = z.infer<typeof immichAlbumSchema>;
export type ImmichAsset = z.infer<typeof immichAssetSchema>;

export type ImmichClientOptions = {
  /** `undefined` reads the environment; `null` forces the unconfigured path. */
  config?: ImmichEnv | null;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
};

export type ImmichErrorReason =
  "unconfigured" | "network" | "timeout" | "http" | "invalid" | "unsupported";

/**
 * An Immich failure with a message safe to log or return to the admin UI. It
 * never carries the base URL, the API key, or an upstream body.
 */
export class ImmichUnavailableError extends Error {
  constructor(
    readonly reason: ImmichErrorReason,
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ImmichUnavailableError";
  }
}

function resolveConfig(options: ImmichClientOptions): ImmichEnv {
  const config = options.config === undefined ? getImmichEnv() : options.config;

  if (!config) {
    throw new ImmichUnavailableError(
      "unconfigured",
      "Immich is not configured",
    );
  }

  return config;
}

async function requestImmichResponse(
  path: string,
  options: ImmichClientOptions,
  init: RequestInit = {},
): Promise<Response> {
  const config = resolveConfig(options);
  const fetchImpl = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let response: Response;
  try {
    response = await fetchImpl(`${config.baseUrl}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        "x-api-key": config.apiKey,
        ...(init.headers as Record<string, string> | undefined),
      },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
      // Never let an upstream redirect move a key-bearing request elsewhere.
      redirect: "manual",
    });
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "TimeoutError" || name === "AbortError") {
      throw new ImmichUnavailableError(
        "timeout",
        "Immich did not respond in time",
      );
    }
    throw new ImmichUnavailableError("network", "Immich is unreachable");
  }

  if (response.status >= 300 && response.status < 400) {
    throw new ImmichUnavailableError(
      "http",
      "Immich returned a redirect",
      response.status,
    );
  }

  if (!response.ok) {
    throw new ImmichUnavailableError(
      "http",
      `Immich returned HTTP ${response.status}`,
      response.status,
    );
  }

  return response;
}

async function requestJson<Schema extends z.ZodType>(
  path: string,
  schema: Schema,
  options: ImmichClientOptions,
  init: RequestInit = {},
): Promise<z.infer<Schema>> {
  const response = await requestImmichResponse(path, options, init);

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new ImmichUnavailableError(
      "invalid",
      "Immich returned an invalid response",
    );
  }

  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ImmichUnavailableError(
      "invalid",
      "Immich returned an invalid response",
    );
  }

  return parsed.data;
}

/** Albums visible to the configured key, newest server order preserved. */
export async function listImmichAlbums(
  options: ImmichClientOptions = {},
): Promise<ImmichAlbum[]> {
  return requestJson("/api/albums", z.array(immichAlbumSchema), options);
}

/**
 * Public share URLs keyed by album id. Requires `sharedLink.read`.
 * Password-protected or expired links are skipped: they cannot be shared with
 * readers as-is. Albums without a usable link are absent from the map.
 */
export async function listImmichAlbumShareUrls(
  options: ImmichClientOptions = {},
): Promise<Map<string, string>> {
  const links = await requestJson(
    "/api/shared-links",
    z.array(immichSharedLinkSchema),
    options,
  );
  const config = resolveConfig(options);
  const baseUrl = config.baseUrl.replace(/\/+$/, "");
  const now = Date.now();
  const urls = new Map<string, string>();

  for (const link of links) {
    if (link.type !== "ALBUM" || !link.album || link.password) continue;
    if (link.expiresAt && Date.parse(link.expiresAt) <= now) continue;
    urls.set(link.album.id, `${baseUrl}/share/${link.key}`);
  }

  return urls;
}

/**
 * Creates a public share link for one album and returns its public URL.
 * Requires `sharedLink.create`. The link allows downloads but not uploads.
 */
export async function createImmichAlbumShareLink(
  albumId: string,
  options: ImmichClientOptions = {},
): Promise<string> {
  const created = await requestJson(
    "/api/shared-links",
    immichCreatedSharedLinkSchema,
    options,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "ALBUM",
        albumId,
        allowUpload: false,
      }),
    },
  );
  const config = resolveConfig(options);

  return `${config.baseUrl.replace(/\/+$/, "")}/share/${created.key}`;
}

export type ImmichAssetPage = {
  assets: ImmichAsset[];
  nextCursor: string | null;
};

/** One cursor page of image assets inside an album. */
export async function searchImmichAssets(
  input: { albumId: string; cursor?: string | null; size?: number },
  options: ImmichClientOptions = {},
): Promise<ImmichAssetPage> {
  const size = Math.min(Math.max(input.size ?? 24, 1), MAX_SEARCH_SIZE);
  const payload = await requestJson(
    "/api/search/metadata",
    immichSearchSchema,
    options,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        filter: {
          albumIds: { any: [input.albumId] },
          type: { eq: "IMAGE" },
        },
        size,
        withExif: false,
        ...(input.cursor ? { cursor: input.cursor } : {}),
      }),
    },
  );

  return {
    assets: payload.assets.items,
    nextCursor: payload.assets.nextCursor ?? null,
  };
}

export type ImmichAssetPreview = {
  bytes: Buffer;
  contentType: string;
};

/**
 * The 1920px preview rendition of one asset. The blog pipeline caps images at
 * 1920px anyway, so this is the only rendition the picker needs.
 */
export async function fetchImmichAssetPreview(
  assetId: string,
  options: ImmichClientOptions = {},
): Promise<ImmichAssetPreview> {
  const response = await requestImmichResponse(
    `/api/assets/${encodeURIComponent(assetId)}/thumbnail?size=preview`,
    options,
  );
  const contentType = (response.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();

  if (!ALLOWED_PREVIEW_TYPES.has(contentType)) {
    throw new ImmichUnavailableError(
      "unsupported",
      "Immich returned an unsupported image type",
    );
  }

  const declaredLength = Number(response.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_PREVIEW_BYTES) {
    throw new ImmichUnavailableError(
      "unsupported",
      "Immich image is too large",
    );
  }

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_PREVIEW_BYTES) {
    throw new ImmichUnavailableError(
      "unsupported",
      "Immich image is too large",
    );
  }

  return { bytes, contentType };
}
