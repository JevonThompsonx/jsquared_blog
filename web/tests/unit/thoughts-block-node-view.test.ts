// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";

import { ThoughtsBlock } from "@/lib/tiptap/thoughts-block";

type FakeNode = {
  type: { name: string };
  attrs: Record<string, unknown>;
};

type NodeViewInstance = {
  dom: HTMLElement;
  contentDOM?: HTMLElement;
  update?: (node: FakeNode) => boolean;
};

const addNodeView = (
  ThoughtsBlock.config as unknown as {
    addNodeView?: () => (props: unknown) => NodeViewInstance;
  }
).addNodeView;

function createEditor() {
  const currentNode: FakeNode = {
    type: { name: "thoughtsBlock" },
    attrs: { summary: "Thoughts" },
  };
  const setNodeMarkup = vi.fn(
    (pos: number, _type: unknown, attrs: Record<string, unknown>) => ({
      pos,
      attrs,
    }),
  );
  const dispatch = vi.fn();
  const editor = {
    state: {
      doc: { nodeAt: vi.fn(() => currentNode) },
      tr: { setNodeMarkup },
    },
    view: { dispatch },
  };

  return { editor, setNodeMarkup, dispatch };
}

function renderNodeView(
  editor: ReturnType<typeof createEditor>["editor"],
): NodeViewInstance {
  expect(addNodeView).toBeTypeOf("function");

  return addNodeView!()({
    node: { type: { name: "thoughtsBlock" }, attrs: { summary: "Thoughts" } },
    editor,
    getPos: () => 7,
    HTMLAttributes: {},
    decorations: [],
    innerDecorations: undefined,
    view: editor.view,
  });
}

describe("ThoughtsBlock node view", () => {
  it("exposes an inline-editable summary and the content hole", () => {
    const { editor } = createEditor();

    const nodeView = renderNodeView(editor);
    const summary = nodeView.dom.querySelector("summary");

    expect(summary).not.toBeNull();
    expect(summary?.getAttribute("contenteditable")).toBe("true");
    expect(summary?.textContent).toBe("Thoughts");
    expect(nodeView.contentDOM?.className).toBe("thoughts-block-content");
  });

  it("commits a trimmed summary to the node attributes on blur", () => {
    const { editor, setNodeMarkup, dispatch } = createEditor();

    const nodeView = renderNodeView(editor);
    const summary = nodeView.dom.querySelector("summary") as HTMLElement;

    summary.textContent = "  Camp notes  ";
    summary.dispatchEvent(new Event("blur"));

    expect(setNodeMarkup).toHaveBeenCalledWith(7, undefined, {
      summary: "Camp notes",
    });
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(summary.textContent).toBe("Camp notes");
  });

  it("does not dispatch when the summary is unchanged or blank", () => {
    const { editor, setNodeMarkup, dispatch } = createEditor();

    const nodeView = renderNodeView(editor);
    const summary = nodeView.dom.querySelector("summary") as HTMLElement;

    summary.textContent = "Thoughts";
    summary.dispatchEvent(new Event("blur"));

    expect(setNodeMarkup).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("updates the summary text when the node changes elsewhere", () => {
    const { editor } = createEditor();

    const nodeView = renderNodeView(editor);

    expect(
      nodeView.update?.({
        type: { name: "thoughtsBlock" },
        attrs: { summary: "Later notes" },
      }),
    ).toBe(true);
    expect(nodeView.dom.querySelector("summary")?.textContent).toBe(
      "Later notes",
    );
    expect(nodeView.update?.({ type: { name: "paragraph" }, attrs: {} })).toBe(
      false,
    );
  });
});
