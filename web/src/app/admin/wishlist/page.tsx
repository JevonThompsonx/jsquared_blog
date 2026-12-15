import Link from "next/link";
import { redirect } from "next/navigation";

import { WishlistPlaceForm } from "@/components/admin/wishlist-place-form";
import { requireAdminSession } from "@/lib/auth/session";
import {
  listAdminWishlistPlaces,
  type AdminWishlistPlaceRecord,
} from "@/server/dal/admin-wishlist-places";
import {
  listTravelPostOptions,
  type TravelPostOption,
} from "@/server/dal/travel";

import {
  createWishlistPlaceAction,
  importIOverlanderPlaceAction,
} from "./actions";

type WishlistSearchParams = Record<string, string | string[] | undefined>;

function getSingleParam(
  params: WishlistSearchParams,
  key: string,
): string | null {
  const value = params[key];
  return Array.isArray(value) ? (value[0] ?? null) : (value ?? null);
}

export default async function AdminWishlistPage({
  searchParams,
}: {
  searchParams?: Promise<WishlistSearchParams>;
} = {}) {
  const session = await requireAdminSession();
  if (session?.user?.role !== "admin") {
    redirect("/admin");
  }

  const params = (await searchParams) ?? {};
  const importName = getSingleParam(params, "importName") ?? "";
  const importUrl = getSingleParam(params, "importUrl") ?? "";
  const importError = getSingleParam(params, "importError");

  let places: AdminWishlistPlaceRecord[] = [];
  let wishlistLoadFailed = false;

  try {
    places = await listAdminWishlistPlaces();
  } catch (error) {
    console.error("[admin wishlist] Failed to load wishlist places", error);
    wishlistLoadFailed = true;
  }

  let postOptions: TravelPostOption[] = [];
  try {
    postOptions = await listTravelPostOptions();
  } catch (error) {
    console.error("[admin wishlist] Failed to load post options", error);
  }

  // Multi-site parent options (for parentId dropdown)
  const multiPlaces = places
    .filter((p) => p.itemType === "multi")
    .map((p) => ({ id: p.id, name: p.name }));

  return (
    <main
      id="main-content"
      className="min-h-screen px-4 pb-12 pt-6 sm:px-6 lg:px-8"
      style={{ background: "var(--background)" }}
    >
      <section className="container mx-auto max-w-[min(92rem,calc(100vw-2rem))]">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[var(--accent)]">
              Admin
            </p>
            <h1 className="mt-1 text-3xl font-bold text-[var(--text-primary)]">
              Travel wishlist
            </h1>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[var(--text-secondary)]">
              Track future destinations with validated coordinates, optional
              photos, and optional detail pages for the public wishlist.
            </p>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,28rem)_minmax(0,1fr)]">
          {wishlistLoadFailed ? (
            <section className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl">
              <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                Wishlist unavailable
              </h2>
              <p className="mt-3 text-sm leading-7 text-[var(--text-secondary)]">
                The current wishlist data could not be loaded, so editing is
                temporarily disabled to avoid making changes without the latest
                state.
              </p>
            </section>
          ) : (
            <div className="space-y-6">
              <form
                action={importIOverlanderPlaceAction}
                className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl"
                data-testid="admin-wishlist-import-form"
              >
                <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                  Import from iOverlander
                </h2>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Paste an iOverlander place URL to prefill the form below.
                  Nothing is saved until you submit it.
                </p>
                {importError ? (
                  <p
                    className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-700"
                    role="alert"
                  >
                    {importError}
                  </p>
                ) : null}
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <label className="block min-w-0 flex-1 text-sm text-[var(--text-secondary)]">
                    <span className="mb-1 block font-medium text-[var(--text-primary)]">
                      iOverlander URL
                    </span>
                    <input
                      className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
                      defaultValue={importUrl}
                      name="url"
                      placeholder="https://www.ioverlander.com/places/..."
                      required
                      type="url"
                    />
                  </label>
                  <button
                    className="btn-primary rounded-lg px-4 py-2 text-sm font-semibold"
                    type="submit"
                  >
                    Prefill form
                  </button>
                </div>
              </form>

              <section
                className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-xl"
                data-testid="admin-wishlist-form"
              >
                <h2 className="text-xl font-semibold text-[var(--text-primary)]">
                  Add destination
                </h2>
                <WishlistPlaceForm
                  action={createWishlistPlaceAction}
                  defaultName={importName}
                  mode="create"
                  multiPlaces={multiPlaces}
                />
              </section>
            </div>
          )}

          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-xl">
            {wishlistLoadFailed ? (
              <p className="px-6 py-10 text-center text-sm text-[var(--text-secondary)]">
                Wishlist data is temporarily unavailable. Please try again
                later.
              </p>
            ) : places.length === 0 ? (
              <p className="px-6 py-10 text-center text-sm text-[var(--text-secondary)]">
                No wishlist destinations yet.
              </p>
            ) : (
              <ul
                className="divide-y divide-[var(--border)]"
                data-testid="admin-wishlist-list"
              >
                {places.map((place) => {
                  const linkedPost = postOptions.find(
                    (post) => post.id === place.linkedPostId,
                  );
                  return (
                    <li
                      id={`place-${place.id}`}
                      key={place.id}
                      className="px-6 py-5"
                      data-place-id={place.id}
                      data-testid="admin-wishlist-row"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="text-lg font-semibold text-[var(--text-primary)]">
                              {place.name}
                            </h2>
                            {place.itemType === "multi" ? (
                              <span
                                className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]"
                                data-testid="admin-wishlist-multi-badge"
                              >
                                Multi-site
                              </span>
                            ) : null}
                            {place.isPublic ? (
                              <span
                                className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]"
                                data-testid="admin-wishlist-public-badge"
                              >
                                Public
                              </span>
                            ) : null}
                            {place.isPinned ? (
                              <span
                                className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]"
                                data-testid="admin-wishlist-pinned-badge"
                              >
                                📌 Pinned
                              </span>
                            ) : null}
                            {place.visited ? (
                              <span
                                className="rounded-full border border-[var(--border)] px-2 py-0.5 text-xs font-semibold text-[var(--text-secondary)]"
                                data-testid="admin-wishlist-visited-badge"
                              >
                                Visited
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-2 text-sm text-[var(--text-secondary)]">
                            {place.locationName}
                          </p>
                          {place.parentId ? (
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                              Child of:{" "}
                              {places.find((p) => p.id === place.parentId)
                                ?.name ?? place.parentId}
                            </p>
                          ) : null}
                          {place.description ? (
                            <p className="mt-1 text-sm text-[var(--text-secondary)]">
                              {place.description}
                            </p>
                          ) : null}
                          {place.visitedYear ? (
                            <p className="mt-1 text-xs text-[var(--accent)]">
                              Visited year: {place.visitedYear}
                            </p>
                          ) : null}
                          {place.detailSlug ? (
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                              Detail page: /wishlist/{place.detailSlug}
                            </p>
                          ) : null}
                          {linkedPost ? (
                            <p className="mt-1 text-xs text-[var(--text-secondary)]">
                              Linked post: {linkedPost.title}
                            </p>
                          ) : null}
                          <p className="mt-1 text-xs text-[var(--text-secondary)]">
                            {place.locationLat.toFixed(4)},{" "}
                            {place.locationLng.toFixed(4)} · zoom{" "}
                            {place.locationZoom} · sort {place.sortOrder}
                          </p>
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-3">
                          {place.externalUrl ? (
                            <a
                              className="text-sm font-semibold text-[var(--accent)] underline-offset-4 hover:underline"
                              href={place.externalUrl}
                              rel="noreferrer"
                              target="_blank"
                            >
                              Open link
                            </a>
                          ) : null}
                          <Link
                            className="rounded-full border border-[var(--border)] px-3 py-1.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--accent-soft)]"
                            data-testid="admin-wishlist-edit-link"
                            href={`/admin/wishlist/${place.id}`}
                          >
                            Edit destination
                          </Link>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>
    </main>
  );
}
