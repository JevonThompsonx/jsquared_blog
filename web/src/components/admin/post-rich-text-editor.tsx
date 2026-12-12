"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import type { JSONContent } from "@tiptap/core";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { TableKit } from "@tiptap/extension-table";
import Placeholder from "@tiptap/extension-placeholder";
import NextImage from "next/image";
import EmojiPicker, {
  EmojiStyle,
  type EmojiClickData,
} from "emoji-picker-react";

import {
  getImageFilesFromDataTransfer,
  uploadEditorialImage,
} from "@/lib/editorial-upload";
import { LinkEditorPanel } from "@/components/admin/link-editor-panel";
import {
  clearEditorDraft,
  formatDraftAge,
  getEditorDraftKey,
  readEditorDraft,
  writeEditorDraft,
  type EditorDraft,
} from "@/lib/editor-draft";
import { cleanPastedHtml } from "@/lib/paste-cleanup";
import { ImageWithCaption } from "@/lib/tiptap/image-with-caption";
import { VideoEmbedNode } from "@/lib/tiptap/video-embed";
import { parseVideoUrl } from "@/lib/video-embed";
import { TableToolbar } from "@/components/admin/table-toolbar";

import { validatePostContentWarningsAction } from "@/app/admin/actions";
import {
  getReadingTimeMinutes,
  getWordCount,
  renderTiptapJson,
  type TiptapImageAltWarning,
} from "@/lib/content";
import { ThoughtsBlock } from "@/lib/tiptap/thoughts-block";

type LegacyHtmlContent = {
  type: "legacy-html";
  html: string;
};

type TiptapInitDocument = {
  type: "doc";
  content?: unknown[];
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isLegacyHtmlContent(value: unknown): value is LegacyHtmlContent {
  return (
    isRecord(value) &&
    value.type === "legacy-html" &&
    typeof value.html === "string"
  );
}

function isTiptapInitDocument(value: unknown): value is TiptapInitDocument {
  return isRecord(value) && value.type === "doc";
}

function MenuButton({
  active,
  children,
  disabled,
  onClick,
  title,
}: {
  active?: boolean;
  children: React.ReactNode;
  disabled?: boolean;
  onClick: () => void;
  title: string;
}): React.JSX.Element {
  return (
    <button
      aria-pressed={active}
      className={`flex items-center justify-center rounded-md px-2.5 py-1.5 text-sm font-semibold transition-colors min-h-[2.5rem] min-w-[2.5rem] ${
        active
          ? "bg-[var(--accent-soft)] text-[var(--accent)]"
          : "bg-[var(--card-bg)] text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"
      } disabled:cursor-not-allowed disabled:opacity-50`}
      disabled={disabled}
      onClick={onClick}
      onMouseDown={(e) => e.preventDefault()}
      title={title}
      type="button"
    >
      {children}
    </button>
  );
}

function ToolbarDivider(): React.JSX.Element {
  return (
    <span
      className="hidden h-6 w-px shrink-0 bg-[var(--border)] sm:block"
      aria-hidden="true"
    />
  );
}

/**
 * Floating bubble menu that appears above the current text selection.
 * Implemented without @tiptap/react BubbleMenu (not available in TipTap v3).
 * Uses window.getSelection() to derive viewport-relative position, renders
 * as position:fixed so scrolling does not displace it.
 */
function FloatingBubbleMenu({
  editor,
}: {
  editor: Editor;
}): React.JSX.Element | null {
  const [selRect, setSelRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    function handleSelectionUpdate(): void {
      const { selection } = editor.state;
      if (selection.empty) {
        setSelRect(null);
        return;
      }
      const domSel = window.getSelection();
      if (!domSel || domSel.rangeCount === 0) {
        setSelRect(null);
        return;
      }
      const r = domSel.getRangeAt(0).getBoundingClientRect();
      // Guard against node selections or zero-width rects (e.g. image nodes)
      setSelRect(r.width > 0 ? r : null);
    }

    function handleBlur(): void {
      setSelRect(null);
    }

    editor.on("selectionUpdate", handleSelectionUpdate);
    editor.on("blur", handleBlur);
    return () => {
      editor.off("selectionUpdate", handleSelectionUpdate);
      editor.off("blur", handleBlur);
    };
  }, [editor]);

  if (!selRect) return null;

  // Position the popup 8 px above the selection midpoint, fixed to viewport.
  const top = selRect.top - 8;
  const left = selRect.left + selRect.width / 2;

  return (
    <div
      style={{
        position: "fixed",
        top,
        left,
        transform: "translate(-50%, -100%)",
        zIndex: 9999,
      }}
    >
      <div className="flex items-center gap-0.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] p-1 shadow-lg backdrop-blur-[12px]">
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            editor
              .chain()
              .focus(undefined, { scrollIntoView: false })
              .toggleBold()
              .run()
          }
          className={`flex items-center justify-center rounded px-2.5 py-1.5 text-sm font-bold transition-colors min-h-[2rem] min-w-[2rem] ${editor.isActive("bold") ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"}`}
          title="Bold"
          aria-pressed={editor.isActive("bold")}
        >
          B
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            editor
              .chain()
              .focus(undefined, { scrollIntoView: false })
              .toggleItalic()
              .run()
          }
          className={`flex items-center justify-center rounded px-2.5 py-1.5 text-sm font-semibold italic transition-colors min-h-[2rem] min-w-[2rem] ${editor.isActive("italic") ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"}`}
          title="Italic"
          aria-pressed={editor.isActive("italic")}
        >
          I
        </button>
        <span
          className="mx-0.5 h-4 w-px bg-[var(--border)]"
          aria-hidden="true"
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            editor
              .chain()
              .focus(undefined, { scrollIntoView: false })
              .toggleHeading({ level: 2 })
              .run()
          }
          className={`flex items-center justify-center rounded px-2.5 py-1.5 text-sm font-semibold transition-colors min-h-[2rem] min-w-[2rem] ${editor.isActive("heading", { level: 2 }) ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"}`}
          title="Heading 2"
          aria-pressed={editor.isActive("heading", { level: 2 })}
        >
          H2
        </button>
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() =>
            editor
              .chain()
              .focus(undefined, { scrollIntoView: false })
              .toggleHeading({ level: 3 })
              .run()
          }
          className={`flex items-center justify-center rounded px-2.5 py-1.5 text-sm font-semibold transition-colors min-h-[2rem] min-w-[2rem] ${editor.isActive("heading", { level: 3 }) ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"}`}
          title="Heading 3"
          aria-pressed={editor.isActive("heading", { level: 3 })}
        >
          H3
        </button>
        <span
          className="mx-0.5 h-4 w-px bg-[var(--border)]"
          aria-hidden="true"
        />
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            const href = editor.getAttributes("link").href ?? "";
            const url = window.prompt("Link URL", href);
            if (url === null) return;
            if (url.trim() === "") {
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .extendMarkRange("link")
                .unsetLink()
                .run();
            } else {
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .extendMarkRange("link")
                .setLink({ href: url.trim() })
                .run();
            }
          }}
          className={`flex items-center justify-center rounded px-2.5 py-1.5 text-sm font-semibold transition-colors min-h-[2rem] min-w-[2rem] ${editor.isActive("link") ? "bg-[var(--accent-soft)] text-[var(--accent)]" : "text-[var(--text-primary)] hover:bg-[var(--accent-soft)]"}`}
          title="Link"
          aria-pressed={editor.isActive("link")}
        >
          🔗
        </button>
      </div>
    </div>
  );
}

function EditorMenuBar({
  editor,
}: {
  editor: Editor | null;
}): React.JSX.Element | null {
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [showVideoInput, setShowVideoInput] = useState(false);
  const [videoDraft, setVideoDraft] = useState("");
  const [videoError, setVideoError] = useState<string | null>(null);
  const [showImagePanel, setShowImagePanel] = useState(false);
  const [imageDraftAlt, setImageDraftAlt] = useState("");
  const [pendingImageUrl, setPendingImageUrl] = useState<string | null>(null);
  const [pendingImageSize, setPendingImageSize] = useState<{
    width: number | null;
    height: number | null;
  }>({ width: null, height: null });
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isStuck, setIsStuck] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const emojiContainerRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);

  // Detect when toolbar becomes sticky via an Intersection Observer on a
  // zero-height sentinel element placed just above the toolbar. When the
  // sentinel scrolls out of view, the toolbar is stuck.
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry) {
          setIsStuck(!entry.isIntersecting);
        }
      },
      { threshold: 0 },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  // Close emoji picker when clicking outside it
  useEffect(() => {
    if (!showEmojiPicker) return;
    function handleClickOutside(e: MouseEvent): void {
      if (
        emojiContainerRef.current &&
        !emojiContainerRef.current.contains(e.target as Node)
      ) {
        setShowEmojiPicker(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showEmojiPicker]);

  const handleEmojiClick = useCallback(
    (emojiData: EmojiClickData) => {
      if (!editor) return;
      editor
        .chain()
        .focus(undefined, { scrollIntoView: false })
        .insertContent(emojiData.emoji)
        .run();
      setShowEmojiPicker(false);
    },
    [editor],
  );

  const setLink = useCallback(() => {
    if (!editor) {
      return;
    }

    setShowLinkInput(true);
  }, [editor]);

  const applyLink = useCallback(
    (href: string) => {
      if (!editor) {
        return;
      }

      if (href === "") {
        editor
          .chain()
          .focus(undefined, { scrollIntoView: false })
          .extendMarkRange("link")
          .unsetLink()
          .run();
      } else {
        editor
          .chain()
          .focus(undefined, { scrollIntoView: false })
          .extendMarkRange("link")
          .setLink({ href })
          .run();
      }

      setShowLinkInput(false);
    },
    [editor],
  );

  const applyVideo = useCallback(() => {
    if (!editor) {
      return;
    }

    const embed = parseVideoUrl(videoDraft);
    if (!embed) {
      setVideoError("Paste a YouTube or Vimeo video URL.");
      return;
    }

    editor
      .chain()
      .focus(undefined, { scrollIntoView: false })
      .setVideoEmbed(embed)
      .run();
    setShowVideoInput(false);
    setVideoDraft("");
    setVideoError(null);
  }, [editor, videoDraft]);

  const openImageUpload = useCallback(() => {
    setUploadError(null);
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !editor) return;
      // Reset so same file can be re-selected
      e.target.value = "";

      setIsUploadingImage(true);
      setUploadError(null);

      try {
        // Compress before upload to avoid 413s on large originals.
        const upload = await uploadEditorialImage(file);
        setPendingImageUrl(upload.imageUrl);
        setPendingImageSize({ width: upload.width, height: upload.height });
        setImageDraftAlt("");
        setShowImagePanel(true);
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : "Upload failed");
      } finally {
        setIsUploadingImage(false);
      }
    },
    [editor],
  );

  const insertImage = useCallback(() => {
    if (!editor || !pendingImageUrl) return;
    editor
      .chain()
      .focus(undefined, { scrollIntoView: false })
      .setImage({
        src: pendingImageUrl,
        alt: imageDraftAlt.trim(),
        ...(pendingImageSize.width ? { width: pendingImageSize.width } : {}),
        ...(pendingImageSize.height ? { height: pendingImageSize.height } : {}),
      })
      .run();
    setShowImagePanel(false);
    setPendingImageUrl(null);
    setPendingImageSize({ width: null, height: null });
    setImageDraftAlt("");
  }, [editor, pendingImageUrl, pendingImageSize, imageDraftAlt]);

  if (!editor) {
    return null;
  }

  return (
    <>
      {/* Sentinel for sticky detection — sits at the toolbar's natural position */}
      <div ref={sentinelRef} className="h-0 w-full" aria-hidden="true" />
      <div
        ref={toolbarRef}
        className={`sticky z-20 border-b border-[var(--border)] bg-[var(--surface)] p-3 backdrop-blur-[12px] transition-[border-radius,box-shadow] ${
          isStuck ? "rounded-none shadow-[var(--shadow)]" : "rounded-t-2xl"
        }`}
        style={{ top: "5rem" }}
      >
        {/* Horizontally scrollable button row for mobile */}
        <div className="flex items-center gap-1.5 overflow-x-auto [-webkit-overflow-scrolling:touch] sm:flex-wrap sm:gap-2 sm:overflow-x-visible">
          {/* Group: Paragraph, H2, H3, H4 */}
          <MenuButton
            active={!editor.isActive("heading")}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .setParagraph()
                .run()
            }
            title="Paragraph"
          >
            ¶
          </MenuButton>
          <MenuButton
            active={editor.isActive("heading", { level: 2 })}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleHeading({ level: 2 })
                .run()
            }
            title="Heading 2"
          >
            H2
          </MenuButton>
          <MenuButton
            active={editor.isActive("heading", { level: 3 })}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleHeading({ level: 3 })
                .run()
            }
            title="Heading 3"
          >
            H3
          </MenuButton>
          <MenuButton
            active={editor.isActive("heading", { level: 4 })}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleHeading({ level: 4 })
                .run()
            }
            title="Heading 4"
          >
            H4
          </MenuButton>

          <ToolbarDivider />

          {/* Group: Bold, Italic */}
          <MenuButton
            active={editor.isActive("bold")}
            disabled={!editor.can().chain().toggleBold().run()}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleBold()
                .run()
            }
            title="Bold (Ctrl+B)"
          >
            B
          </MenuButton>
          <MenuButton
            active={editor.isActive("italic")}
            disabled={!editor.can().chain().toggleItalic().run()}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleItalic()
                .run()
            }
            title="Italic (Ctrl+I)"
          >
            I
          </MenuButton>
          <MenuButton
            active={editor.isActive("underline")}
            disabled={!editor.can().chain().toggleUnderline().run()}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleUnderline()
                .run()
            }
            title="Underline (Ctrl+U)"
          >
            U
          </MenuButton>
          <MenuButton
            active={editor.isActive("strike")}
            disabled={!editor.can().chain().toggleStrike().run()}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleStrike()
                .run()
            }
            title="Strikethrough"
          >
            S
          </MenuButton>
          <MenuButton
            active={editor.isActive("code")}
            disabled={!editor.can().chain().toggleCode().run()}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleCode()
                .run()
            }
            title="Inline code"
          >
            {"<>"}
          </MenuButton>

          <ToolbarDivider />

          {/* Group: Bullet, Ordered, Blockquote */}
          <MenuButton
            active={editor.isActive("bulletList")}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleBulletList()
                .run()
            }
            title="Bullet list"
          >
            Bullets
          </MenuButton>
          <MenuButton
            active={editor.isActive("orderedList")}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleOrderedList()
                .run()
            }
            title="Ordered list"
          >
            Numbers
          </MenuButton>
          <MenuButton
            active={editor.isActive("blockquote")}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleBlockquote()
                .run()
            }
            title="Blockquote"
          >
            Quote
          </MenuButton>
          <MenuButton
            active={editor.isActive("thoughtsBlock")}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .insertThoughtsBlock()
                .run()
            }
            title="Insert thoughts block"
          >
            Thoughts
          </MenuButton>
          <MenuButton
            active={editor.isActive("taskList")}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleTaskList()
                .run()
            }
            title="Checklist"
          >
            Checklist
          </MenuButton>

          <ToolbarDivider />

          {/* Group: Link, Image, Code, HR */}
          <MenuButton
            active={editor.isActive("link")}
            onClick={setLink}
            title="Link"
          >
            Link
          </MenuButton>
          <MenuButton
            disabled={isUploadingImage}
            onClick={openImageUpload}
            title="Insert image"
          >
            {isUploadingImage ? "Uploading\u2026" : "Image"}
          </MenuButton>
          <MenuButton
            active={editor.isActive("codeBlock")}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .toggleCodeBlock()
                .run()
            }
            title="Code block"
          >
            Code
          </MenuButton>
          <MenuButton
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .setHorizontalRule()
                .run()
            }
            title="Horizontal rule"
          >
            HR
          </MenuButton>
          <TableToolbar editor={editor} />
          <MenuButton
            active={showVideoInput}
            onClick={() => {
              setShowVideoInput((value) => !value);
              setVideoError(null);
            }}
            title="Embed video"
          >
            Video
          </MenuButton>

          {/* Emoji picker — positioned relative to this container */}
          <div ref={emojiContainerRef} className="relative">
            <MenuButton
              active={showEmojiPicker}
              onClick={() => setShowEmojiPicker((v) => !v)}
              title="Insert emoji"
            >
              😊
            </MenuButton>
            {showEmojiPicker ? (
              // Bottom sheet on phones (a 300px popover overflows a 320px
              // viewport), anchored popover from sm upward.
              <div className="fixed inset-x-2 bottom-2 z-50 max-w-[calc(100vw-1rem)] overflow-hidden rounded-xl shadow-xl sm:absolute sm:inset-x-auto sm:bottom-auto sm:left-0 sm:top-full sm:mt-1">
                <EmojiPicker
                  emojiStyle={EmojiStyle.NATIVE}
                  height={350}
                  width={300}
                  onEmojiClick={handleEmojiClick}
                />
              </div>
            ) : null}
          </div>

          <ToolbarDivider />

          {/* Group: Undo, Redo */}
          <MenuButton
            disabled={!editor.can().chain().undo().run()}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .undo()
                .run()
            }
            title="Undo (Ctrl+Z)"
          >
            Undo
          </MenuButton>
          <MenuButton
            disabled={!editor.can().chain().redo().run()}
            onClick={() =>
              editor
                .chain()
                .focus(undefined, { scrollIntoView: false })
                .redo()
                .run()
            }
            title="Redo (Ctrl+Y)"
          >
            Redo
          </MenuButton>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          accept="image/*"
          aria-label="Upload image"
          className="hidden"
          onChange={handleFileChange}
          type="file"
        />

        {uploadError ? (
          <p className="mt-2 text-xs text-[var(--color-error)]">
            {uploadError}
          </p>
        ) : null}

        {showLinkInput ? (
          <LinkEditorPanel
            initialHref={editor.getAttributes("link").href ?? ""}
            onApply={applyLink}
            onCancel={() => setShowLinkInput(false)}
          />
        ) : null}

        {showVideoInput ? (
          <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-3">
            <input
              aria-label="Video URL"
              className="min-w-0 flex-1 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text-primary)] sm:min-w-[14rem]"
              onChange={(event) => {
                setVideoDraft(event.target.value);
                setVideoError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyVideo();
              }}
              placeholder="https://youtube.com/watch?v=… or https://vimeo.com/…"
              value={videoDraft}
            />
            <button
              className="rounded-md bg-[var(--primary)] px-3 py-2 text-sm font-semibold text-[var(--on-primary)]"
              onClick={applyVideo}
              type="button"
            >
              Embed
            </button>
            {videoError ? (
              <p
                className="w-full text-sm text-[var(--color-error)]"
                role="alert"
              >
                {videoError}
              </p>
            ) : null}
          </div>
        ) : null}

        {showImagePanel && pendingImageUrl ? (
          <div className="mt-3 flex flex-wrap gap-2 rounded-xl border border-[var(--border)] bg-[var(--card-bg)] p-3">
            {/* Preview */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              alt="preview"
              className="h-16 w-24 rounded-md object-cover"
              src={pendingImageUrl}
            />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <input
                autoFocus
                aria-label="Image alt text"
                className="min-w-0 rounded-md border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--text-primary)]"
                onChange={(e) => setImageDraftAlt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") insertImage();
                }}
                placeholder="Alt text (optional)"
                value={imageDraftAlt}
              />
              <div className="flex gap-2">
                <button
                  className="rounded-md bg-[var(--primary)] px-3 py-2 text-sm font-semibold text-[var(--on-primary)]"
                  onClick={insertImage}
                  onMouseDown={(e) => e.preventDefault()}
                  type="button"
                >
                  Insert image
                </button>
                <button
                  className="rounded-md border border-[var(--border)] px-3 py-2 text-sm font-semibold text-[var(--text-primary)]"
                  onClick={() => {
                    setShowImagePanel(false);
                    setPendingImageUrl(null);
                  }}
                  onMouseDown={(e) => e.preventDefault()}
                  type="button"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </div>
    </>
  );
}

/**
 * Parse stored contentJson into a value Tiptap can consume.
 * - Tiptap JSON  → JSON object (passed directly)
 * - legacy-html  → HTML string (Tiptap parses it on load; saved back into native JSON)
 * - anything else → empty paragraph
 */
function parseTiptapInitContent(
  contentJson: string,
): string | Record<string, unknown> {
  if (!contentJson) return "<p></p>";
  try {
    const parsed = JSON.parse(contentJson);
    if (isLegacyHtmlContent(parsed)) return parsed.html;
    if (isTiptapInitDocument(parsed)) return parsed;
  } catch {
    /* fall through */
  }
  return "<p></p>";
}

const EMPTY_DOC = JSON.stringify({
  type: "doc",
  content: [{ type: "paragraph" }],
});

export function PostRichTextEditor({
  contentJson,
  inputName,
  excerpt,
  draftKey,
}: {
  contentJson: string;
  inputName: string;
  excerpt?: string | null;
  draftKey?: string | null;
}): React.JSX.Element {
  // tiptapJson holds the JSON string that will be submitted via the hidden input.
  const [tiptapJson, setTiptapJson] = useState<string>(() => {
    if (!contentJson) return EMPTY_DOC;
    try {
      const parsed = JSON.parse(contentJson);
      if (isTiptapInitDocument(parsed)) return contentJson;
    } catch {
      /* fall through */
    }
    return EMPTY_DOC;
  });

  const [backendWarnings, setBackendWarnings] = useState<
    TiptapImageAltWarning[]
  >([]);
  const [isValidating, setIsValidating] = useState(false);

  const storageKey = getEditorDraftKey(draftKey);
  const initialTiptapJsonRef = useRef(tiptapJson);
  const [restorableDraft, setRestorableDraft] = useState<{
    draft: EditorDraft;
    ageLabel: string;
  } | null>(null);
  const [showPreview, setShowPreview] = useState(false);

  // One-shot restore prompt: a draft is only offered when it differs from the
  // content the editor was opened with.
  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const draft = readEditorDraft(window.localStorage, storageKey);
    if (draft && draft.contentJson !== initialTiptapJsonRef.current) {
      setRestorableDraft({
        draft,
        ageLabel: formatDraftAge(draft.savedAt, Date.now()),
      });
    }
  }, [storageKey]);

  // Autosave the working copy so a reload or crash does not lose edits.
  useEffect(() => {
    if (typeof window === "undefined" || !tiptapJson) {
      return;
    }

    const timer = setTimeout(() => {
      writeEditorDraft(window.localStorage, storageKey, tiptapJson, Date.now());
    }, 1000);

    return () => clearTimeout(timer);
  }, [tiptapJson, storageKey]);

  const discardDraft = useCallback(() => {
    if (typeof window !== "undefined") {
      clearEditorDraft(window.localStorage, storageKey);
    }
    setRestorableDraft(null);
  }, [storageKey]);

  const initContent = parseTiptapInitContent(contentJson);

  // Memoize so the array reference is stable across re-renders. Passing a new
  // array reference on every render can cause Tiptap 3.x to re-initialise
  // internal state and corrupt storedMarks, producing phantom bold/italic.
  const extensions = useMemo(
    () => [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        link: false,
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: {
          class:
            "text-[var(--primary)] underline hover:text-[var(--primary-light)] transition-colors",
        },
      }),
      ImageWithCaption.configure({
        HTMLAttributes: {
          class: "rounded-xl my-4 max-w-full",
        },
      }),
      TableKit.configure({
        table: { resizable: false },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      VideoEmbedNode,
      ThoughtsBlock,
      Placeholder.configure({
        placeholder: "Start writing your adventure...",
      }),
    ],
    [],
  );

  // Track mouse-initiated selections so we can suppress ProseMirror's
  // automatic scrollIntoView on clicks (user clicked something visible).
  const isMouseDownRef = useRef(false);

  // Paste/drag-drop uploads need the editor instance, which does not exist yet
  // when `editorProps` is defined.
  const editorRef = useRef<Editor | null>(null);
  const [pasteUploadError, setPasteUploadError] = useState<string | null>(null);

  const insertUploadedImages = useCallback(async (files: File[]) => {
    setPasteUploadError(null);

    for (const file of files) {
      try {
        const upload = await uploadEditorialImage(file);
        editorRef.current
          ?.chain()
          .focus(undefined, { scrollIntoView: false })
          .setImage({
            src: upload.imageUrl,
            alt: "",
            ...(upload.width ? { width: upload.width } : {}),
            ...(upload.height ? { height: upload.height } : {}),
          })
          .run();
      } catch (err) {
        setPasteUploadError(
          err instanceof Error ? err.message : "Image upload failed",
        );
      }
    }
  }, []);

  const editor = useEditor({
    extensions,
    content: initContent,
    editorProps: {
      // Word/Google Docs clipboard HTML keeps its visible structure but loses
      // the mso-* / inline-style bloat before ProseMirror parses it.
      transformPastedHTML: (html) => cleanPastedHtml(html),
      // Paste and drag-drop reuse the same compressed upload path as the
      // toolbar picker. Images are inserted immediately; alt text is edited on
      // the image node afterwards and the publish warning still catches it.
      handlePaste: (_view, event) => {
        const files = getImageFilesFromDataTransfer(event.clipboardData);
        if (files.length === 0) {
          return false;
        }

        event.preventDefault();
        void insertUploadedImages(files);
        return true;
      },
      handleDrop: (_view, event, _slice, moved) => {
        if (moved) {
          return false;
        }

        const files = getImageFilesFromDataTransfer(event.dataTransfer);
        if (files.length === 0) {
          return false;
        }

        event.preventDefault();
        void insertUploadedImages(files);
        return true;
      },
      handleDOMEvents: {
        mousedown: () => {
          isMouseDownRef.current = true;
          return false;
        },
        mouseup: () => {
          // Reset after a tick so handleScrollToSelection sees it first
          requestAnimationFrame(() => {
            isMouseDownRef.current = false;
          });
          return false;
        },
      },
      // ProseMirror calls scrollIntoView() on every selection-changing transaction.
      // For mouse clicks, always suppress — the user clicked something already visible.
      // For keyboard/programmatic changes, allow scroll so typing past the bottom
      // and arrow-key navigation still work.
      handleScrollToSelection: () => {
        if (isMouseDownRef.current) {
          return true; // suppress scroll on click
        }
        return false; // allow normal scroll for keyboard nav
      },
    },
    onCreate: ({ editor: e }) => {
      setTiptapJson(JSON.stringify(e.getJSON()));
    },
    onUpdate: ({ editor: e }) => {
      setTiptapJson(JSON.stringify(e.getJSON()));
    },
    // After a mouse-initiated selection change (click, double-click, drag),
    // clear storedMarks so formatting doesn't randomly activate.
    // Explicit toggles (Ctrl+B, toolbar buttons) still work because they
    // either apply marks directly (when text is selected) or set storedMarks
    // after our clearing (toolbar clicks don't fire mousedown on the editor).
    // Don't call scrollIntoView() on the storedMarks dispatch so the cursor
    // doesn't snap to the top of the editor on every click.
    onSelectionUpdate: ({ editor: e }) => {
      if (isMouseDownRef.current && e.state.storedMarks !== null) {
        const tr = e.state.tr.setStoredMarks(null);
        e.view.dispatch(tr);
      }
    },
    immediatelyRender: false,
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const restoreDraft = useCallback(() => {
    if (!editor || !restorableDraft) {
      return;
    }

    try {
      const parsed: unknown = JSON.parse(restorableDraft.draft.contentJson);
      if (!isTiptapInitDocument(parsed)) {
        return;
      }

      // The draft was written by this editor from a valid document; the cast
      // bridges our minimal stored shape to Tiptap's JSONContent.
      editor.commands.setContent(parsed as unknown as JSONContent);
      setTiptapJson(restorableDraft.draft.contentJson);
      setRestorableDraft(null);
    } catch {
      // Corrupt draft: leave the editor untouched.
    }
  }, [editor, restorableDraft]);

  // Debounced backend validation
  useEffect(() => {
    if (!tiptapJson) return;

    const timer = setTimeout(async () => {
      setIsValidating(true);
      try {
        const result = await validatePostContentWarningsAction(
          tiptapJson,
          excerpt,
        );
        setBackendWarnings(result.warnings);
      } catch {
        // Validation warnings are non-critical; silently fall back
      } finally {
        setIsValidating(false);
      }
    }, 1000);

    return () => clearTimeout(timer);
  }, [tiptapJson, excerpt]);

  const renderedEditorHtml = useMemo(
    () => renderTiptapJson(tiptapJson) ?? "",
    [tiptapJson],
  );

  // Derive stats from the canonical JSON rather than editor.getHTML() so a
  // broken serializer state cannot crash the whole editor surface.
  const wordCount = getWordCount(renderedEditorHtml);
  const readingMinutes = Math.max(1, getReadingTimeMinutes(renderedEditorHtml));
  const missingAltCount = backendWarnings.length;

  const [warningsDismissed, setWarningsDismissed] = useState(false);
  const warningSignature = useMemo(
    () =>
      backendWarnings
        .map(
          (warning) =>
            `${warning.code}:${warning.path.join("-")}:${warning.imageSrc ?? ""}`,
        )
        .join("|"),
    [backendWarnings],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset dismiss when warnings change
    setWarningsDismissed(false);
  }, [warningSignature]);

  const showWarnings = backendWarnings.length > 0 && !warningsDismissed;

  return (
    <div className="space-y-3">
      {restorableDraft ? (
        <div
          className="rounded-lg border border-[var(--border)] bg-[var(--accent-soft)] px-4 py-3 text-sm text-[var(--text-primary)]"
          role="status"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p>Unsaved draft from {restorableDraft.ageLabel}.</p>
            <div className="flex gap-2">
              <button
                className="rounded-md bg-[var(--primary)] px-3 py-1.5 font-semibold text-[var(--on-primary)]"
                onClick={restoreDraft}
                type="button"
              >
                Restore draft
              </button>
              <button
                className="rounded-md border border-[var(--border)] px-3 py-1.5 font-semibold text-[var(--text-primary)]"
                onClick={discardDraft}
                type="button"
              >
                Discard
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {showWarnings && (
        <div className="rounded-lg border border-[var(--color-warning-soft-border)] bg-[var(--color-warning-soft-bg)] px-4 py-3 text-sm text-[var(--color-warning-text)]">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-semibold">
                {missingAltCount === 1
                  ? "1 image still needs alt text before publishing."
                  : `${missingAltCount} images still need alt text before publishing.`}
              </p>
              {backendWarnings.map((w, i) => (
                <div
                  key={`${w.code}-${w.path.join("-")}-${i}`}
                  className="flex items-start gap-3 rounded-md bg-[var(--card-bg)] px-3 py-2"
                >
                  <span className="text-lg">!</span>
                  {w.imageSrc ? (
                    <NextImage
                      src={w.imageSrc}
                      alt="Image missing alt text"
                      width={64}
                      height={48}
                      className="h-12 w-16 rounded-md object-cover"
                    />
                  ) : null}
                  <div className="flex flex-col">
                    <span>{w.message}</span>
                    {w.imageSrc ? (
                      <span className="text-[0.7rem] opacity-70 break-all">
                        {w.imageSrc}
                      </span>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setWarningsDismissed(true)}
              className="text-[var(--color-warning)] hover:text-[var(--color-warning-text)] transition-colors"
              aria-label="Dismiss warning"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Floating BubbleMenu — appears on text selection */}
      {editor ? <FloatingBubbleMenu editor={editor} /> : null}

      {pasteUploadError ? (
        <p className="text-sm text-[var(--color-error)]" role="alert">
          {pasteUploadError}
        </p>
      ) : null}

      <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] shadow-sm">
        <EditorMenuBar editor={editor} />
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] bg-[var(--background)] px-4 py-3 text-xs leading-6 text-[var(--text-secondary)]">
          <p>
            Use headings for structure, keep paragraphs short, and add links
            inline without leaving the editor.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {isValidating && (
              <span className="animate-pulse text-[var(--accent)]">
                Validating...
              </span>
            )}
            {missingAltCount > 0 ? (
              <span className="rounded-full border border-[var(--color-warning-soft-border)] px-3 py-1 text-[var(--color-warning-text)]">
                {missingAltCount} alt warning{missingAltCount === 1 ? "" : "s"}
              </span>
            ) : null}
            <span className="rounded-full border border-[var(--border)] px-3 py-1">
              {wordCount} words
            </span>
            <span className="rounded-full border border-[var(--border)] px-3 py-1">
              ~{readingMinutes} min read
            </span>
          </div>
        </div>
        <div
          className="min-h-[20rem] px-4 py-4 text-sm text-[var(--text-primary)] sm:min-h-[24rem]"
          style={{ overflowAnchor: "none" }}
        >
          <EditorContent editor={editor} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-[var(--border)] bg-[var(--background)] px-4 py-3 text-xs leading-6 text-[var(--text-secondary)]">
          <span>
            Tip: the strongest travel posts alternate scene-setting paragraphs
            with subheads, quotes, and image breaks.
          </span>
          <span>Links open in a new tab automatically.</span>
        </div>
        <input name={inputName} type="hidden" value={tiptapJson} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          className="rounded-md border border-[var(--border)] px-3 py-1.5 text-sm font-semibold text-[var(--text-primary)]"
          onClick={() => setShowPreview((value) => !value)}
          type="button"
        >
          {showPreview ? "Hide preview" : "Show preview"}
        </button>
        <span className="text-xs text-[var(--text-secondary)]">
          Preview uses the same renderer as the public post page.
        </span>
      </div>

      {showPreview ? (
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-5 shadow-sm">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--accent)]">
            Preview
          </p>
          <div
            className="prose-content text-[1.0625rem] leading-[1.85]"
            dangerouslySetInnerHTML={{ __html: renderedEditorHtml }}
          />
        </div>
      ) : null}
    </div>
  );
}
