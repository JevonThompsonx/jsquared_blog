import { Node } from "@tiptap/core";

import {
  createThoughtsBlockNode,
  DEFAULT_THOUGHTS_BLOCK_SUMMARY,
  normalizeThoughtsBlockSummary,
  THOUGHTS_BLOCK_NODE_NAME,
} from "@/lib/tiptap/thoughts-block-shared";
import { isPlainEnter } from "@/lib/keyboard";

export {
  createThoughtsBlockNode,
  DEFAULT_THOUGHTS_BLOCK_SUMMARY,
  normalizeThoughtsBlockSummary,
  THOUGHTS_BLOCK_NODE_NAME,
  type ThoughtsBlockNode,
} from "@/lib/tiptap/thoughts-block-shared";

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    thoughtsBlock: {
      insertThoughtsBlock: (summary?: string | null) => ReturnType;
    };
  }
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
        if (isPlainEnter(event)) {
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
