"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { buildTripSlug } from "@/lib/travel/slug";
import { requireAdminSession } from "@/lib/auth/session";
import {
  addTravelLinkForPost,
  publishTrip,
  removeTravelLinkForPost,
  unpublishTrip,
} from "@/server/dal/travel";

const tripActionSchema = z.object({
  collectionId: z.string().trim().min(1).max(64),
  name: z.string().trim().min(1).max(200),
  slug: z.string().trim().min(1).max(80).optional(),
});

const linkActionSchema = z.object({
  postId: z.string().trim().min(1).max(64),
  collectionId: z.string().trim().min(1).max(64),
  label: z
    .string()
    .trim()
    .max(120)
    .transform((value) => value || null),
});

async function requireTravelAdmin(): Promise<void> {
  const session = await requireAdminSession();
  if (session?.user?.role !== "admin") {
    redirect("/admin");
  }
}

function backToTravel(): never {
  revalidatePath("/admin/travel");
  redirect("/admin/travel");
}

export async function publishTripAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();
  const parsed = tripActionSchema.safeParse({
    collectionId: formData.get("collectionId"),
    name: formData.get("name"),
    slug: formData.get("slug") || undefined,
  });

  if (!parsed.success) {
    redirect("/admin/travel?error=invalid-trip");
  }

  const session = await requireAdminSession();
  if (!session?.user?.id) {
    redirect("/admin/travel?error=no-session");
  }

  await publishTrip({
    collectionId: parsed.data.collectionId,
    slug:
      parsed.data.slug ??
      buildTripSlug(parsed.data.name, parsed.data.collectionId),
    publishedByUserId: session.user.id,
    showCosts: formData.get("showCosts") === "on",
    showReservations: formData.get("showReservations") === "on",
    showNotes: formData.get("showNotes") === "on",
  });

  backToTravel();
}

export async function unpublishTripAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();
  const parsed = tripActionSchema.safeParse({
    collectionId: formData.get("collectionId"),
    name: formData.get("name") || "trip",
  });

  if (!parsed.success) {
    redirect("/admin/travel?error=invalid-trip");
  }

  await unpublishTrip(parsed.data.collectionId);
  backToTravel();
}

export async function linkTripToPostAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();
  const parsed = linkActionSchema.safeParse({
    postId: formData.get("postId"),
    collectionId: formData.get("collectionId"),
    label: formData.get("label") ?? "",
  });

  if (!parsed.success) {
    redirect("/admin/travel?error=invalid-link");
  }

  await addTravelLinkForPost({
    postId: parsed.data.postId,
    targetType: "trip",
    targetId: parsed.data.collectionId,
    label: parsed.data.label,
  });

  backToTravel();
}

export async function unlinkTripFromPostAction(
  formData: FormData,
): Promise<void> {
  await requireTravelAdmin();
  const parsed = linkActionSchema
    .pick({ postId: true, collectionId: true })
    .safeParse({
      postId: formData.get("postId"),
      collectionId: formData.get("collectionId"),
    });

  if (!parsed.success) {
    redirect("/admin/travel?error=invalid-link");
  }

  await removeTravelLinkForPost({
    postId: parsed.data.postId,
    targetType: "trip",
    targetId: parsed.data.collectionId,
  });

  backToTravel();
}
