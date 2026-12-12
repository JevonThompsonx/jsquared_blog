import { z } from "zod";

// Avatars are uploaded to Cloudinary (or served by Supabase); anything else is
// an external tracking/mixed-content vector.
const ALLOWED_AVATAR_HOSTS = ["cloudinary.com", "supabase.co"];

export function isAllowedAvatarUrl(value: string): boolean {
  try {
    const url = new URL(value);

    if (url.protocol !== "https:") {
      return false;
    }

    return ALLOWED_AVATAR_HOSTS.some(
      (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
    );
  } catch {
    return false;
  }
}

export const patchProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Display name is required")
    .max(50, "Display name must be 50 characters or less")
    .optional(),
  avatarUrl: z
    .union([
      z.string().url("Must be a valid URL starting with http"),
      z.literal(""),
      z.null(),
    ])
    .optional()
    .transform((v) => (v === "" ? null : v))
    .refine((v) => v == null || isAllowedAvatarUrl(v), {
      message: "Avatar must be hosted on Cloudinary or Supabase",
    }),
  themePreference: z.string().max(200).nullable().optional(),
});

export type PatchProfileValues = z.infer<typeof patchProfileSchema>;
