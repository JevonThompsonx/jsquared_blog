export type EditorDraft = {
  contentJson: string;
  savedAt: number;
};

const STORAGE_PREFIX = "j2_editor_draft:";

/** Drafts are keyed by post id so two posts never overwrite each other. */
export function getEditorDraftKey(postId: string | null | undefined): string {
  return `${STORAGE_PREFIX}${postId?.trim() || "new"}`;
}

export function parseEditorDraft(
  raw: string | null | undefined,
): EditorDraft | null {
  if (!raw) {
    return null;
  }

  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== "object" || value === null) {
      return null;
    }

    const record = value as Record<string, unknown>;
    if (
      typeof record.contentJson !== "string" ||
      typeof record.savedAt !== "number" ||
      !Number.isFinite(record.savedAt)
    ) {
      return null;
    }

    return { contentJson: record.contentJson, savedAt: record.savedAt };
  } catch {
    return null;
  }
}

export function readEditorDraft(
  storage: Pick<Storage, "getItem">,
  key: string,
): EditorDraft | null {
  try {
    return parseEditorDraft(storage.getItem(key));
  } catch {
    return null;
  }
}

export function writeEditorDraft(
  storage: Pick<Storage, "setItem">,
  key: string,
  contentJson: string,
  savedAt: number,
): void {
  try {
    storage.setItem(key, JSON.stringify({ contentJson, savedAt }));
  } catch {
    // Quota exceeded or storage disabled: drafts are a convenience, never a blocker.
  }
}

export function clearEditorDraft(
  storage: Pick<Storage, "removeItem">,
  key: string,
): void {
  try {
    storage.removeItem(key);
  } catch {
    // Ignore storage failures.
  }
}

export function formatDraftAge(savedAt: number, now: number): string {
  const seconds = Math.max(0, Math.round((now - savedAt) / 1000));

  if (seconds < 60) {
    return "just now";
  }

  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  }

  const hours = Math.round(minutes / 60);
  if (hours < 24) {
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }

  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
