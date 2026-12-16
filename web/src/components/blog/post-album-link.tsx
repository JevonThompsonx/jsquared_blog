/**
 * A public link to an external photo album (for example an Immich share).
 * Rendered as a small pill so it reads as an attachment, not prose.
 */
export function PostAlbumLink({
  label,
  url,
}: {
  label?: string | null;
  url?: string | null;
}) {
  if (!url) {
    return null;
  }

  return (
    <div className="not-prose">
      <a
        className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm font-semibold text-[var(--accent)] transition-colors hover:border-[var(--primary)] hover:bg-[var(--accent-soft)]"
        href={url}
        rel="noopener noreferrer"
        target="_blank"
      >
        <svg
          aria-hidden="true"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          viewBox="0 0 24 24"
          xmlns="http://www.w3.org/2000/svg"
        >
          <rect height="18" rx="2" width="18" x="3" y="3" />
          <circle cx="9" cy="9" r="2" />
          <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
        </svg>
        {label || "View photo album"}
      </a>
    </div>
  );
}
