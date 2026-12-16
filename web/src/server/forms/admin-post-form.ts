import { z } from "zod";

import { parseCanonicalTiptapDocument } from "@/lib/content";

export const adminPostFormSchema = z
  .object({
    title: z.string().trim().min(1, "Title is required"),
    slug: z.string().trim().optional().default(""),
    excerpt: z
      .string()
      .trim()
      .max(280, "Excerpt must be 280 characters or fewer")
      .optional()
      .default(""),
    categoryName: z.string().trim().optional().default(""),
    tagNames: z.string().trim().optional().default(""),
    status: z.enum(["draft", "published", "scheduled"]),
    layoutType: z.enum([
      "standard",
      "split-horizontal",
      "split-vertical",
      "hover",
    ]),
    scheduledPublishTime: z.string().trim().optional().default(""),
    scheduledPublishOffsetMinutes: z.string().trim().optional().default(""),
    featuredImageUrl: z.string().trim().optional().default(""),
    featuredImageAlt: z.string().trim().optional().default(""),
    galleryEntries: z.string().trim().optional().default("[]"),
    contentJson: z.string().trim().min(1, "Content is required"),
    seriesTitle: z.string().trim().optional().default(""),
    seriesOrder: z.preprocess(
      (val) => (val === "" || val == null ? undefined : Number(val)),
      z.number().int().positive().optional(),
    ),
    locationName: z.string().trim().optional().default(""),
    externalGalleryUrl: z.string().trim().max(2048).optional().default(""),
    externalGalleryLabel: z.string().trim().max(120).optional().default(""),
    songTitle: z.string().trim().optional().default(""),
    songArtist: z.string().trim().optional().default(""),
    songUrl: z.string().trim().optional().default(""),
  })
  .superRefine((value, ctx) => {
    if (!parseCanonicalTiptapDocument(value.contentJson)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Content must be valid Tiptap JSON",
        path: ["contentJson"],
      });
    }

    if (value.externalGalleryUrl) {
      let parsedUrl: URL | null = null;
      try {
        parsedUrl = new URL(value.externalGalleryUrl);
      } catch {
        parsedUrl = null;
      }
      if (!parsedUrl || parsedUrl.protocol !== "https:") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Album link must be an https URL",
          path: ["externalGalleryUrl"],
        });
      }
    }

    if (value.status === "scheduled") {
      if (!value.scheduledPublishTime) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Scheduled publish time is required for scheduled posts",
          path: ["scheduledPublishTime"],
        });
        return;
      }

      if (Number.isNaN(new Date(value.scheduledPublishTime).getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Scheduled publish time is invalid",
          path: ["scheduledPublishTime"],
        });
      }
    }
  });

export type AdminPostFormValues = z.infer<typeof adminPostFormSchema>;
