"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  AdventureLogUnavailableError,
  addItineraryItem,
  createAdventureLogLocation,
  createChecklist,
  createDay,
  createLodging,
  createNote,
  createTransportation,
  deleteItineraryItem,
  getTripDetail,
  moveItineraryItem,
  updateChecklist,
} from "@/lib/adventurelog/client";
import { requireAdminSession } from "@/lib/auth/session";

async function requireTravelAdmin(): Promise<void> {
  const session = await requireAdminSession();
  if (session?.user?.role !== "admin") {
    redirect("/admin");
  }
}

const collectionIdSchema = z.string().trim().min(1).max(64);

const recordIdSchema = z.string().trim().min(1).max(64);

const dayIndexSchema = z.preprocess(
  (value) => (value === "" || value === null ? null : value),
  z.coerce.number().int().min(1).nullable(),
);

const coordinateSchema = (min: number, max: number) =>
  z.preprocess(
    (value) => (value === "" || value === null ? undefined : value),
    z.coerce.number().min(min).max(max),
  );

const optionalText = (max: number) =>
  z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? null : value,
    z.string().trim().max(max).nullable().optional(),
  );

const timeSchema = z.preprocess(
  (value) => (value === "" || value === null ? null : value),
  z
    .string()
    .regex(/^\d{2}:\d{2}(:\d{2})?$/)
    .nullable(),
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
  itemId: recordIdSchema,
  dayIndex: z.coerce.number().int().min(1),
  order: z.coerce.number().int().min(0),
});

const deleteStopSchema = z.object({
  collectionId: collectionIdSchema,
  itemId: recordIdSchema,
});

const itemTimesSchema = z.object({
  collectionId: collectionIdSchema,
  itemId: recordIdSchema,
  dayIndex: z.coerce.number().int().min(1),
  order: z.coerce.number().int().min(0),
  startTime: timeSchema,
  endTime: timeSchema,
});

const createDaySchema = z.object({
  collectionId: collectionIdSchema,
  name: optionalText(200),
  position: z.preprocess(
    (value) => (value === "" || value === null ? null : value),
    z.coerce.number().int().min(1).nullable(),
  ),
});

const createNoteSchema = z.object({
  collectionId: collectionIdSchema,
  name: z.string().trim().min(1).max(200),
  content: optionalText(10_000),
});

const createChecklistSchema = z.object({
  collectionId: collectionIdSchema,
  name: z.string().trim().min(1).max(200),
  items: optionalText(5_000),
});

const toggleChecklistItemSchema = z.object({
  collectionId: collectionIdSchema,
  checklistId: recordIdSchema,
  itemId: recordIdSchema,
});

const createLodgingSchema = z.object({
  collectionId: collectionIdSchema,
  name: z.string().trim().min(1).max(200),
  location: optionalText(200),
  checkIn: optionalText(40),
  checkOut: optionalText(40),
});

const createTransportSchema = z.object({
  collectionId: collectionIdSchema,
  name: z.string().trim().min(1).max(200),
  type: z.string().trim().min(1).max(40),
  fromLocation: optionalText(200),
  toLocation: optionalText(200),
  date: optionalText(40),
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
 * Run one AdventureLog write, then land back on the planner. A service
 * failure becomes a query flag instead of an error page; anything else is a
 * real bug and keeps propagating.
 */
async function finishPlannerWrite(
  collectionId: string,
  write: () => Promise<unknown>,
): Promise<never> {
  let error: string | undefined;

  try {
    await write();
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

  await finishPlannerWrite(collectionId, async () => {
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
  });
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
  await finishPlannerWrite(collectionId, () =>
    moveItineraryItem({ collectionId, itemId, dayIndex, order }),
  );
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
  await finishPlannerWrite(collectionId, () =>
    deleteItineraryItem({ collectionId, itemId }),
  );
}

export async function updateItemTimesAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();

  const parsed = itemTimesSchema.safeParse({
    collectionId: formData.get("collectionId"),
    itemId: formData.get("itemId"),
    dayIndex: formData.get("dayIndex"),
    order: formData.get("order"),
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
  });

  if (!parsed.success) {
    redirect(invalidPath(formData, "invalid-times"));
  }

  const { collectionId, itemId, dayIndex, order, startTime, endTime } =
    parsed.data;
  await finishPlannerWrite(collectionId, () =>
    moveItineraryItem({
      collectionId,
      itemId,
      dayIndex,
      order,
      startTime,
      endTime,
    }),
  );
}

export async function createDayAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();

  const parsed = createDaySchema.safeParse({
    collectionId: formData.get("collectionId"),
    name: formData.get("name"),
    position: formData.get("position"),
  });

  if (!parsed.success) {
    redirect(invalidPath(formData, "invalid-day"));
  }

  const { collectionId, name, position } = parsed.data;
  await finishPlannerWrite(collectionId, () =>
    createDay({ collectionId, name, position }),
  );
}

export async function createNoteAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();

  const parsed = createNoteSchema.safeParse({
    collectionId: formData.get("collectionId"),
    name: formData.get("name"),
    content: formData.get("content"),
  });

  if (!parsed.success) {
    redirect(invalidPath(formData, "invalid-note"));
  }

  const { collectionId, name, content } = parsed.data;
  await finishPlannerWrite(collectionId, () =>
    createNote({ collectionId, name, content }),
  );
}

export async function createChecklistAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();

  const parsed = createChecklistSchema.safeParse({
    collectionId: formData.get("collectionId"),
    name: formData.get("name"),
    items: formData.get("items"),
  });

  if (!parsed.success) {
    redirect(invalidPath(formData, "invalid-checklist"));
  }

  const { collectionId, name, items } = parsed.data;
  const lines = (items ?? "")
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => ({ name: line, isChecked: false }));

  await finishPlannerWrite(collectionId, () =>
    createChecklist({ collectionId, name, items: lines }),
  );
}

/**
 * Flip one checklist item. The current checklist is read first so the saved
 * payload keeps every item id instead of trusting the browser.
 */
export async function toggleChecklistItemAction(
  formData: FormData,
): Promise<void> {
  await requireTravelAdmin();

  const parsed = toggleChecklistItemSchema.safeParse({
    collectionId: formData.get("collectionId"),
    checklistId: formData.get("checklistId"),
    itemId: formData.get("itemId"),
  });

  if (!parsed.success) {
    redirect(invalidPath(formData, "invalid-checklist"));
  }

  const { collectionId, checklistId, itemId } = parsed.data;

  await finishPlannerWrite(collectionId, async () => {
    const trip = await getTripDetail(collectionId);
    const checklist = trip.checklists.find((entry) => entry.id === checklistId);
    const target = checklist?.items.find((item) => item.id === itemId);

    if (!checklist || !target) {
      throw new AdventureLogUnavailableError(
        "invalid_response",
        "Checklist item not found",
      );
    }

    await updateChecklist({
      checklistId,
      items: checklist.items.map((item) => ({
        id: item.id,
        name: item.name,
        isChecked: item.id === itemId ? !item.isChecked : item.isChecked,
      })),
    });
  });
}

export async function createLodgingAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();

  const parsed = createLodgingSchema.safeParse({
    collectionId: formData.get("collectionId"),
    name: formData.get("name"),
    location: formData.get("location"),
    checkIn: formData.get("checkIn"),
    checkOut: formData.get("checkOut"),
  });

  if (!parsed.success) {
    redirect(invalidPath(formData, "invalid-lodging"));
  }

  const { collectionId, name, location, checkIn, checkOut } = parsed.data;
  await finishPlannerWrite(collectionId, () =>
    createLodging({ collectionId, name, location, checkIn, checkOut }),
  );
}

export async function createTransportAction(formData: FormData): Promise<void> {
  await requireTravelAdmin();

  const parsed = createTransportSchema.safeParse({
    collectionId: formData.get("collectionId"),
    name: formData.get("name"),
    type: formData.get("type"),
    fromLocation: formData.get("fromLocation"),
    toLocation: formData.get("toLocation"),
    date: formData.get("date"),
  });

  if (!parsed.success) {
    redirect(invalidPath(formData, "invalid-transport"));
  }

  const { collectionId, name, type, fromLocation, toLocation, date } =
    parsed.data;
  await finishPlannerWrite(collectionId, () =>
    createTransportation({
      collectionId,
      name,
      type,
      fromLocation,
      toLocation,
      date,
    }),
  );
}
