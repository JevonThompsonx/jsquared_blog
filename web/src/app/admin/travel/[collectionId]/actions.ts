"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  AdventureLogUnavailableError,
  addItineraryItem,
  createAdventureLogLocation,
  deleteItineraryItem,
  moveItineraryItem,
} from "@/lib/adventurelog/client";
import { requireAdminSession } from "@/lib/auth/session";

async function requireTravelAdmin(): Promise<void> {
  const session = await requireAdminSession();
  if (session?.user?.role !== "admin") {
    redirect("/admin");
  }
}

const collectionIdSchema = z.string().trim().min(1).max(64);

const dayIndexSchema = z.preprocess(
  (value) => (value === "" || value === null ? null : value),
  z.coerce.number().int().min(1).nullable(),
);

const coordinateSchema = (min: number, max: number) =>
  z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.coerce.number().min(min).max(max),
  );

const addStopSchema = z.object({
  collectionId: collectionIdSchema,
  dayIndex: dayIndexSchema,
  name: z.string().trim().min(1).max(200),
  latitude: coordinateSchema(-90, 90),
  longitude: coordinateSchema(-180, 180),
});

const moveStopSchema = z.object({
  collectionId: collectionIdSchema,
  itemId: z.string().trim().min(1).max(64),
  dayIndex: z.coerce.number().int().min(1),
  order: z.coerce.number().int().min(0),
});

const deleteStopSchema = z.object({
  collectionId: collectionIdSchema,
  itemId: z.string().trim().min(1).max(64),
});

function plannerPath(collectionId: string, error?: string): string {
  const base = `/admin/travel/${collectionId}`;
  return error ? `${base}?error=${error}` : base;
}

function invalidPath(formData: FormData, code: string): string {
  const collectionId = formData.get("collectionId");
  return typeof collectionId === "string" && collectionId
    ? plannerPath(collectionId, code)
    : `/admin/travel?error=${code}`;
}

/**
 * Create an AdventureLog location from a place-search result and place it on
 * the chosen day. Two API writes, one admin action.
 */
export async function addStopAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();

  const parsed = addStopSchema.safeParse({
    collectionId: formData.get("collectionId"),
    dayIndex: formData.get("dayIndex"),
    name: formData.get("name"),
    latitude: formData.get("latitude"),
    longitude: formData.get("longitude"),
  });

  if (!parsed.success) {
    redirect(invalidPath(formData, "invalid-stop"));
  }

  const { collectionId, dayIndex, name, latitude, longitude } = parsed.data;
  let error: string | undefined;

  try {
    const location = await createAdventureLogLocation({
      name,
      description: null,
      latitude,
      longitude,
    });
    await addItineraryItem({
      collectionId,
      contentType: "location",
      objectId: location.id,
      dayIndex,
    });
  } catch (cause) {
    if (cause instanceof AdventureLogUnavailableError) {
      error = "unavailable";
    } else {
      throw cause;
    }
  }

  revalidatePath(plannerPath(collectionId));
  redirect(plannerPath(collectionId, error));
}

export async function moveStopAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();

  const parsed = moveStopSchema.safeParse({
    collectionId: formData.get("collectionId"),
    itemId: formData.get("itemId"),
    dayIndex: formData.get("dayIndex"),
    order: formData.get("order"),
  });

  if (!parsed.success) {
    redirect(invalidPath(formData, "invalid-move"));
  }

  const { collectionId, itemId, dayIndex, order } = parsed.data;
  let error: string | undefined;

  try {
    await moveItineraryItem({ collectionId, itemId, dayIndex, order });
  } catch (cause) {
    if (cause instanceof AdventureLogUnavailableError) {
      error = "unavailable";
    } else {
      throw cause;
    }
  }

  revalidatePath(plannerPath(collectionId));
  redirect(plannerPath(collectionId, error));
}

export async function deleteStopAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();

  const parsed = deleteStopSchema.safeParse({
    collectionId: formData.get("collectionId"),
    itemId: formData.get("itemId"),
  });

  if (!parsed.success) {
    redirect(invalidPath(formData, "invalid-delete"));
  }

  const { collectionId, itemId } = parsed.data;
  let error: string | undefined;

  try {
    await deleteItineraryItem({ collectionId, itemId });
  } catch (cause) {
    if (cause instanceof AdventureLogUnavailableError) {
      error = "unavailable";
    } else {
      throw cause;
    }
  }

  revalidatePath(plannerPath(collectionId));
  redirect(plannerPath(collectionId, error));
}
