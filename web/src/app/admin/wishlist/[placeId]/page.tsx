import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { WishlistPlaceForm } from "@/components/admin/wishlist-place-form";
import { requireAdminSession } from "@/lib/auth/session";
import {
  getAdminWishlistPlaceById,
  listAdminWishlistPlaces,
} from "@/server/dal/admin-wishlist-places";
import { listTravelPostOptions } from "@/server/dal/travel";
import { adminWishlistPlaceIdSchema } from "@/server/forms/admin-wishlist-place";

import {
  checkOffWishlistPlaceAction,
  deleteWishlistPlaceAction,
  updateWishlistPlaceAction,
} from "../actions";

type AdminWishlistDetailPageProps = {
  params: Promise<{ placeId: string }>;
};

export default async function AdminWishlistDetailPage({
  params,
}: AdminWishlistDetailPageProps) {
  const session = await requireAdminSession();
  if (session?.user?.role !== "admin") {
    redirect("/admin");
  }

  const parsedId = adminWishlistPlaceIdSchema.safeParse((await params).placeId);
  if (!parsedId.success) {
    notFound();
  }

  const placeId = parsedId.data;
  const [place, allPlaces, postOptions] = await Promise.all([
    getAdminWishlistPlaceById(placeId),
    listAdminWishlistPlaces(),
    listTravelPostOptions().catch((error) => {
      console.error(
        "[admin wishlist] Failed to load post options for detail page",
        error,
      );
      return [];
    }),
  ]);

  if (!place) {
    notFound();
  }

  const multiPlaces = allPlaces
    .filter((p) => p.itemType === "multi")
    .map((p) => ({ id: p.id, name: p.name }));

  return (
    <main
      id="main-content"
      className="min-h-screen px-4 pb-12 pt-6 sm:px-6 lg:px-8"
      style={{ background: "var(--background)" }}
    >
      <section className="container mx-auto max-w-[min(92rem,calc(100vw-2rem))]">
        <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
              Admin · Wishlist
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--text-primary)]">
              {place.name}
            </h1>
            <p className="mt-3 text-sm text-[var(--text-secondary)]">
              {place.locationName}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {place.isPublic && place.detailSlug ? (
              <Link
                className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)]"
                href={`/wishlist/${place.detailSlug}`}
              >
                View public page
              </Link>
            ) : null}
            <Link
              className="rounded-full border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)]"
              href="/admin/wishlist"
            >
              ← All destinations
            </Link>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl">
            <h2 className="text-xl font-semibold text-[var(--text-primary)]">
              Edit destination
            </h2>
            <WishlistPlaceForm
              action={updateWishlistPlaceAction}
              mode="edit"
              multiPlaces={multiPlaces}
              place={place}
            />
          </section>

          <div className="space-y-6">
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                Link to a published post
              </h2>
              <form
                action={checkOffWishlistPlaceAction}
                className="mt-4 flex flex-wrap items-end gap-3"
                data-testid="admin-wishlist-checkoff-form"
              >
                <input name="id" type="hidden" value={place.id} />
                <label className="block min-w-0 flex-1 text-sm text-[var(--text-secondary)]">
                  <span className="mb-1 block font-medium text-[var(--text-primary)]">
                    Linked post
                  </span>
                  <select
                    className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-sm text-[var(--input-text)]"
                    defaultValue={place.linkedPostId ?? ""}
                    name="linkedPostId"
                  >
                    <option value="">No linked post</option>
                    {postOptions.map((post) => (
                      <option key={post.id} value={post.id}>
                        {post.title}
                      </option>
                    ))}
                    {place.linkedPostId &&
                    !postOptions.some(
                      (post) => post.id === place.linkedPostId,
                    ) ? (
                      <option value={place.linkedPostId}>
                        Current link ({place.linkedPostId})
                      </option>
                    ) : null}
                  </select>
                </label>
                <button
                  className="rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold text-[var(--text-secondary)] transition-colors hover:border-[var(--primary)] hover:text-[var(--primary)]"
                  type="submit"
                >
                  {place.linkedPostId ? "Update link" : "Link post"}
                </button>
              </form>
            </section>

            <section className="rounded-2xl border border-red-500/30 bg-[var(--card-bg)] p-6 shadow-xl">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                Delete destination
              </h2>
              <p className="mt-2 text-sm text-[var(--text-secondary)]">
                This permanently removes the destination from the wishlist.
              </p>
              <form
                action={deleteWishlistPlaceAction}
                className="mt-4"
                data-testid="admin-wishlist-delete-form"
              >
                <input name="id" type="hidden" value={place.id} />
                <button
                  className="rounded-lg border border-red-500/30 px-4 py-2 text-sm font-semibold text-red-600 transition-colors hover:border-red-400 hover:text-red-700"
                  type="submit"
                >
                  Delete destination
                </button>
              </form>
            </section>
          </div>
        </div>
      </section>
    </main>
  );
}
