"use client";

import { useState } from "react";

import { ImmichPicker } from "@/components/admin/immich-picker";

/** Image URL input with an Immich picker that fills it with copied media. */
export function ImmichImageField({
  defaultValue = "",
}: {
  defaultValue?: string | null;
}): React.JSX.Element {
  const [value, setValue] = useState(defaultValue ?? "");

  return (
    <div className="text-sm text-[var(--text-secondary)]">
      <label className="block">
        <span className="mb-1 block font-medium text-[var(--text-primary)]">
          Image URL{" "}
          <span className="font-normal text-[var(--text-secondary)]">
            (optional HTTPS image)
          </span>
        </span>
        <input
          className="w-full rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-3 py-2 text-[var(--input-text)]"
          name="imageUrl"
          onChange={(event) => setValue(event.target.value)}
          placeholder="https://images.example.com/place.jpg"
          type="url"
          value={value}
        />
      </label>
      <div className="mt-2">
        <ImmichPicker
          buttonLabel="Pick from Immich"
          onSelect={(image) => setValue(image.imageUrl)}
        />
      </div>
    </div>
  );
}
