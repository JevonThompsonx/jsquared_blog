// @vitest-environment jsdom

import { Editor } from "@tiptap/core";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";

import { renderTiptapJson } from "@/lib/content";

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe("task list in a real editor", () => {
  it("round-trips a checklist to public HTML", () => {
    editor = new Editor({
      extensions: [StarterKit, TaskList, TaskItem.configure({ nested: true })],
    });

    editor.commands.setContent({
      type: "doc",
      content: [
        {
          type: "taskList",
          content: [
            {
              type: "taskItem",
              attrs: { checked: true },
              content: [
                {
                  type: "paragraph",
                  content: [{ type: "text", text: "Pack tent" }],
                },
              ],
            },
          ],
        },
      ],
    });

    const json = editor.getJSON();
    expect(json.content?.[0]?.type).toBe("taskList");

    const html = renderTiptapJson(JSON.stringify(json)) ?? "";
    expect(html).toContain('<ul class="task-list">');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("checked");
    expect(html).toContain("Pack tent");
  });

  it("creates a checklist from the toolbar command", () => {
    editor = new Editor({
      extensions: [StarterKit, TaskList, TaskItem.configure({ nested: true })],
    });

    editor.commands.toggleTaskList();

    expect(editor.getJSON().content?.[0]?.type).toBe("taskList");
  });
});
