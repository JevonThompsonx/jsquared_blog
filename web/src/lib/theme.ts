/**
 * Shared theme constants and cookie parsing.
 *
 * This module must stay free of `server-only` and `use client` imports so the
 * root layout (server) and the theme provider (client) can both use it.
 */

export type ThemeMode = "light" | "dark";
export type ThemeLook = "sage" | "lichen";

export type ThemeCookie = {
  mode: ThemeMode | null;
  lightLook: ThemeLook | null;
  darkLook: ThemeLook | null;
};

export const THEME_COOKIE = "j2_theme";
export const MODE_STORAGE_KEY = "j2adventures_theme_mode";
export const LIGHT_LOOK_STORAGE_KEY = "j2adventures_theme_look_light";
export const DARK_LOOK_STORAGE_KEY = "j2adventures_theme_look_dark";

export const EMPTY_THEME_COOKIE: ThemeCookie = {
  mode: null,
  lightLook: null,
  darkLook: null,
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
}

export function isThemeLook(value: unknown): value is ThemeLook {
  return value === "sage" || value === "lichen";
}

/**
 * Parse the `j2_theme` cookie value. Accepts both the raw (percent-encoded)
 * cookie as written by the browser and an already-decoded value, because
 * `document.cookie` and `cookies()` from `next/headers` differ on decoding.
 * Malformed values degrade to "no preference" instead of throwing.
 */
export function parseThemeCookie(raw: string | null | undefined): ThemeCookie {
  if (!raw) return EMPTY_THEME_COOKIE;

  try {
    let value = raw;
    try {
      value = decodeURIComponent(raw);
    } catch {
      // Keep the raw value when it is not valid percent-encoding.
    }

    const parsed: unknown = JSON.parse(value);
    if (!isRecord(parsed)) return EMPTY_THEME_COOKIE;

    const mode = parsed["mode"];
    const lightLook = parsed["lightLook"];
    const darkLook = parsed["darkLook"];

    return {
      mode: isThemeMode(mode) ? mode : null,
      lightLook: isThemeLook(lightLook) ? lightLook : null,
      darkLook: isThemeLook(darkLook) ? darkLook : null,
    };
  } catch {
    return EMPTY_THEME_COOKIE;
  }
}
