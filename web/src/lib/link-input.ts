export type LinkValidationResult =
  { ok: true; href: string } | { ok: false; message: string };

/**
 * Validates a link typed by an author. Accepts internal paths
 * (`/posts/x`), anchors (`#section`), and absolute `https:`, `mailto:` and
 * `tel:` URLs. Anything else is rejected with a message the panel shows inline.
 */
export function validateLinkInput(raw: string): LinkValidationResult {
  const value = raw.trim();

  if (!value) {
    return { ok: false, message: "Enter a link or pick a post." };
  }

  if (/[\u0000-\u001f\u007f]/.test(value)) {
    return { ok: false, message: "Links cannot contain control characters." };
  }

  if (value.startsWith("//")) {
    return {
      ok: false,
      message: "Use a full https:// URL for external sites.",
    };
  }

  if (value.startsWith("/") || value.startsWith("#")) {
    return { ok: true, href: value };
  }

  if (/^https?:/i.test(value)) {
    try {
      const url = new URL(value);
      return { ok: true, href: url.toString() };
    } catch {
      return { ok: false, message: "That URL is not valid." };
    }
  }

  const contact = /^(mailto:|tel:)(.*)$/i.exec(value);
  if (contact) {
    return contact[2].trim()
      ? { ok: true, href: value }
      : { ok: false, message: "Add an address after mailto: or tel:." };
  }

  return {
    ok: false,
    message: "Use https://…, mailto:, tel:, /path or #anchor.",
  };
}
