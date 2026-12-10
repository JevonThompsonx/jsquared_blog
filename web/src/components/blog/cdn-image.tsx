"use client";

import Image, { type ImageProps } from "next/image";

import { cdnImageLoader } from "@/lib/cloudinary/transform";

type CdnImageProps = Omit<ImageProps, "loader">;

// Hosts allowed by next.config.ts `images.remotePatterns`. Anything else would
// make next/image throw at render time (e.g. an admin-pasted wishlist image),
// so those sources fall back to a plain <img>.
const OPTIMIZABLE_HOSTS = [
  "res.cloudinary.com",
  "cloudinary.com",
  "placehold.co",
  "images.unsplash.com",
  "imagedelivery.net",
  "supabase.co",
  "avatars.githubusercontent.com",
];

function isOptimizableSource(src: ImageProps["src"]): boolean {
  if (typeof src !== "string") {
    return true; // statically imported local image
  }
  if (src.startsWith("/")) {
    return true; // local public/media path
  }

  try {
    const { hostname } = new URL(src);
    return OPTIMIZABLE_HOSTS.some(
      (host) => hostname === host || hostname.endsWith(`.${host}`),
    );
  } catch {
    return false;
  }
}

/**
 * Client boundary for images.
 *
 * `next/image` is a Client Component, so a `loader` function cannot be passed
 * from a Server Component (React throws "Functions cannot be passed directly to
 * Client Components"). This wrapper owns the function and only uses the
 * Cloudinary loader for Cloudinary sources; local/other images keep Next's
 * default optimizer.
 */
export function CdnImage({ src, ...props }: CdnImageProps) {
  const useCloudinaryLoader =
    typeof src === "string" && src.includes("res.cloudinary.com");

  if (typeof src === "string" && !isOptimizableSource(src)) {
    const { alt, className, fill, height, loading, sizes, width } = props;
    const testId = (props as Record<string, unknown>)["data-testid"] as
      string | undefined;

    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        alt={alt}
        className={className}
        data-testid={testId}
        height={typeof height === "number" ? height : undefined}
        loading={loading ?? "lazy"}
        sizes={sizes}
        src={src}
        style={
          fill
            ? { position: "absolute", inset: 0, width: "100%", height: "100%" }
            : undefined
        }
        width={typeof width === "number" ? width : undefined}
      />
    );
  }

  return (
    <Image
      {...props}
      loader={useCloudinaryLoader ? cdnImageLoader : undefined}
      src={src}
    />
  );
}
