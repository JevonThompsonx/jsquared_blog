import { describe, expect, it } from "vitest";

import { isPlainEnter } from "@/lib/keyboard";

describe("isPlainEnter", () => {
  it.each([
    ["a normal Enter", { key: "Enter", isComposing: false, keyCode: 13 }, true],
    ["another key", { key: "a", isComposing: false, keyCode: 65 }, false],
    [
      "Enter during composition",
      { key: "Enter", isComposing: true, keyCode: 229 },
      false,
    ],
    [
      "Safari's late confirming Enter",
      { key: "Enter", isComposing: false, keyCode: 229 },
      false,
    ],
  ])("handles %s", (_label, event, expected) => {
    expect(isPlainEnter(event)).toBe(expected);
  });
});
