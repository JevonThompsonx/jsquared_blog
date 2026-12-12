import { describe, expect, it, vi } from "vitest";

import {
  clearEditorDraft,
  formatDraftAge,
  getEditorDraftKey,
  parseEditorDraft,
  readEditorDraft,
  writeEditorDraft,
} from "@/lib/editor-draft";

function createFakeStorage() {
  const items = new Map<string, string>();
  return {
    getItem: vi.fn((key: string) => items.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      items.set(key, value);
    }),
    removeItem: vi.fn((key: string) => {
      items.delete(key);
    }),
    items,
  };
}

describe("getEditorDraftKey", () => {
  it("is per post and falls back to new", () => {
    expect(getEditorDraftKey("post-1")).toBe("j2_editor_draft:post-1");
    expect(getEditorDraftKey("  post-2  ")).toBe("j2_editor_draft:post-2");
    expect(getEditorDraftKey(null)).toBe("j2_editor_draft:new");
    expect(getEditorDraftKey("")).toBe("j2_editor_draft:new");
  });
});

describe("parseEditorDraft", () => {
  it("accepts a stored draft", () => {
    expect(
      parseEditorDraft(
        JSON.stringify({ contentJson: '{"type":"doc"}', savedAt: 123 }),
      ),
    ).toEqual({
      contentJson: '{"type":"doc"}',
      savedAt: 123,
    });
  });

  it.each([
    null,
    "",
    "not-json",
    JSON.stringify({ contentJson: "x" }),
    JSON.stringify({ savedAt: 123 }),
    JSON.stringify({ contentJson: 5, savedAt: 123 }),
    JSON.stringify({ contentJson: "x", savedAt: "now" }),
    JSON.stringify({ contentJson: "x", savedAt: Number.NaN }),
  ])("rejects %s", (raw) => {
    expect(parseEditorDraft(raw)).toBeNull();
  });
});

describe("draft storage", () => {
  it("round-trips through read and write", () => {
    const storage = createFakeStorage();
    const key = getEditorDraftKey("post-1");

    writeEditorDraft(storage, key, '{"type":"doc"}', 456);

    expect(storage.setItem).toHaveBeenCalledWith(
      key,
      JSON.stringify({ contentJson: '{"type":"doc"}', savedAt: 456 }),
    );
    expect(readEditorDraft(storage, key)).toEqual({
      contentJson: '{"type":"doc"}',
      savedAt: 456,
    });
  });

  it("clears a draft", () => {
    const storage = createFakeStorage();
    const key = getEditorDraftKey("post-1");
    writeEditorDraft(storage, key, "x", 1);

    clearEditorDraft(storage, key);

    expect(readEditorDraft(storage, key)).toBeNull();
  });

  it("never throws when storage is unavailable", () => {
    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("quota");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };

    expect(readEditorDraft(throwing, "k")).toBeNull();
    expect(() => writeEditorDraft(throwing, "k", "x", 1)).not.toThrow();
    expect(() => clearEditorDraft(throwing, "k")).not.toThrow();
  });
});

describe("formatDraftAge", () => {
  it.each([
    [1_000, "just now"],
    [30_000, "just now"],
    [1_800_000, "30 minutes ago"],
    [60_000, "1 minute ago"],
    [3_600_000, "1 hour ago"],
    [86_400_000, "1 day ago"],
    [2 * 86_400_000, "2 days ago"],
  ])("formats %i ms", (elapsed, expected) => {
    expect(formatDraftAge(1_000_000 - elapsed, 1_000_000)).toBe(expected);
  });

  it("clamps future timestamps", () => {
    expect(formatDraftAge(2_000, 1_000)).toBe("just now");
  });
});
