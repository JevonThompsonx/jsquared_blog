// @vitest-environment jsdom

import { Editor } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import { afterEach, describe, expect, it } from "vitest";

import { ImageWithCaption } from "@/lib/tiptap/image-with-caption";

let editor: Editor | null = null;

afterEach(() => {
  editor?.destroy();
  editor = null;
});

describe("captioned image in a real editor", () => {
  it("round-trips the caption attribute and deletes when selected", () => {
    editor = new Editor({
      extensions: [StarterKit, ImageWithCaption],
      content: {
        type: "doc",
        content: [
          {
            type: "image",
            attrs: {
              src: "https://res.cloudinary.com/demo/trail.jpg",
              alt: "Trail",
              caption: "Looking back",
            },
          },
        ],
      },
    });

    const image = editor.getJSON().content?.[0];
    expect(image?.attrs?.caption).toBe("Looking back");

    editor.commands.setNodeSelection(0);
    editor.commands.deleteSelection();

    // ProseMirror keeps the document valid with a trailing paragraph, but the
    // captioned image itself is gone.
    expect(
      (editor.getJSON().content ?? []).some((node) => node.type === "image"),
    ).toBe(false);
  });
});
