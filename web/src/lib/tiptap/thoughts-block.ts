import { Node } from "@tiptap/core";

export const DEFAULT_THOUGHTS_BLOCK_SUMMARY = "Thoughts";
export const THOUGHTS_BLOCK_NODE_NAME = "thoughtsBlock";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    thoughtsBlock: {
      insertThoughtsBlock: (summary?: string | null) => ReturnType;
    };
  }
}

export type ThoughtsBlockNode = {
  type: typeof THOUGHTS_BLOCK_NODE_NAME;
  attrs: {
    summary: string;
  };
  content: [{ type: "paragraph" }];
};

export function normalizeThoughtsBlockSummary(
  summary: string | null | undefined,
): string {
  if (typeof summary !== "string") {
    return DEFAULT_THOUGHTS_BLOCK_SUMMARY;
  }

  const trimmed = summary.trim();
  return trimmed || DEFAULT_THOUGHTS_BLOCK_SUMMARY;
}

export function createThoughtsBlockNode(
  summary?: string | null,
): ThoughtsBlockNode {
  return {
    type: THOUGHTS_BLOCK_NODE_NAME,
    attrs: {
      summary: normalizeThoughtsBlockSummary(summary),
    },
    content: [{ type: "paragraph" }],
  };
}

export const ThoughtsBlock = Node.create({
  name: THOUGHTS_BLOCK_NODE_NAME,
  group: "block",
  content: "block+",
  defining: true,

  addAttributes() {
    return {
      summary: {
        default: DEFAULT_THOUGHTS_BLOCK_SUMMARY,
        parseHTML: (element: HTMLElement) => {
          const summary = element.querySelector("summary")?.textContent;
          return normalizeThoughtsBlockSummary(summary);
        },
        renderHTML: (attributes: Record<string, unknown>) => ({
          summary: normalizeThoughtsBlockSummary(
            typeof attributes.summary === "string" ? attributes.summary : null,
          ),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "details" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "details",
      [
        "summary",
        {},
        normalizeThoughtsBlockSummary(
          typeof HTMLAttributes.summary === "string"
            ? HTMLAttributes.summary
            : null,
        ),
      ],
      ["div", { class: "thoughts-block-content" }, 0],
    ];
  },

  addCommands() {
    return {
      insertThoughtsBlock:
        (summary?: string | null) =>
        ({ commands }) =>
          commands.insertContent(createThoughtsBlockNode(summary)),
    };
  },

  // The summary is an attribute, not document content, so it needs an editable
  // surface of its own. The node view keeps the summary inline-editable while
  // the paragraphs below stay in the normal content hole.
  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement("details");
      dom.open = true;
      dom.className = "thoughts-block";

      const summary = document.createElement("summary");
      summary.setAttribute("contenteditable", "true");
      summary.spellcheck = true;
      summary.setAttribute("aria-label", "Thoughts block summary");
      summary.textContent = normalizeThoughtsBlockSummary(node.attrs.summary);

      const commitSummary = () => {
        const next = normalizeThoughtsBlockSummary(summary.textContent);
        summary.textContent = next;

        if (typeof getPos !== "function") {
          return;
        }

        const pos = getPos();
        if (typeof pos !== "number") {
          return;
        }

        const currentNode = editor.state.doc.nodeAt(pos);
        if (
          !currentNode ||
          currentNode.type.name !== THOUGHTS_BLOCK_NODE_NAME
        ) {
          return;
        }

        if (normalizeThoughtsBlockSummary(currentNode.attrs.summary) === next) {
          return;
        }

        editor.view.dispatch(
          editor.state.tr.setNodeMarkup(pos, undefined, {
            ...currentNode.attrs,
            summary: next,
          }),
        );
      };

      summary.addEventListener("blur", commitSummary);
      summary.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          summary.blur();
        }
      });

      const content = document.createElement("div");
      content.className = "thoughts-block-content";
      dom.append(summary, content);

      return {
        dom,
        contentDOM: content,
        update: (updatedNode) => {
          if (updatedNode.type.name !== THOUGHTS_BLOCK_NODE_NAME) {
            return false;
          }

          if (document.activeElement !== summary) {
            summary.textContent = normalizeThoughtsBlockSummary(
              updatedNode.attrs.summary,
            );
          }

          return true;
        },
      };
    };
  },
});
