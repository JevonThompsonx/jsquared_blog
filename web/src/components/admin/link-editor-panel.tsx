"use client";

import { useState } from "react";

import { PostLinkPicker } from "@/components/admin/post-link-picker";
import { validateLinkInput } from "@/lib/link-input";

/**
 * Inline link editor: validates the URL (inline error) and can fill the field
 * from the post picker so authors never type `/posts/<slug>` by hand.
 */
export function LinkEditorPanel({
  initialHref,
  onApply,
  onCancel,
}: {
  initialHref: string;
  onApply: (href: string) => void;
  onCancel: () => void;
}): React.JSX.Element {
  const [draft, setDraft] = useState(initialHref);
  const [error, setError] = useState<string | null>(null);

  const apply = () => {
    const result = validateLinkInput(draft);
    if (!result.ok) {
      setError(result.message);
      return;
    }

    onApply(result.href);
  };

  return (
    <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-3">
      <input
        aria-label="Link URL"
        className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text-primary)] sm:min-w-[14rem]"
        onChange={(event) => {
          setDraft(event.target.value);
          setError(null);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            apply();
          }
        }}
        placeholder="https://example.com, /posts/slug or #section"
        value={draft}
      />
      <button
        className="rounded-md bg-[var(--primary)] px-3 py-2 text-sm font-semibold text-[var(--on-primary)]"
        onClick={apply}
        type="button"
      >
        Apply link
      </button>
      <button
        className="rounded-md border border-[var(--border)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)]"
        onClick={onCancel}
        type="button"
      >
        Cancel
      </button>
      <button
        className="rounded-md border border-[var(--border)] px-3 py-2 text-sm font-semibold text-[var(--text-secondary)]"
        onClick={() => onApply("")}
        type="button"
      >
        Remove link
      </button>

      {error ? (
        <p className="w-full text-sm text-[var(--color-error)]" role="alert">
          {error}
        </p>
      ) : null}

      <PostLinkPicker
        onPick={(href) => {
          setDraft(href);
          setError(null);
        }}
      />
    </div>
  );
}
