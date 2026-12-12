// @vitest-environment jsdom

import { describe, expect, it, vi } from "vitest";

import { ImageWithCaption } from "@/lib/tiptap/image-with-caption";

type FakeNode = {
  type: { name: string };
  attrs: Record<string, unknown>;
  nodeSize: number;
};

type NodeViewInstance = {
  dom: HTMLElement;
  update?: (node: FakeNode) => boolean;
  destroy?: () => void;
  stopEvent?: (event: Event) => boolean;
};

const addNodeView = (
  ImageWithCaption.config as unknown as {
    addNodeView?: () => (props: unknown) => NodeViewInstance;
  }
).addNodeView;

function createEditor(attrs: Record<string, unknown> = {}) {
  const currentNode: FakeNode = {
    type: { name: "image" },
    attrs: {
      src: "https://res.cloudinary.com/demo/trail.jpg",
      alt: "Trail",
      title: null,
      caption: null,
      ...attrs,
    },
    nodeSize: 1,
  };
  const setNodeMarkup = vi.fn(
    (pos: number, _type: unknown, nextAttrs: Record<string, unknown>) => ({
      pos,
      attrs: nextAttrs,
    }),
  );
  const dispatch = vi.fn();
  const setNodeSelection = vi.fn();
  const on = vi.fn();
  const off = vi.fn();
  const editor = {
    state: {
      doc: { nodeAt: vi.fn(() => currentNode) },
      tr: { setNodeMarkup },
      selection: { from: 7, to: 8 },
    },
    view: { dispatch },
    commands: { setNodeSelection },
    on,
    off,
  };

  return {
    editor,
    setNodeMarkup,
    dispatch,
    setNodeSelection,
    on,
    off,
    currentNode,
  };
}

function renderNodeView(
  editor: ReturnType<typeof createEditor>["editor"],
  attrs: Record<string, unknown> = {},
): NodeViewInstance {
  expect(addNodeView).toBeTypeOf("function");

  return addNodeView!()({
    node: {
      type: { name: "image" },
      attrs: {
        src: "https://res.cloudinary.com/demo/trail.jpg",
        alt: "Trail",
        title: null,
        caption: null,
        ...attrs,
      },
      nodeSize: 1,
    },
    editor,
    getPos: () => 7,
    HTMLAttributes: {},
    decorations: [],
    innerDecorations: undefined,
    view: editor.view,
  });
}

function getField(dom: HTMLElement, key: string): HTMLInputElement {
  return dom.querySelector(
    `input[data-attribute="${key}"]`,
  ) as HTMLInputElement;
}

describe("ImageWithCaption node view", () => {
  it("exposes an editable caption plus alt and title fields", () => {
    const { editor } = createEditor();

    const nodeView = renderNodeView(editor);
    const caption = nodeView.dom.querySelector("figcaption");

    expect(caption).not.toBeNull();
    expect(caption?.getAttribute("contenteditable")).toBe("true");
    expect(caption?.getAttribute("data-placeholder")).toBe(
      "Add a caption (optional)",
    );
    expect(getField(nodeView.dom, "alt").value).toBe("Trail");
    expect(getField(nodeView.dom, "title").placeholder).toContain("hover");
  });

  it("commits a trimmed caption to the node attributes on blur", () => {
    const { editor, setNodeMarkup, dispatch } = createEditor();

    const nodeView = renderNodeView(editor);
    const caption = nodeView.dom.querySelector("figcaption") as HTMLElement;

    caption.textContent = "  Camp notes  ";
    caption.dispatchEvent(new Event("blur"));

    expect(setNodeMarkup).toHaveBeenCalledWith(7, undefined, {
      src: "https://res.cloudinary.com/demo/trail.jpg",
      alt: "Trail",
      title: null,
      caption: "Camp notes",
    });
    expect(dispatch).toHaveBeenCalledTimes(1);
    expect(caption.textContent).toBe("Camp notes");
  });

  it("commits alt text edits and clears it when blank", () => {
    const { editor, setNodeMarkup, dispatch } = createEditor();

    const nodeView = renderNodeView(editor);
    const alt = getField(nodeView.dom, "alt");

    alt.value = "A rocky trail";
    alt.dispatchEvent(new Event("blur"));
    expect(setNodeMarkup).toHaveBeenLastCalledWith(
      7,
      undefined,
      expect.objectContaining({ alt: "A rocky trail" }),
    );

    alt.value = "   ";
    alt.dispatchEvent(new Event("blur"));
    expect(setNodeMarkup).toHaveBeenLastCalledWith(
      7,
      undefined,
      expect.objectContaining({ alt: null }),
    );
    expect(dispatch).toHaveBeenCalledTimes(2);
  });

  it("does not dispatch when a value is unchanged", () => {
    const { editor, setNodeMarkup, dispatch } = createEditor();

    const nodeView = renderNodeView(editor);
    const alt = getField(nodeView.dom, "alt");

    alt.dispatchEvent(new Event("blur"));
    (nodeView.dom.querySelector("figcaption") as HTMLElement).dispatchEvent(
      new Event("blur"),
    );

    expect(setNodeMarkup).not.toHaveBeenCalled();
    expect(dispatch).not.toHaveBeenCalled();
  });

  it("selects the node when the image is clicked", () => {
    const { editor, setNodeSelection } = createEditor();

    const nodeView = renderNodeView(editor);
    nodeView.dom
      .querySelector("img")
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true }));

    expect(setNodeSelection).toHaveBeenCalledWith(7);
  });

  it("updates from a changed node and rejects other node types", () => {
    const { editor } = createEditor();

    const nodeView = renderNodeView(editor);

    expect(
      nodeView.update?.({
        type: { name: "image" },
        attrs: {
          src: "https://res.cloudinary.com/demo/other.jpg",
          alt: "Other",
          title: "Hover",
          caption: "Later caption",
        },
        nodeSize: 1,
      }),
    ).toBe(true);
    expect(getField(nodeView.dom, "alt").value).toBe("Other");
    expect(nodeView.dom.querySelector("figcaption")?.textContent).toBe(
      "Later caption",
    );
    expect(
      nodeView.update?.({
        type: { name: "paragraph" },
        attrs: {},
        nodeSize: 1,
      }),
    ).toBe(false);
  });

  it("unsubscribes from selection updates on destroy", () => {
    const { editor, off } = createEditor();

    const nodeView = renderNodeView(editor);
    nodeView.destroy?.();

    expect(off).toHaveBeenCalledWith("selectionUpdate", expect.any(Function));
  });

  it("lets the editor handle events outside the caption and controls", () => {
    const { editor } = createEditor();

    const nodeView = renderNodeView(editor);
    const caption = nodeView.dom.querySelector("figcaption") as HTMLElement;
    const img = nodeView.dom.querySelector("img") as HTMLElement;

    expect(nodeView.stopEvent?.({ target: caption } as unknown as Event)).toBe(
      true,
    );
    expect(nodeView.stopEvent?.({ target: img } as unknown as Event)).toBe(
      false,
    );
  });
});
