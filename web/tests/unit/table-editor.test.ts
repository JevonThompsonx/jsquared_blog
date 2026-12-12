// @vitest-environment jsdom

import { Editor } from "@tiptap/core";
import { TableKit } from "@tiptap/extension-table";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";

import { renderTiptapJson } from "@/lib/content";

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe("table in a real editor", () => {
  it("inserts a 3x3 table that round-trips to public HTML", () => {
    editor = new Editor({
      extensions: [
        StarterKit,
        TableKit.configure({ table: { resizable: false } }),
      ],
    });

    editor.commands.insertTable({ rows: 3, cols: 3, withHeaderRow: true });

    const html = renderTiptapJson(JSON.stringify(editor.getJSON())) ?? "";

    expect(html).toContain("<table>");
    expect(html.match(/<tr>/g)).toHaveLength(3);
    expect(html.match(/<th>/g)).toHaveLength(3);
    expect(html.match(/<td>/g)).toHaveLength(6);
  });
});
