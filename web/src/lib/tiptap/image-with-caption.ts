import Image from "@tiptap/extension-image";
import { isPlainEnter } from "@/lib/keyboard";

export const IMAGE_NODE_NAME = "image";

export function normalizeImageCaption(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Extends the stock image node with a `caption` attribute and an editor node
 * view that keeps alt, title and caption editable after insertion.
 *
 * The public HTML is produced by the renderer in `@/lib/content` (image nodes
 * with a caption become `<figure><img><figcaption>`), so this view only has to
 * be usable in the admin editor.
 */
export const ImageWithCaption = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      caption: {
        default: null,
        parseHTML: (element: HTMLElement) => {
          const fromFigure = element
            .closest?.("figure")
            ?.querySelector("figcaption")?.textContent;
          return (
            normalizeImageCaption(
              fromFigure ?? element.getAttribute("data-caption"),
            ) || null
          );
        },
        renderHTML: (attributes: Record<string, unknown>) => {
          const caption = normalizeImageCaption(attributes.caption);
          return caption ? { "data-caption": caption } : {};
        },
      },
    };
  },

  addNodeView() {
    return ({ node, editor, getPos }) => {
      const dom = document.createElement("figure");
      dom.className = "editor-image";
      dom.setAttribute("contenteditable", "false");

      const img = document.createElement("img");
      img.className = "editor-image-preview";
      img.src = typeof node.attrs.src === "string" ? node.attrs.src : "";
      img.alt = typeof node.attrs.alt === "string" ? node.attrs.alt : "";

      const caption = document.createElement("figcaption");
      caption.className = "editor-image-caption";
      caption.setAttribute("contenteditable", "true");
      caption.spellcheck = true;
      caption.setAttribute("role", "textbox");
      caption.setAttribute("aria-label", "Image caption");
      caption.dataset.placeholder = "Add a caption (optional)";
      caption.textContent = normalizeImageCaption(node.attrs.caption);

      const controls = document.createElement("div");
      controls.className = "editor-image-controls";
      controls.hidden = true;

      const makeField = (
        key: "alt" | "title",
        labelText: string,
        placeholder: string,
      ) => {
        const label = document.createElement("label");
        label.className = "editor-image-field";
        const span = document.createElement("span");
        span.textContent = labelText;
        const input = document.createElement("input");
        input.type = "text";
        input.dataset.attribute = key;
        input.placeholder = placeholder;
        input.value =
          typeof node.attrs[key] === "string" ? node.attrs[key] : "";
        label.append(span, input);
        return { label, input };
      };

      const alt = makeField(
        "alt",
        "Alt text",
        "Describe the image for screen readers",
      );
      const title = makeField("title", "Title", "Shown on hover (optional)");
      controls.append(alt.label, title.label);

      const commitAttribute = (key: string, rawValue: string) => {
        if (typeof getPos !== "function") {
          return;
        }

        const pos = getPos();
        if (typeof pos !== "number") {
          return;
        }

        const currentNode = editor.state.doc.nodeAt(pos);
        if (!currentNode || currentNode.type.name !== IMAGE_NODE_NAME) {
          return;
        }

        const next = rawValue.trim() || null;
        const current =
          typeof currentNode.attrs[key] === "string"
            ? currentNode.attrs[key]
            : null;
        if (current === next) {
          return;
        }

        editor.view.dispatch(
          editor.state.tr.setNodeMarkup(pos, undefined, {
            ...currentNode.attrs,
            [key]: next,
          }),
        );
      };

      const commitCaption = () => {
        const next = normalizeImageCaption(caption.textContent);
        caption.textContent = next;
        commitAttribute("caption", next);
      };

      caption.addEventListener("blur", commitCaption);
      caption.addEventListener("keydown", (event) => {
        // Keep editor shortcuts (Backspace deleting the node, etc.) away from
        // typing inside the caption.
        event.stopPropagation();
        if (isPlainEnter(event)) {
          event.preventDefault();
          caption.blur();
        } else if (event.key === "Escape") {
          caption.blur();
        }
      });

      for (const input of [alt.input, title.input]) {
        input.addEventListener("keydown", (event) => {
          event.stopPropagation();
          if (isPlainEnter(event)) {
            event.preventDefault();
            input.blur();
          }
        });
        input.addEventListener("blur", () => {
          commitAttribute(input.dataset.attribute ?? "", input.value);
        });
      }

      img.addEventListener("click", () => {
        const pos = typeof getPos === "function" ? getPos() : null;
        if (typeof pos === "number" && editor.commands?.setNodeSelection) {
          editor.commands.setNodeSelection(pos);
        }
      });

      const updateSelected = () => {
        const pos = typeof getPos === "function" ? getPos() : null;
        const selection = editor.state.selection;
        const selected =
          typeof pos === "number" &&
          selection.from === pos &&
          selection.to === pos + node.nodeSize;
        dom.classList.toggle("is-selected", selected);
        controls.hidden = !selected;
      };

      editor.on("selectionUpdate", updateSelected);
      updateSelected();

      dom.append(img, caption, controls);

      return {
        dom,
        update: (updatedNode: typeof node) => {
          if (updatedNode.type.name !== IMAGE_NODE_NAME) {
            return false;
          }

          if (typeof updatedNode.attrs.src === "string") {
            img.src = updatedNode.attrs.src;
          }
          img.alt =
            typeof updatedNode.attrs.alt === "string"
              ? updatedNode.attrs.alt
              : "";
          if (document.activeElement !== alt.input) {
            alt.input.value = img.alt;
          }
          const titleValue =
            typeof updatedNode.attrs.title === "string"
              ? updatedNode.attrs.title
              : "";
          if (document.activeElement !== title.input) {
            title.input.value = titleValue;
          }
          if (document.activeElement !== caption) {
            caption.textContent = normalizeImageCaption(
              updatedNode.attrs.caption,
            );
          }

          return true;
        },
        destroy: () => {
          editor.off("selectionUpdate", updateSelected);
        },
        stopEvent: (event: Event) => {
          const target = event.target as HTMLElement | null;
          return Boolean(
            target?.closest?.(".editor-image-caption, .editor-image-controls"),
          );
        },
        ignoreMutation: () => true,
      };
    };
  },
});
