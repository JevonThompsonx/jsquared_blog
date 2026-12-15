import type { AdminWishlistPlaceRecord } from "@/server/dal/admin-wishlist-places";
import { WishlistLocationAutocomplete } from "@/components/admin/wishlist-location-autocomplete";

type WishlistPlaceFormProps = {
  mode: "create" | "edit";
  action: (formData: FormData) => void | Promise<void>;
  place?: AdminWishlistPlaceRecord | null;
  multiPlaces: Array<{ id: string; name: string }>;
  defaultName?: string;
};

/**
 * One form for both creating and editing a wishlist destination.
 * The create page passes no `place`; the detail page passes the record and
 * submits to the update action.
 */
export function WishlistPlaceForm({
  mode,
  action,
  place = null,
  multiPlaces,
  defaultName = "",
}: WishlistPlaceFormProps) {
  const isEdit = mode === "edit";
  const parentOptions = multiPlaces.filter((mp) => mp.id !== place?.id);

  return (
    <form
      action={action}
      className="space-y-4"
      data-testid={
        isEdit ? "admin-wishlist-update-form" : "admin-wishlist-create-form"
      }
    >
      {isEdit && place ? (
        <input name="id" type="hidden" value={place.id} />
      ) : null}

      <label className="block text-sm text-[var(--text-secondary)]">
        <span className="mb-1 block font-medium text-[var(--text-primary)]">
          Name
        </span>
        <input
          className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
          defaultValue={place?.name ?? defaultName}
          name="name"
          required
          type="text"
        />
      </label>

      <WishlistLocationAutocomplete defaultLocationName={place?.locationName} />

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-[var(--text-primary)]">
          Item type
        </legend>
        <div className="flex flex-wrap gap-4 text-sm text-[var(--text-secondary)]">
          <label className="inline-flex items-center gap-2">
            <input
              defaultChecked={place?.itemType !== "multi"}
              name="itemType"
              type="radio"
              value="single"
            />
            Single location
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              defaultChecked={place?.itemType === "multi"}
              name="itemType"
              type="radio"
              value="multi"
            />
            Multi-site area
          </label>
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Multi-site: a geographic area containing child locations. Requires a
          detail slug.
        </p>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium text-[var(--text-primary)]">
          Detail page level
        </legend>
        <div className="flex flex-wrap gap-4 text-sm text-[var(--text-secondary)]">
          <label className="inline-flex items-center gap-2">
            <input
              defaultChecked={place?.detailLevel !== "name_location"}
              name="detailLevel"
              type="radio"
              value="full_page"
            />
            Full page (image, description, link)
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              defaultChecked={place?.detailLevel === "name_location"}
              name="detailLevel"
              type="radio"
              value="name_location"
            />
            Name &amp; location only
          </label>
        </div>
        <p className="mt-1 text-xs text-[var(--text-secondary)]">
          Name &amp; location: shows just the name and location on the detail
          page.
        </p>
      </fieldset>

      <label className="block text-sm text-[var(--text-secondary)]">
        <span className="mb-1 block font-medium text-[var(--text-primary)]">
          Short description{" "}
          <span className="font-normal text-[var(--text-secondary)]">
            (optional, max 500 chars)
          </span>
        </span>
        <textarea
          className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
          defaultValue={place?.description ?? ""}
          maxLength={500}
          name="description"
          rows={2}
        />
      </label>

      <label className="block text-sm text-[var(--text-secondary)]">
        <span className="mb-1 block font-medium text-[var(--text-primary)]">
          Sort order
        </span>
        <input
          className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
          defaultValue={place?.sortOrder ?? 0}
          name="sortOrder"
          step="1"
          type="number"
        />
      </label>

      <label className="block text-sm text-[var(--text-secondary)]">
        <span className="mb-1 block font-medium text-[var(--text-primary)]">
          Optional link
        </span>
        <input
          className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
          defaultValue={place?.externalUrl ?? ""}
          name="externalUrl"
          placeholder="https://example.com/place-guide"
          type="url"
        />
      </label>

      <label className="block text-sm text-[var(--text-secondary)]">
        <span className="mb-1 block font-medium text-[var(--text-primary)]">
          Visited year{" "}
          <span className="font-normal text-[var(--text-secondary)]">
            (optional)
          </span>
        </span>
        <input
          className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
          defaultValue={place?.visitedYear ?? ""}
          name="visitedYear"
          placeholder="2026"
          step="1"
          type="number"
        />
      </label>

      <label className="block text-sm text-[var(--text-secondary)]">
        <span className="mb-1 block font-medium text-[var(--text-primary)]">
          Image URL{" "}
          <span className="font-normal text-[var(--text-secondary)]">
            (optional HTTPS image)
          </span>
        </span>
        <input
          className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
          defaultValue={place?.imageUrl ?? ""}
          name="imageUrl"
          placeholder="https://images.example.com/place.jpg"
          type="url"
        />
      </label>

      <label className="block text-sm text-[var(--text-secondary)]">
        <span className="mb-1 block font-medium text-[var(--text-primary)]">
          Detail page slug{" "}
          <span className="font-normal text-[var(--text-secondary)]">
            (optional; required for multi-site)
          </span>
        </span>
        <input
          className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
          defaultValue={place?.detailSlug ?? ""}
          name="detailSlug"
          placeholder="banff-gondola"
          type="text"
        />
      </label>

      {parentOptions.length > 0 ? (
        <label className="block text-sm text-[var(--text-secondary)]">
          <span className="mb-1 block font-medium text-[var(--text-primary)]">
            Parent area{" "}
            <span className="font-normal text-[var(--text-secondary)]">
              (optional — assign to a multi-site parent)
            </span>
          </span>
          <select
            className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
            defaultValue={place?.parentId ?? ""}
            name="parentId"
          >
            <option value="">— None —</option>
            {parentOptions.map((mp) => (
              <option key={mp.id} value={mp.id}>
                {mp.name}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <div className="flex flex-wrap gap-4 text-sm text-[var(--text-secondary)]">
        <label className="inline-flex items-center gap-2">
          <input
            defaultChecked={place?.visited ?? false}
            name="visited"
            type="checkbox"
          />
          Visited already
        </label>
        <label className="inline-flex items-center gap-2">
          <input
            defaultChecked={place?.isPublic ?? true}
            name="isPublic"
            type="checkbox"
          />
          Show publicly
        </label>
        <label className="inline-flex items-center gap-2">
          <input
            defaultChecked={place?.isPinned ?? false}
            name="isPinned"
            type="checkbox"
          />
          Pin to top of list
        </label>
      </div>

      <button
        className="btn-primary rounded-lg px-4 py-2 text-sm font-semibold"
        type="submit"
      >
        {isEdit ? "Update destination" : "Save destination"}
      </button>
    </form>
  );
}
