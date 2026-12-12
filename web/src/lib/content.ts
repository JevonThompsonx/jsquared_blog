import sanitizeHtml, { type Attributes, type IFrame } from "sanitize-html";
import { z } from "zod";

import { normalizeThoughtsBlockSummary } from "@/lib/tiptap/thoughts-block";
import { getVideoEmbedSrc } from "@/lib/video-embed";

const tiptapMarkSchema = z.object({
  type: z.string().optional(),
  attrs: z.record(z.string(), z.unknown()).optional(),
});

type TiptapMark = z.infer<typeof tiptapMarkSchema>;

type TiptapNode = {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: TiptapMark[];
  content?: TiptapNode[];
};

const tiptapNodeSchema: z.ZodType<TiptapNode> = z.lazy(() =>
  z.object({
    type: z.string().optional(),
    text: z.string().optional(),
    attrs: z.record(z.string(), z.unknown()).optional(),
    marks: z.array(tiptapMarkSchema).optional(),
    content: z.array(tiptapNodeSchema).optional(),
  }),
);

export const tiptapDocumentSchema = z.object({
  type: z.literal("doc"),
  content: z.array(tiptapNodeSchema).optional().default([]),
});

const legacyHtmlContentSchema = z.object({
  type: z.literal("legacy-html"),
  html: z.string(),
});

export type TiptapDocument = z.infer<typeof tiptapDocumentSchema>;
export type TiptapNodePath = number[];
export type TiptapImageAltWarning = {
  code: "missing-image-alt";
  message: string;
  path: TiptapNodePath;
  imageSrc: string | null;
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function decodeHtmlEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (entity, token: string) => {
    const normalizedToken = token.toLowerCase();

    switch (normalizedToken) {
      case "amp":
        return "&";
      case "lt":
        return "<";
      case "gt":
        return ">";
      case "quot":
        return '"';
      case "apos":
        return "'";
      case "nbsp":
        return " ";
      default:
        break;
    }

    if (normalizedToken.startsWith("#x")) {
      const codePoint = Number.parseInt(normalizedToken.slice(2), 16);
      return Number.isNaN(codePoint) ? entity : String.fromCodePoint(codePoint);
    }

    if (normalizedToken.startsWith("#")) {
      const codePoint = Number.parseInt(normalizedToken.slice(1), 10);
      return Number.isNaN(codePoint) ? entity : String.fromCodePoint(codePoint);
    }

    return entity;
  });
}

function safeJsonParse(value: string): unknown {
  return JSON.parse(value);
}

function isInternalHref(href: string): boolean {
  return href.startsWith("/") || href.startsWith("#");
}

function sanitizeHref(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }

  // Reject control characters that can be used to smuggle a scheme past
  // naive checks (e.g. "java\tscript:").
  if (/[\u0000-\u001f\u007f]/.test(trimmed)) {
    return null;
  }

  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) {
    return trimmed;
  }

  // In-site links: root-relative paths and in-page anchors. Protocol-relative
  // URLs ("//evil.example") and backslash variants are not internal.
  if (trimmed.startsWith("#")) {
    return trimmed.length > 1 ? trimmed : null;
  }

  if (
    trimmed.startsWith("/") &&
    !trimmed.startsWith("//") &&
    !trimmed.startsWith("/\\")
  ) {
    return trimmed;
  }

  return null;
}

function linkAttributes(href: string): Attributes {
  if (isInternalHref(href)) {
    return { href };
  }

  return { href, target: "_blank", rel: "noreferrer" };
}

function sanitizeImageSrc(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const trimmed = value.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }

  return null;
}

function sanitizeImageDimension(value: unknown): string | null {
  if (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value > 0 &&
    value <= 10000
  ) {
    return String(Math.round(value));
  }

  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    const parsed = Number.parseInt(value.trim(), 10);
    if (parsed > 0 && parsed <= 10000) {
      return String(parsed);
    }
  }

  return null;
}

const RICH_TEXT_ALLOWED_TAGS = [
  "a",
  "blockquote",
  "br",
  "code",
  "details",
  "em",
  "figcaption",
  "figure",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "hr",
  "iframe",
  "img",
  "input",
  "li",
  "ol",
  "p",
  "pre",
  "s",
  "strong",
  "summary",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "u",
  "ul",
] as const;

const EMPTY_HTML_ATTRIBUTES: Attributes = {};

const richTextSanitizerOptions: sanitizeHtml.IOptions = {
  allowedTags: [...RICH_TEXT_ALLOWED_TAGS],
  allowedAttributes: {
    a: ["href", "target", "rel"],
    iframe: [
      "src",
      "title",
      "loading",
      "allowfullscreen",
      "referrerpolicy",
      "allow",
      "width",
      "height",
    ],
    img: ["src", "alt", "title", "loading", "width", "height", "decoding"],
    input: ["type", "checked", "disabled"],
    td: ["colspan", "rowspan"],
    th: ["colspan", "rowspan"],
    ul: ["class"],
  },
  allowedSchemes: ["http", "https", "mailto", "tel"],
  allowedSchemesAppliedToAttributes: ["href", "src"],
  allowProtocolRelative: false,
  disallowedTagsMode: "discard",
  enforceHtmlBoundary: true,
  nonBooleanAttributes: sanitizeHtml.defaults.nonBooleanAttributes.filter(
    (attribute: string) => attribute !== "loading",
  ),
  parseStyleAttributes: false,
  transformTags: {
    h1: () => ({ tagName: "h2", attribs: {} }),
    a: (_tagName: string, attributes: Attributes) => {
      const href = sanitizeHref(attributes.href);
      if (!href) {
        return { tagName: "a", attribs: EMPTY_HTML_ATTRIBUTES };
      }

      return {
        tagName: "a",
        attribs: linkAttributes(href),
      };
    },
    img: (_tagName: string, attributes: Attributes) => {
      const src = sanitizeImageSrc(attributes.src);
      if (!src) {
        return { tagName: "img", attribs: EMPTY_HTML_ATTRIBUTES };
      }

      const alt = typeof attributes.alt === "string" ? attributes.alt : "";
      const title =
        typeof attributes.title === "string" ? attributes.title : undefined;
      const width = sanitizeImageDimension(attributes.width);
      const height = sanitizeImageDimension(attributes.height);

      return {
        tagName: "img",
        attribs: {
          src,
          alt,
          ...(title ? { title } : {}),
          ...(width ? { width } : {}),
          ...(height ? { height } : {}),
          loading: "lazy",
          decoding: "async",
        },
      };
    },
    input: (_tagName: string, attributes: Attributes) => ({
      // Checklist boxes are the only input the renderer emits: force a
      // disabled checkbox so stored HTML cannot smuggle another input type.
      tagName: "input",
      attribs: {
        type: "checkbox",
        disabled: "disabled",
        ...(attributes.checked !== undefined ? { checked: "checked" } : {}),
      },
    }),
    iframe: (_tagName: string, attributes: Attributes) => {
      // Only the two embed URLs the renderer can produce survive, whatever a
      // stored document or a paste claims.
      const src = typeof attributes.src === "string" ? attributes.src : "";
      const isAllowed =
        /^https:\/\/www\.youtube-nocookie\.com\/embed\/[A-Za-z0-9_-]{11}$/.test(
          src,
        ) || /^https:\/\/player\.vimeo\.com\/video\/\d{6,12}$/.test(src);

      if (!isAllowed) {
        return { tagName: "iframe", attribs: EMPTY_HTML_ATTRIBUTES };
      }

      return {
        tagName: "iframe",
        attribs: {
          src,
          title: "Embedded video",
          loading: "lazy",
          allowfullscreen: "true",
          referrerpolicy: "strict-origin-when-cross-origin",
        },
      };
    },
    ul: (_tagName: string, attributes: Attributes) => ({
      tagName: "ul",
      attribs:
        attributes.class === "task-list"
          ? { class: "task-list" }
          : EMPTY_HTML_ATTRIBUTES,
    }),
  },
  exclusiveFilter(frame: IFrame) {
    if (frame.tag === "a" && !frame.attribs.href) {
      return "excludeTag";
    }

    if (frame.tag === "img" && !frame.attribs.src) {
      return true;
    }

    if (frame.tag === "iframe" && !frame.attribs.src) {
      return true;
    }

    return false;
  },
};

function applyMarks(text: string, marks?: TiptapMark[]): string {
  if (!marks || marks.length === 0) {
    return text;
  }

  return marks.reduce((output, mark) => {
    switch (mark.type) {
      case "bold":
        return `<strong>${output}</strong>`;
      case "italic":
        return `<em>${output}</em>`;
      case "strike":
        return `<s>${output}</s>`;
      case "underline":
        return `<u>${output}</u>`;
      case "code":
        return `<code>${output}</code>`;
      case "link": {
        const href = sanitizeHref(mark.attrs?.href);
        if (!href) {
          return output;
        }

        const attributes = linkAttributes(href);
        const target = attributes.target
          ? ` target="${attributes.target}"`
          : "";
        const rel = attributes.rel ? ` rel="${attributes.rel}"` : "";
        return `<a href="${escapeHtml(href)}"${target}${rel}>${output}</a>`;
      }
      default:
        return output;
    }
  }, text);
}

function renderChildren(nodes?: TiptapNode[]): string {
  return (nodes ?? []).map((node) => renderTiptapNode(node)).join("");
}

function renderTableCell(tag: "th" | "td", node: TiptapNode): string {
  const spanAttribute = (name: "colspan" | "rowspan"): string => {
    const value = node.attrs?.[name];
    return typeof value === "number" && Number.isInteger(value) && value > 1
      ? ` ${name}="${value}"`
      : "";
  };

  return `<${tag}${spanAttribute("colspan")}${spanAttribute("rowspan")}>${renderChildren(node.content)}</${tag}>`;
}

function renderTiptapNode(node: TiptapNode): string {
  switch (node.type) {
    case "doc":
      return renderChildren(node.content);
    case "paragraph":
      return `<p>${renderChildren(node.content)}</p>`;
    case "text":
      return applyMarks(escapeHtml(node.text ?? ""), node.marks);
    case "heading": {
      const rawLevel = node.attrs?.level;
      const validLevel =
        typeof rawLevel === "number" && rawLevel >= 1 && rawLevel <= 6
          ? rawLevel
          : 2;
      // The page title is the only h1: clamp body headings to h2-h6.
      const level = Math.max(2, validLevel);
      return `<h${level}>${renderChildren(node.content)}</h${level}>`;
    }
    case "bulletList":
      return `<ul>${renderChildren(node.content)}</ul>`;
    case "orderedList":
      return `<ol>${renderChildren(node.content)}</ol>`;
    case "listItem":
      return `<li>${renderChildren(node.content)}</li>`;
    case "blockquote":
      return `<blockquote>${renderChildren(node.content)}</blockquote>`;
    case "table":
      return `<table>${renderChildren(node.content)}</table>`;
    case "tableRow":
      return `<tr>${renderChildren(node.content)}</tr>`;
    case "tableHeader":
      return renderTableCell("th", node);
    case "tableCell":
      return renderTableCell("td", node);
    case "taskList":
      return `<ul class="task-list">${renderChildren(node.content)}</ul>`;
    case "taskItem": {
      const checked = node.attrs?.checked === true;
      const checkbox = checked
        ? '<input type="checkbox" checked disabled />'
        : '<input type="checkbox" disabled />';
      return `<li>${checkbox}${renderChildren(node.content)}</li>`;
    }
    case "videoEmbed": {
      const provider =
        node.attrs?.provider === "vimeo"
          ? "vimeo"
          : node.attrs?.provider === "youtube"
            ? "youtube"
            : null;
      if (!provider) {
        return "";
      }

      const src = getVideoEmbedSrc({
        provider,
        videoId:
          typeof node.attrs?.videoId === "string" ? node.attrs.videoId : "",
      });

      return src
        ? `<iframe src="${escapeHtml(src)}" title="Embedded video" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`
        : "";
    }
    case "thoughtsBlock": {
      const summary = normalizeThoughtsBlockSummary(
        typeof node.attrs?.summary === "string" ? node.attrs.summary : null,
      );
      return `<details><summary>${escapeHtml(summary)}</summary>${renderChildren(node.content)}</details>`;
    }
    case "codeBlock":
      return `<pre><code>${renderChildren(node.content)}</code></pre>`;
    case "hardBreak":
      return "<br />";
    case "horizontalRule":
      return "<hr />";
    case "image": {
      const src = sanitizeImageSrc(node.attrs?.src);
      if (!src) {
        return "";
      }

      const alt =
        typeof node.attrs?.alt === "string" ? node.attrs.alt.trim() : "";
      const title =
        typeof node.attrs?.title === "string" ? node.attrs.title.trim() : "";
      const titleAttribute = title ? ` title="${escapeHtml(title)}"` : "";
      const width = sanitizeImageDimension(node.attrs?.width);
      const height = sanitizeImageDimension(node.attrs?.height);
      const widthAttribute = width ? ` width="${width}"` : "";
      const heightAttribute = height ? ` height="${height}"` : "";
      const img = `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}"${titleAttribute}${widthAttribute}${heightAttribute} loading="lazy" decoding="async" />`;
      const caption =
        typeof node.attrs?.caption === "string"
          ? node.attrs.caption.trim()
          : "";

      return caption
        ? `<figure>${img}<figcaption>${escapeHtml(caption)}</figcaption></figure>`
        : img;
    }
    default:
      return renderChildren(node.content);
  }
}

function createEmptyTiptapDocument(): TiptapDocument {
  return {
    type: "doc",
    content: [{ type: "paragraph" }],
  };
}

export function parseCanonicalTiptapDocument(
  contentJson: string | null | undefined,
): TiptapDocument | null {
  if (!contentJson) {
    return null;
  }

  try {
    return tiptapDocumentSchema.parse(safeJsonParse(contentJson));
  } catch {
    return null;
  }
}

function isLegacyHtmlContent(contentJson: string | null | undefined): boolean {
  if (!contentJson) {
    return false;
  }

  try {
    return legacyHtmlContentSchema.safeParse(safeJsonParse(contentJson))
      .success;
  } catch {
    return false;
  }
}

export function deriveExcerptFromContent(
  contentJson: string,
  maxLength = 280,
): string | null {
  const renderedHtml = renderTiptapJson(contentJson);
  const plainText = htmlToPlainText(renderedHtml);
  if (!plainText) {
    return null;
  }

  return plainText.slice(0, maxLength) || null;
}

// Types the public renderer can represent. Anything outside these sets would be
// silently dropped when the editor re-saves a post, so the admin UI warns first.
const RENDERABLE_TIPTAP_NODE_TYPES = new Set([
  "doc",
  "paragraph",
  "text",
  "heading",
  "bulletList",
  "orderedList",
  "listItem",
  "blockquote",
  "thoughtsBlock",
  "table",
  "tableRow",
  "tableHeader",
  "tableCell",
  "taskList",
  "taskItem",
  "videoEmbed",
  "codeBlock",
  "hardBreak",
  "horizontalRule",
  "image",
]);

const RENDERABLE_TIPTAP_MARK_TYPES = new Set([
  "bold",
  "italic",
  "strike",
  "underline",
  "code",
  "link",
]);

export type UnsupportedContentType = {
  kind: "node" | "mark";
  type: string;
};

function collectUnsupportedContentTypes(
  node: TiptapNode,
  unsupported: Map<string, UnsupportedContentType>,
): void {
  if (node.type && !RENDERABLE_TIPTAP_NODE_TYPES.has(node.type)) {
    unsupported.set(`node:${node.type}`, { kind: "node", type: node.type });
  }

  for (const mark of node.marks ?? []) {
    if (mark.type && !RENDERABLE_TIPTAP_MARK_TYPES.has(mark.type)) {
      unsupported.set(`mark:${mark.type}`, { kind: "mark", type: mark.type });
    }
  }

  for (const child of node.content ?? []) {
    collectUnsupportedContentTypes(child, unsupported);
  }
}

export function findUnsupportedTiptapContent(
  document: TiptapDocument,
): UnsupportedContentType[] {
  const unsupported = new Map<string, UnsupportedContentType>();
  collectUnsupportedContentTypes(document, unsupported);
  return [...unsupported.values()];
}

export type ContentConversionWarning = {
  id: "legacy-html" | "invalid-json" | "unsupported-content";
  message: string;
};

export function getContentConversionWarnings(
  contentJson: string | null | undefined,
  contentFormat?: "tiptap-json" | "legacy-html" | null,
): ContentConversionWarning[] {
  if (!contentJson) {
    return [];
  }

  const warnings: ContentConversionWarning[] = [];
  const legacy =
    contentFormat === "legacy-html" || isLegacyHtmlContent(contentJson);

  if (legacy) {
    warnings.push({
      id: "legacy-html",
      message:
        "This post was saved as legacy HTML. Saving it from the visual editor converts it to Tiptap JSON and can drop formatting the editor cannot represent.",
    });
  }

  const document = parseCanonicalTiptapDocument(contentJson);

  if (!document) {
    if (!legacy) {
      warnings.push({
        id: "invalid-json",
        message:
          "The stored story body is not valid Tiptap JSON. Saving from the editor would replace it with the current editor content.",
      });
    }

    return warnings;
  }

  const unsupported = findUnsupportedTiptapContent(document);

  if (unsupported.length > 0) {
    const labels = unsupported
      .map((item) => `${item.kind} "${item.type}"`)
      .join(", ");
    warnings.push({
      id: "unsupported-content",
      message: `Saving will drop content the public renderer does not support: ${labels}.`,
    });
  }

  return warnings;
}

function collectImageAltWarnings(
  node: TiptapNode,
  path: number[],
  warnings: TiptapImageAltWarning[],
): void {
  if (node.type === "image") {
    const rawAlt = node.attrs?.alt;
    const alt = typeof rawAlt === "string" ? rawAlt.trim() : "";
    const rawSrc = node.attrs?.src;
    const imageSrc =
      typeof rawSrc === "string" && rawSrc.trim() ? rawSrc.trim() : null;

    if (!alt) {
      warnings.push({
        code: "missing-image-alt",
        message: "Add alt text to every inline image before publishing.",
        path,
        imageSrc,
      });
    }
  }

  node.content?.forEach((child, index) => {
    collectImageAltWarnings(child, [...path, index], warnings);
  });
}

export function getTiptapImageAltWarnings(
  content: string | TiptapDocument,
): TiptapImageAltWarning[] {
  const document =
    typeof content === "string"
      ? parseCanonicalTiptapDocument(content)
      : content;
  if (!document) {
    return [];
  }

  const warnings: TiptapImageAltWarning[] = [];
  document.content.forEach((node, index) => {
    collectImageAltWarnings(node, [index], warnings);
  });
  return warnings;
}

export function renderTiptapJson(
  contentJson: string | null | undefined,
): string | null {
  if (!contentJson) {
    return null;
  }

  try {
    const parsed = safeJsonParse(contentJson);
    const legacyContent = legacyHtmlContentSchema.safeParse(parsed);
    if (legacyContent.success) {
      return sanitizeRichTextHtml(legacyContent.data.html);
    }

    const canonicalContent = tiptapDocumentSchema.safeParse(parsed);
    if (!canonicalContent.success) {
      return null;
    }

    return sanitizeRichTextHtml(renderTiptapNode(canonicalContent.data));
  } catch {
    return null;
  }
}

export function sanitizeRichTextHtml(html: string | null | undefined): string {
  if (!html) {
    return "<p>This story is still being migrated.</p>";
  }

  return sanitizeHtml(html, richTextSanitizerOptions);
}

export function htmlToPlainText(html: string | null | undefined): string {
  if (!html) {
    return "";
  }

  const stripped = sanitizeRichTextHtml(html)
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return decodeHtmlEntities(stripped).replace(/\s+/g, " ").trim();
}

export function getWordCount(html: string | null | undefined): number {
  const plainText = htmlToPlainText(html);

  if (!plainText) {
    return 0;
  }

  return plainText.split(/\s+/).filter(Boolean).length;
}

export function getReadingTimeMinutes(
  html: string | null | undefined,
  wordsPerMinute = 220,
): number {
  const safeWordsPerMinute =
    Number.isFinite(wordsPerMinute) && wordsPerMinute > 0
      ? wordsPerMinute
      : 220;
  const wordCount = getWordCount(html);

  if (wordCount === 0) {
    return 0;
  }

  return Math.max(1, Math.ceil(wordCount / safeWordsPerMinute));
}

export type TocHeading = { id: string; text: string; level: number };

function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function processHeadings(html: string): {
  html: string;
  headings: TocHeading[];
} {
  const headings: TocHeading[] = [];
  const seen = new Map<string, number>();

  const processedHtml = html.replace(
    /<h([2-4])([^>]*)>([\s\S]*?)<\/h\1>/gi,
    (_, levelStr, attrs: string, inner: string) => {
      const level = Number.parseInt(levelStr, 10);
      const text = inner
        .replace(/<[^>]+>/g, "")
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();
      const base = slugifyHeading(text) || `heading-${headings.length}`;
      const count = seen.get(base) ?? 0;
      const id = count === 0 ? base : `${base}-${count}`;
      seen.set(base, count + 1);
      headings.push({ id, text, level });
      return `<h${level} id="${id}"${attrs}>${inner}</h${level}>`;
    },
  );

  return { html: processedHtml, headings };
}
