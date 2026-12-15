"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requireAdminSession } from "@/lib/auth/session";
import { geocodeLocation } from "@/lib/geocode";
import {
  extractIOverlanderPlaceName,
  isIOverlanderHostname,
  parseIOverlanderPlaceUrl,
} from "@/lib/ioverlander";
import { slugify } from "@/lib/utils";
import {
  createAdminWishlistPlace,
  deleteAdminWishlistPlace,
  setWishlistPlaceLinkedPost,
  updateAdminWishlistPlace,
} from "@/server/dal/admin-wishlist-places";
import {
  adminWishlistPlaceFormSchema,
  adminWishlistPlaceIdSchema,
  adminWishlistPlaceUpdateFormSchema,
} from "@/server/forms/admin-wishlist-place";
export async function createWishlistPlaceAction(
  formData: FormData,
): Promise<void> {
  const session = await requireAdminSession();
  if (!session?.user?.id || session.user.role !== "admin") {
    redirect("/admin?error=AccessDenied");
  }

  const parsed = adminWishlistPlaceFormSchema.safeParse({
    name: formData.get("name"),
    locationName: formData.get("locationName"),
    description: formData.get("description"),
    sortOrder: formData.get("sortOrder"),
    visited: formData.get("visited") === "on",
    isPublic: formData.get("isPublic") === "on",
    isPinned: formData.get("isPinned") === "on",
    externalUrl: formData.get("externalUrl"),
    visitedYear: formData.get("visitedYear"),
    imageUrl: formData.get("imageUrl"),
    detailSlug: formData.get("detailSlug"),
    itemType: formData.get("itemType"),
    detailLevel: formData.get("detailLevel"),
    parentId: formData.get("parentId"),
  });

  if (!parsed.success) {
    return;
  }

  const geo = await geocodeLocation(parsed.data.locationName);
  if (!geo) {
    throw new Error(
      "Could not geocode location. Please try a different location name.",
    );
  }

  try {
    // Auto-generate detailSlug for multi-site items that have none
    const detailSlug =
      parsed.data.detailSlug ??
      (parsed.data.itemType === "multi"
        ? slugify(parsed.data.name) || null
        : null);

    await createAdminWishlistPlace({
      ...parsed.data,
      detailSlug,
      latitude: geo.lat,
      longitude: geo.lng,
      zoom: geo.zoom,
      createdByUserId: session.user.id,
    });
  } catch (error) {
    console.error(
      "[admin wishlist] Failed to create wishlist destination",
      error,
    );
    throw new Error("Failed to save wishlist destination");
  }

  try {
    revalidatePath("/admin/wishlist");
    revalidatePath("/wishlist");
  } catch (error) {
    console.error(
      "[admin wishlist] Revalidation failed for /admin/wishlist after create",
      error,
    );
  }
}

export async function updateWishlistPlaceAction(
  formData: FormData,
): Promise<void> {
  const session = await requireAdminSession();
  if (!session?.user?.id || session.user.role !== "admin") {
    redirect("/admin?error=AccessDenied");
  }

  const parsed = adminWishlistPlaceUpdateFormSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    locationName: formData.get("locationName"),
    description: formData.get("description"),
    sortOrder: formData.get("sortOrder"),
    visited: formData.get("visited") === "on",
    isPublic: formData.get("isPublic") === "on",
    isPinned: formData.get("isPinned") === "on",
    externalUrl: formData.get("externalUrl"),
    visitedYear: formData.get("visitedYear"),
    imageUrl: formData.get("imageUrl"),
    detailSlug: formData.get("detailSlug"),
    itemType: formData.get("itemType"),
    detailLevel: formData.get("detailLevel"),
    parentId: formData.get("parentId"),
  });

  if (!parsed.success) {
    return;
  }

  const geo = await geocodeLocation(parsed.data.locationName);
  if (!geo) {
    throw new Error(
      "Could not geocode location. Please try a different location name.",
    );
  }

  try {
    // Auto-generate detailSlug for multi-site items that have none
    const detailSlug =
      parsed.data.detailSlug ??
      (parsed.data.itemType === "multi"
        ? slugify(parsed.data.name) || null
        : null);

    await updateAdminWishlistPlace({
      ...parsed.data,
      detailSlug,
      latitude: geo.lat,
      longitude: geo.lng,
      zoom: geo.zoom,
    });
  } catch (error) {
    console.error(
      "[admin wishlist] Failed to update wishlist destination",
      error,
    );
    throw new Error("Failed to save wishlist destination");
  }

  try {
    revalidatePath("/admin/wishlist");
    revalidatePath(`/admin/wishlist/${parsed.data.id}`);
    revalidatePath("/wishlist");
  } catch (error) {
    console.error(
      "[admin wishlist] Revalidation failed for /admin/wishlist after update",
      error,
    );
  }
}

export async function deleteWishlistPlaceAction(
  formData: FormData,
): Promise<void> {
  const session = await requireAdminSession();
  if (!session?.user?.id || session.user.role !== "admin") {
    redirect("/admin?error=AccessDenied");
  }

  const parsedId = adminWishlistPlaceIdSchema.safeParse(formData.get("id"));
  if (!parsedId.success) {
    return;
  }

  try {
    await deleteAdminWishlistPlace(parsedId.data);
  } catch (error) {
    console.error(
      "[admin wishlist] Failed to delete wishlist destination",
      error,
    );
    throw new Error("Failed to delete wishlist destination");
  }

  try {
    revalidatePath("/admin/wishlist");
    revalidatePath("/wishlist");
  } catch (error) {
    console.error(
      "[admin wishlist] Revalidation failed for /admin/wishlist after delete",
      error,
    );
  }

  redirect("/admin/wishlist");
}

export async function checkOffWishlistPlaceAction(
  formData: FormData,
): Promise<void> {
  const session = await requireAdminSession();
  if (!session?.user?.id || session.user.role !== "admin") {
    redirect("/admin?error=AccessDenied");
  }

  const idParsed = adminWishlistPlaceIdSchema.safeParse(
    (formData.get("id") as string | null)?.trim() ?? "",
  );
  if (!idParsed.success) {
    return;
  }

  const linkedPostIdRaw =
    (formData.get("linkedPostId") as string | null)?.trim() ?? "";
  let linkedPostId: string | null = null;
  if (linkedPostIdRaw) {
    const linkedParsed = adminWishlistPlaceIdSchema.safeParse(linkedPostIdRaw);
    if (!linkedParsed.success) {
      return;
    }
    linkedPostId = linkedParsed.data;
  }

  await setWishlistPlaceLinkedPost(idParsed.data, linkedPostId);

  try {
    revalidatePath("/admin/wishlist");
    revalidatePath(`/admin/wishlist/${idParsed.data}`);
    revalidatePath("/wishlist");
  } catch (error) {
    console.error(
      "[admin wishlist] Revalidation failed for /admin/wishlist after check-off",
      error,
    );
  }
}

const IOVERLANDER_FETCH_TIMEOUT_MS = 10_000;
const IOVERLANDER_MAX_HTML_LENGTH = 200_000;

export async function importIOverlanderPlaceAction(
  formData: FormData,
): Promise<void> {
  const session = await requireAdminSession();
  if (!session?.user?.id || session.user.role !== "admin") {
    redirect("/admin?error=AccessDenied");
  }

  const url = parseIOverlanderPlaceUrl(String(formData.get("url") ?? ""));
  if (!url) {
    redirect(
      `/admin/wishlist?${new URLSearchParams({
        importError: "Enter a valid https iOverlander place URL.",
      }).toString()}`,
    );
  }

  let name: string | null = null;

  try {
    const response = await fetch(url, {
      cache: "no-store",
      headers: { "User-Agent": "J2AdventuresWishlistImport/1.0" },
      redirect: "follow",
      signal: AbortSignal.timeout(IOVERLANDER_FETCH_TIMEOUT_MS),
    });

    if (!response.ok) {
      throw new Error(`iOverlander returned ${response.status}`);
    }

    // A redirect must stay on iOverlander: the host allowlist is what keeps
    // this server-side fetch from being an SSRF primitive.
    if (!isIOverlanderHostname(new URL(response.url).hostname)) {
      throw new Error("iOverlander redirected to another host");
    }

    const html = (await response.text()).slice(0, IOVERLANDER_MAX_HTML_LENGTH);
    name = extractIOverlanderPlaceName(html);
  } catch (error) {
    console.error("[admin wishlist] Failed to import from iOverlander", error);
    redirect(
      `/admin/wishlist?${new URLSearchParams({
        importError:
          "Could not read that iOverlander page. Enter the destination manually.",
      }).toString()}`,
    );
  }

  if (!name) {
    redirect(
      `/admin/wishlist?${new URLSearchParams({
        importError:
          "No place name found on that page. Enter the destination manually.",
      }).toString()}`,
    );
  }

  redirect(
    `/admin/wishlist?${new URLSearchParams({ importName: name, importUrl: url }).toString()}`,
  );
}
