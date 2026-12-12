import imageCompression from "browser-image-compression";

/**
 * The one compression pipeline for editorial images (inline, featured and
 * gallery). Keeping a single cap avoids the editor and media manager producing
 * different files for the same upload.
 *
 * `useWebWorker: false` is deliberate: browser-image-compression otherwise
 * loads its worker from jsdelivr, which the site's CSP blocks.
 */
export const EDITORIAL_IMAGE_MAX_SIZE_MB = 0.8;
export const EDITORIAL_IMAGE_MAX_DIMENSION = 1920;

export async function compressEditorialImage(file: File): Promise<File> {
  const compressed = await imageCompression(file, {
    maxSizeMB: EDITORIAL_IMAGE_MAX_SIZE_MB,
    maxWidthOrHeight: EDITORIAL_IMAGE_MAX_DIMENSION,
    useWebWorker: false,
    fileType: "image/webp",
    initialQuality: 0.85,
  });

  const fileName = `${file.name.replace(/\.[^.]+$/, "")}.webp`;
  return new File([compressed], fileName, { type: "image/webp" });
}
