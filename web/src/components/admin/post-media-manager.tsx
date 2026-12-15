/* eslint-disable @next/next/no-img-element */
"use client";

import { useMemo, useState } from "react";
import imageCompression from "browser-image-compression";

import { ImmichPicker } from "@/components/admin/immich-picker";

type GalleryEntry = {
  imageUrl: string;
  altText: string;
  focalX: number;
  focalY: number;
  exifTakenAt?: number | null;
  exifLat?: number | null;
  exifLng?: number | null;
  exifCameraMake?: string | null;
  exifCameraModel?: string | null;
  exifLensModel?: string | null;
  exifAperture?: number | null;
  exifShutterSpeed?: string | null;
  exifIso?: number | null;
};

type ParsedGalleryEntry = {
  imageUrl?: string;
  altText?: string;
  focalX?: number;
  focalY?: number;
  exifTakenAt?: number | null;
  exifLat?: number | null;
  exifLng?: number | null;
  exifCameraMake?: string | null;
  exifCameraModel?: string | null;
  exifLensModel?: string | null;
  exifAperture?: number | null;
  exifShutterSpeed?: string | null;
  exifIso?: number | null;
};

type ExifPayload = {
  takenAt: string | null; // serialized as ISO string from server
  lat: number | null;
  lng: number | null;
  cameraMake: string | null;
  cameraModel: string | null;
  lensModel: string | null;
  aperture: number | null;
  shutterSpeed: string | null;
  iso: number | null;
};

type UploadPayload = {
  imageUrl?: string;
  error?: string;
  exif?: ExifPayload;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseGalleryEntry(value: unknown): ParsedGalleryEntry | null {
  if (!isRecord(value)) {
    return null;
  }

  return {
    imageUrl: typeof value.imageUrl === "string" ? value.imageUrl : undefined,
    altText: typeof value.altText === "string" ? value.altText : undefined,
    focalX: typeof value.focalX === "number" ? value.focalX : undefined,
    focalY: typeof value.focalY === "number" ? value.focalY : undefined,
    exifTakenAt:
      typeof value.exifTakenAt === "number" ? value.exifTakenAt : null,
    exifLat: typeof value.exifLat === "number" ? value.exifLat : null,
    exifLng: typeof value.exifLng === "number" ? value.exifLng : null,
    exifCameraMake:
      typeof value.exifCameraMake === "string" ? value.exifCameraMake : null,
    exifCameraModel:
      typeof value.exifCameraModel === "string" ? value.exifCameraModel : null,
    exifLensModel:
      typeof value.exifLensModel === "string" ? value.exifLensModel : null,
    exifAperture:
      typeof value.exifAperture === "number" ? value.exifAperture : null,
    exifShutterSpeed:
      typeof value.exifShutterSpeed === "string"
        ? value.exifShutterSpeed
        : null,
    exifIso: typeof value.exifIso === "number" ? value.exifIso : null,
  };
}

function parseUploadPayload(value: unknown): UploadPayload {
  if (!isRecord(value)) {
    return {};
  }

  let exif: ExifPayload | undefined = undefined;
  if (isRecord(value.exif)) {
    exif = {
      takenAt:
        typeof value.exif.takenAt === "string" ? value.exif.takenAt : null,
      lat: typeof value.exif.lat === "number" ? value.exif.lat : null,
      lng: typeof value.exif.lng === "number" ? value.exif.lng : null,
      cameraMake:
        typeof value.exif.cameraMake === "string"
          ? value.exif.cameraMake
          : null,
      cameraModel:
        typeof value.exif.cameraModel === "string"
          ? value.exif.cameraModel
          : null,
      lensModel:
        typeof value.exif.lensModel === "string" ? value.exif.lensModel : null,
      aperture:
        typeof value.exif.aperture === "number" ? value.exif.aperture : null,
      shutterSpeed:
        typeof value.exif.shutterSpeed === "string"
          ? value.exif.shutterSpeed
          : null,
      iso: typeof value.exif.iso === "number" ? value.exif.iso : null,
    };
  }

  return {
    imageUrl: typeof value.imageUrl === "string" ? value.imageUrl : undefined,
    error: typeof value.error === "string" ? value.error : undefined,
    exif,
  };
}

function needsAltTextReview(value: string): boolean {
  const trimmedValue = value.trim();

  if (!trimmedValue) {
    return true;
  }

  return (
    /\.(avif|gif|heic|jpe?g|png|webp)$/i.test(trimmedValue) ||
    /^(img|image|dsc|pxl|mvimg|photo|scan|screenshot)[-_ ]?\d[\w-]*$/i.test(
      trimmedValue,
    )
  );
}

function objectPositionFromFocalPoint(focalX: number, focalY: number): string {
  return `${focalX}% ${focalY}%`;
}

function parseGalleryEntries(value: string): GalleryEntry[] {
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((entry) => parseGalleryEntry(entry))
      .filter((entry): entry is ParsedGalleryEntry & { imageUrl: string } =>
        Boolean(entry?.imageUrl),
      )
      .map((entry) => ({
        imageUrl: entry.imageUrl,
        altText: entry.altText ?? "",
        focalX: typeof entry.focalX === "number" ? entry.focalX : 50,
        focalY: typeof entry.focalY === "number" ? entry.focalY : 50,
        exifTakenAt: entry.exifTakenAt,
        exifLat: entry.exifLat,
        exifLng: entry.exifLng,
        exifCameraMake: entry.exifCameraMake,
        exifCameraModel: entry.exifCameraModel,
        exifLensModel: entry.exifLensModel,
        exifAperture: entry.exifAperture,
        exifShutterSpeed: entry.exifShutterSpeed,
        exifIso: entry.exifIso,
      }));
  } catch {
    return [];
  }
}

export function PostMediaManager({
  initialFeaturedImageUrl,
  initialFeaturedImageAlt,
  initialGalleryEntries,
}: {
  initialFeaturedImageUrl: string;
  initialFeaturedImageAlt: string;
  initialGalleryEntries: string;
}) {
  const [featuredImageUrl, setFeaturedImageUrl] = useState(
    initialFeaturedImageUrl,
  );
  const [featuredImageAlt, setFeaturedImageAlt] = useState(
    initialFeaturedImageAlt,
  );
  const [galleryEntries, setGalleryEntries] = useState<GalleryEntry[]>(() =>
    parseGalleryEntries(initialGalleryEntries),
  );
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const encodedGalleryEntries = useMemo(
    () =>
      JSON.stringify(
        galleryEntries.map((entry, index) => ({ ...entry, sortOrder: index })),
      ),
    [galleryEntries],
  );
  const galleryEntriesNeedingAltReview = galleryEntries.filter((entry) =>
    needsAltTextReview(entry.altText),
  ).length;
  const featuredImageNeedsAltReview = featuredImageUrl
    ? needsAltTextReview(featuredImageAlt)
    : false;
  const accessibilityStatusLabel =
    !featuredImageNeedsAltReview && galleryEntriesNeedingAltReview === 0
      ? "Covered"
      : "Needs review";

  function updateGalleryEntry(index: number, updates: Partial<GalleryEntry>) {
    setGalleryEntries((currentEntries) =>
      currentEntries.map((entry, entryIndex) =>
        entryIndex === index ? { ...entry, ...updates } : entry,
      ),
    );
  }

  function moveGalleryEntry(index: number, direction: "up" | "down") {
    setGalleryEntries((currentEntries) => {
      const targetIndex = direction === "up" ? index - 1 : index + 1;
      if (targetIndex < 0 || targetIndex >= currentEntries.length) {
        return currentEntries;
      }

      const nextEntries = [...currentEntries];
      [nextEntries[index], nextEntries[targetIndex]] = [
        nextEntries[targetIndex],
        nextEntries[index],
      ];
      return nextEntries;
    });
  }

  async function compressImage(file: File) {
    const compressedBlob = await imageCompression(file, {
      maxSizeMB: 0.8,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      fileType: "image/webp",
      initialQuality: 0.85,
    });

    const compressedFileName = `${file.name.replace(/\.[^.]+$/, "")}.webp`;
    return new File([compressedBlob], compressedFileName, {
      type: "image/webp",
    });
  }

  async function uploadFiles(
    files: FileList | null,
    destination: "featured" | "gallery",
  ) {
    if (!files || files.length === 0) {
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    setUploadStatus(null);
    setUploadSuccess(null);

    try {
      const selectedFiles = Array.from(files);

      for (const [index, file] of selectedFiles.entries()) {
        setUploadStatus(
          `Compressing ${index + 1}/${selectedFiles.length}: ${file.name}`,
        );
        const optimizedFile = await compressImage(file);

        const formData = new FormData();
        formData.append("file", optimizedFile);

        setUploadStatus(
          `Uploading ${index + 1}/${selectedFiles.length}: ${optimizedFile.name}`,
        );
        const response = await fetch("/api/admin/uploads/images", {
          method: "POST",
          body: formData,
        });

        const payload = parseUploadPayload(await response.json());
        if (!response.ok || !payload.imageUrl) {
          throw new Error(payload.error || "Upload failed");
        }

        const imageUrl = payload.imageUrl;

        if (destination === "featured") {
          setFeaturedImageUrl(imageUrl);
          setFeaturedImageAlt("");
        } else {
          setGalleryEntries((currentEntries) => [
            ...currentEntries,
            {
              imageUrl,
              altText: "",
              focalX: 50,
              focalY: 50,
              exifTakenAt: payload.exif?.takenAt
                ? new Date(payload.exif.takenAt).getTime()
                : null,
              exifLat: payload.exif?.lat ?? null,
              exifLng: payload.exif?.lng ?? null,
              exifCameraMake: payload.exif?.cameraMake ?? null,
              exifCameraModel: payload.exif?.cameraModel ?? null,
              exifLensModel: payload.exif?.lensModel ?? null,
              exifAperture: payload.exif?.aperture ?? null,
              exifShutterSpeed: payload.exif?.shutterSpeed ?? null,
              exifIso: payload.exif?.iso ?? null,
            },
          ]);
        }
      }

      setUploadSuccess(
        destination === "featured"
          ? "Featured image updated."
          : "Gallery images uploaded successfully.",
      );
    } catch (error) {
      setUploadError(error instanceof Error ? error.message : "Upload failed");
    } finally {
      setIsUploading(false);
      setUploadStatus(null);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
            Featured image
          </p>
          <p className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
            {featuredImageUrl ? "Ready" : "Needed"}
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Lead with one strong image that tells readers where the story
            begins.
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
            Gallery count
          </p>
          <p className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
            {galleryEntries.length} image
            {galleryEntries.length === 1 ? "" : "s"}
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Support the story arc with a small, deliberate sequence instead of a
            dump of photos.
          </p>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--accent)]">
            Accessibility
          </p>
          <p className="mt-2 text-lg font-semibold text-[var(--text-primary)]">
            {accessibilityStatusLabel}
          </p>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            Every image should have alt text that adds context, not just
            file-name filler.
          </p>
        </div>
      </div>

      {uploadError ? (
        <div className="rounded-lg border border-[var(--color-error-soft-border)] bg-[var(--color-error-soft-bg)] px-4 py-3 text-sm text-[var(--color-error-text)]">
          {uploadError}
        </div>
      ) : null}

      {uploadSuccess ? (
        <div className="rounded-lg border border-[var(--color-success-soft-border)] bg-[var(--color-success-soft-bg)] px-4 py-3 text-sm text-[var(--color-success-text)]">
          {uploadSuccess}
        </div>
      ) : null}

      {uploadStatus ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-3 text-sm text-[var(--text-secondary)]">
          {uploadStatus}
        </div>
      ) : null}

      <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card-bg)] px-4 py-3 text-sm text-[var(--text-secondary)]">
        Uploads are automatically compressed and converted to WebP before
        Cloudinary receives them.
      </div>

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[var(--foreground)]">
              Featured image
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Upload a strong lead image that represents the whole story and
              give it useful alt text.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ImmichPicker
              buttonLabel="Featured from Immich"
              onSelect={(image) => {
                setFeaturedImageUrl(image.imageUrl);
                setFeaturedImageAlt("");
                setUploadError(null);
                setUploadSuccess("Featured image updated.");
              }}
            />
            <label className="inline-flex w-full cursor-pointer justify-center rounded-full bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--on-primary)] shadow-md hover:bg-[var(--primary-light)] sm:w-auto">
              Upload featured image
              <input
                className="hidden"
                disabled={isUploading}
                onChange={(event) =>
                  void uploadFiles(event.target.files, "featured")
                }
                type="file"
                accept="image/*"
              />
            </label>
          </div>
        </div>
      </div>

      {featuredImageUrl ? (
        <div className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-4">
          <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card-bg)]">
            <img
              alt={featuredImageAlt || "Featured preview"}
              className="h-40 w-full object-cover sm:h-48"
              src={featuredImageUrl}
            />
          </div>
          <div className="mt-4 space-y-2">
            <label className="block text-sm font-semibold text-[var(--foreground)]">
              Featured image alt text
              <input
                className="mt-2 block w-full rounded-md border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[var(--text-primary)] shadow-sm"
                onChange={(event) => setFeaturedImageAlt(event.target.value)}
                placeholder="Describe the featured image"
                value={featuredImageAlt}
              />
            </label>
            {featuredImageNeedsAltReview ? (
              <p className="text-xs text-[var(--color-warning)]">
                {featuredImageAlt.trim()
                  ? "Replace the placeholder alt text before publishing so the hero image has real context for screen readers."
                  : "Add alt text before publishing so the hero image has context for screen readers."}
              </p>
            ) : null}
            <button
              className="text-sm font-semibold text-[var(--color-error)]"
              onClick={() => {
                setFeaturedImageUrl("");
                setFeaturedImageAlt("");
              }}
              type="button"
            >
              Remove featured image
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card-bg)] px-5 py-6 text-sm text-[var(--text-secondary)]">
          No featured image yet. Add one so the homepage card and post header
          feel intentional.
        </div>
      )}

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-[var(--foreground)]">
              Gallery images
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Upload supporting images, adjust the focal point, and order them
              in the sequence you want readers to experience.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ImmichPicker
              buttonLabel="Gallery from Immich"
              onSelect={(image) => {
                setGalleryEntries((currentEntries) => [
                  ...currentEntries,
                  {
                    imageUrl: image.imageUrl,
                    altText: "",
                    focalX: 50,
                    focalY: 50,
                  },
                ]);
                setUploadError(null);
                setUploadSuccess("Gallery image added.");
              }}
            />
            <label className="inline-flex w-full cursor-pointer justify-center rounded-full border border-[var(--border)] bg-[var(--card-bg)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] hover:bg-[var(--background)] sm:w-auto">
              Upload gallery images
              <input
                className="hidden"
                disabled={isUploading}
                multiple
                onChange={(event) =>
                  void uploadFiles(event.target.files, "gallery")
                }
                type="file"
                accept="image/*"
              />
            </label>
          </div>
        </div>
      </div>

      {galleryEntries.length > 0 ? (
        <div className="space-y-3">
          {galleryEntries.map((entry, index) => (
            <div
              key={`${entry.imageUrl}-${index}`}
              className="rounded-lg border border-[var(--border)] bg-[var(--background)] p-4"
            >
              <div className="grid gap-4 md:grid-cols-[180px_1fr]">
                <div>
                  <div className="overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--card-bg)]">
                    <img
                      alt={entry.altText || `Gallery image ${index + 1}`}
                      className="h-44 w-full object-cover md:h-36"
                      src={entry.imageUrl}
                      style={{
                        objectPosition: objectPositionFromFocalPoint(
                          entry.focalX,
                          entry.focalY,
                        ),
                      }}
                    />
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <span className="rounded-full border border-[var(--border)] px-2.5 py-1 text-xs font-semibold text-[var(--text-secondary)]">
                      Image {index + 1}
                    </span>
                    {needsAltTextReview(entry.altText) ? (
                      <span className="rounded-full bg-[var(--color-warning-soft-bg)] px-2.5 py-1 text-xs font-semibold text-[var(--color-warning)]">
                        {entry.altText.trim()
                          ? "Review alt text"
                          : "Alt text needed"}
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="space-y-3">
                  <label className="block text-sm font-semibold text-[var(--foreground)]">
                    Alt text
                    <input
                      className="mt-2 block w-full rounded-md border-[var(--border)] bg-[var(--background)] px-3 py-2 text-[var(--text-primary)] shadow-sm"
                      onChange={(event) =>
                        updateGalleryEntry(index, {
                          altText: event.target.value,
                        })
                      }
                      placeholder="Describe what matters in this image"
                      value={entry.altText}
                    />
                  </label>
                  <div>
                    <p className="text-sm text-[var(--text-secondary)] mb-2">
                      Focal point: {entry.focalX}%, {entry.focalY}%
                    </p>
                    <div
                      className="relative h-40 w-full cursor-crosshair overflow-hidden rounded-lg border border-[var(--border)] bg-[var(--card-bg)]"
                      data-testid="focal-point-preview"
                      onClick={(event) => {
                        const rect =
                          event.currentTarget.getBoundingClientRect();
                        const x = Math.round(
                          ((event.clientX - rect.left) / rect.width) * 100,
                        );
                        const y = Math.round(
                          ((event.clientY - rect.top) / rect.height) * 100,
                        );
                        updateGalleryEntry(index, {
                          focalX: Math.max(0, Math.min(100, x)),
                          focalY: Math.max(0, Math.min(100, y)),
                        });
                      }}
                    >
                      <img
                        alt={entry.altText || `Gallery image ${index + 1}`}
                        className="h-full w-full object-cover"
                        src={entry.imageUrl}
                        style={{
                          objectPosition: objectPositionFromFocalPoint(
                            entry.focalX,
                            entry.focalY,
                          ),
                        }}
                      />
                      {/* Focal point crosshair indicator */}
                      <div
                        className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-md"
                        data-testid="focal-point-marker"
                        style={{
                          left: `${entry.focalX}%`,
                          top: `${entry.focalY}%`,
                          backgroundColor: "var(--primary)",
                        }}
                      />
                    </div>
                  </div>
                  <div className="grid gap-3 lg:grid-cols-2">
                    <label className="block text-sm text-[var(--text-secondary)]">
                      Focal X: {entry.focalX}%
                      <input
                        className="mt-1 w-full"
                        max={100}
                        min={0}
                        onChange={(event) =>
                          updateGalleryEntry(index, {
                            focalX: Number(event.target.value),
                          })
                        }
                        type="range"
                        value={entry.focalX}
                      />
                    </label>
                    <label className="block text-sm text-[var(--text-secondary)]">
                      Focal Y: {entry.focalY}%
                      <input
                        className="mt-1 w-full"
                        max={100}
                        min={0}
                        onChange={(event) =>
                          updateGalleryEntry(index, {
                            focalY: Number(event.target.value),
                          })
                        }
                        type="range"
                        value={entry.focalY}
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm font-semibold text-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={index === 0}
                      onClick={() => moveGalleryEntry(index, "up")}
                      type="button"
                    >
                      Move up
                    </button>
                    <button
                      className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm font-semibold text-[var(--primary)] disabled:cursor-not-allowed disabled:opacity-50"
                      disabled={index === galleryEntries.length - 1}
                      onClick={() => moveGalleryEntry(index, "down")}
                      type="button"
                    >
                      Move down
                    </button>
                    <button
                      className="rounded-full border border-[var(--color-error-soft-border)] px-3 py-1.5 text-sm font-semibold text-[var(--color-error)]"
                      onClick={() =>
                        setGalleryEntries((currentEntries) =>
                          currentEntries.filter(
                            (_, currentIndex) => currentIndex !== index,
                          ),
                        )
                      }
                      type="button"
                    >
                      Remove image
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-[var(--border)] bg-[var(--card-bg)] px-5 py-6 text-sm text-[var(--text-secondary)]">
          No gallery images yet. Add a few supporting shots to create rhythm
          through the post and on the detail page.
        </div>
      )}

      <input name="featuredImageUrl" type="hidden" value={featuredImageUrl} />
      <input name="featuredImageAlt" type="hidden" value={featuredImageAlt} />
      <input
        name="galleryEntries"
        type="hidden"
        value={encodedGalleryEntries}
      />
    </div>
  );
}
