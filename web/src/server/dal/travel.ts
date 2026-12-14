import "server-only";

import { and, desc, eq } from "drizzle-orm";

import { postTravelLinks, posts, travelPublishedTrips } from "@/drizzle/schema";
import { getDb } from "@/lib/db";

export type PublishedTrip = {
  id: string;
  collectionId: string;
  slug: string;
  publishedAt: Date;
  showCosts: boolean;
  showReservations: boolean;
  showNotes: boolean;
  publishedByUserId: string;
  createdAt: Date;
  updatedAt: Date;
};

export type PostTravelLink = {
  id: string;
  postId: string;
  targetType: "trip" | "location";
  targetId: string;
  label: string | null;
  createdAt: Date;
};

type Row = typeof travelPublishedTrips.$inferSelect;

function toPublishedTrip(row: Row): PublishedTrip {
  return {
    id: row.id,
    collectionId: row.collectionId,
    slug: row.slug,
    publishedAt: row.publishedAt,
    showCosts: row.showCosts,
    showReservations: row.showReservations,
    showNotes: row.showNotes,
    publishedByUserId: row.publishedByUserId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export async function listPublishedTrips(): Promise<PublishedTrip[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(travelPublishedTrips)
    .orderBy(desc(travelPublishedTrips.publishedAt));

  return rows.map(toPublishedTrip);
}

export async function getPublishedTripBySlug(
  slug: string,
): Promise<PublishedTrip | null> {
  const db = getDb();
  const rows = await db
    .select()
    .from(travelPublishedTrips)
    .where(eq(travelPublishedTrips.slug, slug))
    .limit(1);

  return rows[0] ? toPublishedTrip(rows[0]) : null;
}

export async function getPublishedTripByCollectionId(
  collectionId: string,
): Promise<PublishedTrip | null> {
  const db = getDb();
  const rows = await db
    .select()
    .from(travelPublishedTrips)
    .where(eq(travelPublishedTrips.collectionId, collectionId))
    .limit(1);

  return rows[0] ? toPublishedTrip(rows[0]) : null;
}

export type PublishTripInput = {
  collectionId: string;
  slug: string;
  publishedByUserId: string;
  showCosts?: boolean;
  showReservations?: boolean;
  showNotes?: boolean;
};

/** Upsert the publish allowlist entry for one AdventureLog collection. */
export async function publishTrip(input: PublishTripInput): Promise<void> {
  const db = getDb();
  const now = new Date();
  const existing = await getPublishedTripByCollectionId(input.collectionId);

  if (existing) {
    await db
      .update(travelPublishedTrips)
      .set({
        slug: input.slug,
        showCosts: input.showCosts ?? existing.showCosts,
        showReservations: input.showReservations ?? existing.showReservations,
        showNotes: input.showNotes ?? existing.showNotes,
        updatedAt: now,
      })
      .where(eq(travelPublishedTrips.id, existing.id));
    return;
  }

  await db.insert(travelPublishedTrips).values({
    id: crypto.randomUUID(),
    collectionId: input.collectionId,
    slug: input.slug,
    publishedAt: now,
    showCosts: input.showCosts ?? false,
    showReservations: input.showReservations ?? false,
    showNotes: input.showNotes ?? true,
    publishedByUserId: input.publishedByUserId,
    createdAt: now,
    updatedAt: now,
  });
}

export async function unpublishTrip(collectionId: string): Promise<void> {
  const db = getDb();
  await db
    .delete(travelPublishedTrips)
    .where(eq(travelPublishedTrips.collectionId, collectionId));
}

export type TravelPostOption = {
  id: string;
  title: string;
  slug: string;
};

export async function listTravelPostOptions(): Promise<TravelPostOption[]> {
  const db = getDb();
  return db
    .select({ id: posts.id, title: posts.title, slug: posts.slug })
    .from(posts)
    .orderBy(desc(posts.updatedAt))
    .limit(100);
}

export async function listTravelLinksForPost(
  postId: string,
): Promise<PostTravelLink[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(postTravelLinks)
    .where(eq(postTravelLinks.postId, postId))
    .orderBy(postTravelLinks.createdAt);

  return rows.map((row) => ({
    id: row.id,
    postId: row.postId,
    targetType: row.targetType,
    targetId: row.targetId,
    label: row.label,
    createdAt: row.createdAt,
  }));
}

export type TravelLinkWithPost = PostTravelLink & {
  postTitle: string;
  postSlug: string;
};

/** Every trip/location link, with the post it belongs to. */
export async function listTravelLinksWithPosts(): Promise<
  TravelLinkWithPost[]
> {
  const db = getDb();
  const rows = await db
    .select({
      link: postTravelLinks,
      postTitle: posts.title,
      postSlug: posts.slug,
    })
    .from(postTravelLinks)
    .innerJoin(posts, eq(postTravelLinks.postId, posts.id))
    .orderBy(postTravelLinks.createdAt);

  return rows.map(({ link, postTitle, postSlug }) => ({
    id: link.id,
    postId: link.postId,
    targetType: link.targetType,
    targetId: link.targetId,
    label: link.label,
    createdAt: link.createdAt,
    postTitle,
    postSlug,
  }));
}

export async function addTravelLinkForPost(input: {
  postId: string;
  targetType: "trip" | "location";
  targetId: string;
  label: string | null;
}): Promise<void> {
  const db = getDb();

  await db
    .insert(postTravelLinks)
    .values({
      id: crypto.randomUUID(),
      postId: input.postId,
      targetType: input.targetType,
      targetId: input.targetId,
      label: input.label,
      createdAt: new Date(),
    })
    .onConflictDoNothing();
}

export async function removeTravelLinkForPost(input: {
  postId: string;
  targetType: "trip" | "location";
  targetId: string;
}): Promise<void> {
  const db = getDb();
  await db
    .delete(postTravelLinks)
    .where(
      and(
        eq(postTravelLinks.postId, input.postId),
        eq(postTravelLinks.targetType, input.targetType),
        eq(postTravelLinks.targetId, input.targetId),
      ),
    );
}
