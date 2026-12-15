"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@workos-inc/authkit-nextjs/components";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";

import { LogoutLink } from "@/components/auth/logout-link";
import { useNextTheme } from "@/components/theme/theme-provider";
import { clearOfflineTripCache } from "@/lib/travel/offline-cache";
import { SavedPosts } from "./saved-posts";

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card-bg)]";

type ThemeMode = "light" | "dark";
type ThemeLook = "sage" | "lichen";

type SavedTheme = {
  mode: ThemeMode;
  lightLook: ThemeLook;
  darkLook: ThemeLook;
};

type ProfileData = {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  themePreference: string | null;
  email: string;
};

type FieldStatus = "idle" | "saving" | "saved" | "error";

const profileResponseSchema = z.object({
  profile: z.object({
    userId: z.string(),
    displayName: z.string(),
    avatarUrl: z.string().nullable(),
    themePreference: z.string().nullable(),
    email: z.string(),
  }),
});

const avatarErrorResponseSchema = z.object({
  error: z.string().optional(),
});

const avatarUploadResponseSchema = z.object({
  avatarUrl: z.string(),
});

// ---------------------------------------------------------------------------
// Avatar preset icons
// ---------------------------------------------------------------------------

type AvatarPreset = { id: string; label: string; bg: string; path: string };

const AVATAR_PRESETS: AvatarPreset[] = [
  {
    id: "j2:mountain",
    label: "Mountain",
    bg: "#7c9557",
    path: "M12 3L2 21h20L12 3zm0 4.5l6.2 10.5H5.8L12 7.5z",
  },
  {
    id: "j2:compass",
    label: "Compass",
    bg: "#557468",
    path: "M12 2a10 10 0 1 0 0 20A10 10 0 0 0 12 2zm0 18a8 8 0 1 1 0-16 8 8 0 0 1 0 16zm-1-9.5L9 16l5.5-2.5L16 8l-5.5 2.5z",
  },
  {
    id: "j2:tent",
    label: "Tent",
    bg: "#8b7355",
    path: "M12 2L3 18h18L12 2zm0 3.8L18.2 16H5.8L12 5.8zM10 16v4h4v-4",
  },
  {
    id: "j2:camera",
    label: "Camera",
    bg: "#6b7a8d",
    path: "M20 5h-3.2L15 3H9L7.2 5H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm-8 13a5 5 0 1 1 0-10 5 5 0 0 1 0 10zm0-8a3 3 0 1 0 0 6 3 3 0 0 0 0-6z",
  },
  {
    id: "j2:wave",
    label: "Wave",
    bg: "#4a8fa8",
    path: "M2 12c1.5-3 3-4.5 4.5-4.5S9 9 10.5 9 13.5 7.5 15 7.5 18 9 19.5 9 21 7.5 22 7.5M2 17c1.5-3 3-4.5 4.5-4.5S9 14 10.5 14 13.5 12.5 15 12.5 18 14 19.5 14 21 12.5 22 12.5",
  },
  {
    id: "j2:bike",
    label: "Bike",
    bg: "#5c8a5c",
    path: "M5 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm14 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 7l2 5H7l3-5h2zm0 0l2 5H19l-3-5h-4z",
  },
  {
    id: "j2:map",
    label: "Map",
    bg: "#a0785a",
    path: "M9 4L3 7v13l6-3 6 3 6-3V4l-6 3-6-3zm0 2.3L15 9v10.4L9 16.7V6.3zM7 6.7v10L3 18.7V7.3l4-2zm10 0l4 2v11.4l-4 1.6V6.7z",
  },
  {
    id: "j2:sun",
    label: "Sun",
    bg: "#c8843a",
    path: "M12 3v2M12 19v2M3 12H1M23 12h-2M5.6 5.6 4.2 4.2M19.8 19.8l-1.4-1.4M5.6 18.4l-1.4 1.4M19.8 4.2l-1.4 1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
  },
  {
    id: "j2:couple",
    label: "Couple",
    bg: "#8b5e6b",
    path: "M16 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 0a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm-8 10c0-4 3.6-7 8-7 1.5 0 2.9.3 4 .9A8.1 8.1 0 0 0 8 21H0zm24 0c0-4-3.6-7-8-7-1.5 0-2.9.3-4 .9A8.1 8.1 0 0 1 16 21h8z",
  },
];

function getPreset(avatarUrl: string | null): AvatarPreset | null {
  if (!avatarUrl?.startsWith("j2:")) return null;
  return AVATAR_PRESETS.find((p) => p.id === avatarUrl) ?? null;
}

function AvatarDisplay({
  avatarUrl,
  displayName,
  size,
}: {
  avatarUrl: string | null;
  displayName: string;
  size: number;
}) {
  const preset = getPreset(avatarUrl);
  const initials = displayName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  const style = {
    width: size,
    height: size,
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
    overflow: "hidden",
    background: preset ? preset.bg : "var(--primary)",
  } satisfies React.CSSProperties;

  if (preset) {
    return (
      <div style={style}>
        <svg
          fill="none"
          height={size * 0.55}
          stroke="white"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
          width={size * 0.55}
        >
          <path d={preset.path} />
        </svg>
      </div>
    );
  }

  if (avatarUrl && !avatarUrl.startsWith("j2:")) {
    return (
      <Image
        alt={displayName}
        height={size}
        src={avatarUrl}
        style={{ ...style, objectFit: "cover" }}
        width={size}
      />
    );
  }

  return (
    <div
      style={{
        ...style,
        fontSize: size * 0.35,
        fontWeight: 700,
        color: "white",
      }}
    >
      {initials}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function isThemeMode(value: unknown): value is ThemeMode {
  return value === "light" || value === "dark";
}

function isThemeLook(value: unknown): value is ThemeLook {
  return value === "sage" || value === "lichen";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object";
}

function parseSavedTheme(raw: string): SavedTheme | null {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isRecord(parsed)) {
      const mode = parsed["mode"];
      const lightLook = parsed["lightLook"];
      const darkLook = parsed["darkLook"];

      if (
        isThemeMode(mode) &&
        isThemeLook(lightLook) &&
        isThemeLook(darkLook)
      ) {
        return { mode, lightLook, darkLook };
      }
    }
  } catch {
    // malformed
  }
  return null;
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function AccountSettings({
  initialTab = "settings",
}: {
  initialTab?: "settings" | "saved";
} = {}) {
  const router = useRouter();
  const { mode, lightLook, darkLook, lookLabel, restorePreference } =
    useNextTheme();
  const didInit = useRef(false);
  const mountedRef = useRef(true);
  const restorePreferenceRef = useRef(restorePreference);
  const [activeTab, setActiveTab] = useState<"settings" | "saved">(initialTab);

  const { user, loading } = useAuth();

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Form fields
  const [displayName, setDisplayName] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");

  // Per-section statuses
  const [nameStatus, setNameStatus] = useState<FieldStatus>("idle");
  const [nameError, setNameError] = useState<string | null>(null);
  const [avatarStatus, setAvatarStatus] = useState<FieldStatus>("idle");
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [themeStatus, setThemeStatus] = useState<FieldStatus>("idle");

  // Data export / account deletion
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteStatus, setDeleteStatus] = useState<
    "idle" | "deleting" | "error"
  >("idle");
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    restorePreferenceRef.current = restorePreference;
  }, [restorePreference]);

  useEffect(() => {
    if (loading || user) return;
    const redirectTo =
      activeTab === "saved" ? "/account?tab=saved" : "/account";
    router.replace(`/login?redirectTo=${encodeURIComponent(redirectTo)}`);
  }, [loading, user, activeTab, router]);

  useEffect(() => {
    if (loading || !user || didInit.current) return;
    didInit.current = true;

    void (async () => {
      try {
        const res = await fetch("/api/account/profile");

        if (!res.ok) {
          if (mountedRef.current)
            setLoadError("Failed to load profile. Please refresh.");
          return;
        }

        const json = profileResponseSchema.parse(await res.json());
        if (!mountedRef.current) return;
        const loaded = json.profile;
        setProfile(loaded);
        setDisplayName(loaded.displayName);
        setAvatarUrl(loaded.avatarUrl ?? "");

        if (loaded.themePreference) {
          const saved = parseSavedTheme(loaded.themePreference);
          if (saved)
            restorePreferenceRef.current(
              saved.mode,
              saved.lightLook,
              saved.darkLook,
            );
        }
      } catch {
        if (mountedRef.current)
          setLoadError("Failed to load profile. Please refresh.");
      }
    })();
  }, [loading, user]);

  async function patchProfile(
    fields: Record<string, unknown>,
  ): Promise<boolean> {
    try {
      const res = await fetch("/api/account/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(fields),
      });

      return res.ok;
    } catch {
      return false;
    }
  }

  async function saveAvatarUrl(url: string) {
    setAvatarStatus("saving");
    setAvatarError(null);
    const ok = await patchProfile({ avatarUrl: url });
    if (ok) {
      setAvatarUrl(url);
      setProfile((prev) => (prev ? { ...prev, avatarUrl: url || null } : prev));
      setAvatarStatus("saved");
      setTimeout(() => setAvatarStatus("idle"), 3000);
    } else {
      setAvatarError("Failed to update avatar.");
      setAvatarStatus("error");
    }
  }

  async function handleSaveDisplayName(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) return;

    setNameStatus("saving");
    setNameError(null);
    const ok = await patchProfile({ displayName: trimmed });
    if (ok) {
      setProfile((prev) => (prev ? { ...prev, displayName: trimmed } : prev));
      setNameStatus("saved");
      setTimeout(() => setNameStatus("idle"), 3000);
    } else {
      setNameError("Failed to update display name.");
      setNameStatus("error");
    }
  }

  async function handleSelectPreset(presetId: string) {
    await saveAvatarUrl(presetId);
  }

  async function handleAvatarFileChange(
    e: React.ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingAvatar(true);
    setAvatarError(null);

    const form = new FormData();
    form.append("file", file);

    try {
      const res = await fetch("/api/account/avatar", {
        method: "POST",
        body: form,
      });

      if (!res.ok) {
        const json = avatarErrorResponseSchema.parse(await res.json());
        setAvatarError(json.error ?? "Upload failed.");
        return;
      }

      const json = avatarUploadResponseSchema.parse(await res.json());
      setAvatarUrl(json.avatarUrl);
      setProfile((prev) =>
        prev ? { ...prev, avatarUrl: json.avatarUrl } : prev,
      );
      setAvatarStatus("saved");
      setTimeout(() => setAvatarStatus("idle"), 3000);
    } catch {
      setAvatarError("Upload failed. Please try again.");
    } finally {
      setUploadingAvatar(false);
      // Reset input so same file can be re-selected
      e.target.value = "";
    }
  }

  async function handleSaveAvatarUrl(e: React.FormEvent) {
    e.preventDefault();
    await saveAvatarUrl(avatarUrl.trim());
  }

  async function handleSaveTheme() {
    setThemeStatus("saving");
    const pref: SavedTheme = { mode, lightLook, darkLook };
    const ok = await patchProfile({ themePreference: JSON.stringify(pref) });
    if (ok) {
      setThemeStatus("saved");
      setTimeout(() => setThemeStatus("idle"), 3000);
    } else {
      setThemeStatus("error");
    }
  }

  async function handleExportData() {
    setExporting(true);
    setExportError(null);
    try {
      const res = await fetch("/api/account/export");
      if (!res.ok) {
        setExportError("Failed to prepare your data. Please try again.");
        return;
      }

      const blob = await res.blob();
      const filename = `j2-account-export-${new Date()
        .toISOString()
        .slice(0, 10)}.json`;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setExportError("Failed to prepare your data. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleteStatus("deleting");
    setDeleteError(null);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteConfirmation }),
      });

      if (!res.ok) {
        const json: unknown = await res.json().catch(() => null);
        const message =
          json && typeof json === "object" && "error" in json
            ? String((json as { error: unknown }).error)
            : "Failed to delete account.";
        setDeleteError(message);
        setDeleteStatus("error");
        return;
      }

      // The WorkOS identity outlives the local account, so sign out right
      // away; otherwise the next request would recreate an empty account.
      // A full document navigation is required: the logout route clears
      // HttpOnly cookies and redirects to WorkOS.
      await clearOfflineTripCache();
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/api/auth/logout");
    } catch {
      setDeleteError("Failed to delete account. Please try again.");
      setDeleteStatus("error");
    }
  }

  if (loadError) {
    return (
      <div
        className="rounded-2xl border border-[var(--color-error-soft-border)] bg-[var(--color-error-soft-bg)] px-6 py-8 text-center"
        role="alert"
      >
        <p className="text-sm text-[var(--color-error-text)]">{loadError}</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="h-10 w-10 animate-spin rounded-full border-b-2 border-[var(--primary)]" />
      </div>
    );
  }

  const modeLabel = mode === "light" ? "Light" : "Dark";

  return (
    <div>
      <h1 className="mb-5 text-2xl font-bold text-[var(--text-primary)] sm:text-3xl">
        Account Settings
      </h1>

      <div
        aria-label="Account sections"
        className="mb-8 flex flex-wrap gap-2 border-b border-[var(--border)]"
        role="tablist"
      >
        <button
          aria-controls="account-panel-settings"
          aria-selected={activeTab === "settings"}
          className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card-bg)] ${
            activeTab === "settings"
              ? "border-[var(--primary)] text-[var(--primary)]"
              : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
          id="account-tab-settings"
          onClick={() => {
            setActiveTab("settings");
            router.replace("/account");
          }}
          role="tab"
          type="button"
        >
          Settings
        </button>
        <button
          aria-controls="account-panel-saved"
          aria-selected={activeTab === "saved"}
          className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card-bg)] ${
            activeTab === "saved"
              ? "border-[var(--primary)] text-[var(--primary)]"
              : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          }`}
          id="account-tab-saved"
          onClick={() => {
            setActiveTab("saved");
            router.replace("/account?tab=saved");
          }}
          role="tab"
          type="button"
        >
          Saved
        </button>
      </div>

      {activeTab === "saved" ? (
        <div
          aria-labelledby="account-tab-saved"
          id="account-panel-saved"
          role="tabpanel"
        >
          <SavedPosts />
        </div>
      ) : (
        <div
          aria-labelledby="account-tab-settings"
          id="account-panel-settings"
          role="tabpanel"
        >
          {/* Profile */}
          <section className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-4 shadow-sm sm:p-6">
            <h2 className="mb-6 text-xl font-semibold text-[var(--text-primary)]">
              Profile
            </h2>

            {/* Avatar preview */}
            <div className="mb-6 flex items-center gap-4">
              <AvatarDisplay
                avatarUrl={profile.avatarUrl}
                displayName={profile.displayName}
                size={64}
              />
              <div>
                <p className="font-semibold text-[var(--text-primary)]">
                  {profile.displayName}
                </p>
                <p className="text-sm text-[var(--text-secondary)]">
                  {profile.email}
                </p>
              </div>
            </div>

            {/* Display name */}
            <form className="mb-6" onSubmit={handleSaveDisplayName}>
              <label
                className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
                htmlFor="displayName"
              >
                Display name
              </label>
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  aria-describedby={
                    nameError ? "display-name-error" : undefined
                  }
                  aria-invalid={nameError ? true : undefined}
                  className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card-bg)]"
                  id="displayName"
                  maxLength={50}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your display name"
                  type="text"
                  value={displayName}
                />
                <button
                  className={`rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--on-primary)] transition-opacity disabled:opacity-50 ${FOCUS_RING}`}
                  disabled={nameStatus === "saving" || !displayName.trim()}
                  type="submit"
                >
                  {nameStatus === "saving" ? "Saving…" : "Save"}
                </button>
              </div>
              {nameError ? (
                <p
                  className="mt-2 text-sm text-[var(--color-error-text)]"
                  id="display-name-error"
                  role="alert"
                >
                  {nameError}
                </p>
              ) : null}
              {nameStatus === "saved" ? (
                <p
                  className="mt-2 text-sm text-[var(--color-success-text)]"
                  role="status"
                >
                  Display name updated.
                </p>
              ) : null}
            </form>

            {/* Avatar */}
            <div>
              <p className="mb-3 text-sm font-medium text-[var(--text-primary)]">
                Avatar
              </p>

              {/* Preset icon grid */}
              <p className="mb-2 text-xs text-[var(--text-secondary)]">
                Choose a preset icon
              </p>
              <div className="mb-4 flex flex-wrap gap-2">
                {AVATAR_PRESETS.map((preset) => {
                  const isSelected = profile.avatarUrl === preset.id;
                  return (
                    <button
                      key={preset.id}
                      aria-label={preset.label}
                      className={`rounded-full p-0.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card-bg)] ${isSelected ? "ring-2 ring-[var(--primary)] ring-offset-2 ring-offset-[var(--card-bg)]" : "opacity-80 hover:opacity-100"}`}
                      disabled={avatarStatus === "saving" || uploadingAvatar}
                      onClick={() => void handleSelectPreset(preset.id)}
                      title={preset.label}
                      type="button"
                    >
                      <AvatarDisplay
                        avatarUrl={preset.id}
                        displayName={preset.label}
                        size={40}
                      />
                    </button>
                  );
                })}
              </div>

              {/* File upload */}
              <p className="mb-2 text-xs text-[var(--text-secondary)]">
                Or upload a photo
              </p>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] hover:border-[var(--primary)] focus-within:ring-2 focus-within:ring-[var(--primary)] focus-within:ring-offset-2 focus-within:ring-offset-[var(--card-bg)] disabled:opacity-50">
                <svg
                  aria-hidden="true"
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path
                    d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {uploadingAvatar ? "Uploading…" : "Upload image"}
                <input
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="sr-only"
                  disabled={uploadingAvatar || avatarStatus === "saving"}
                  onChange={(e) => void handleAvatarFileChange(e)}
                  type="file"
                />
              </label>
              <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
                JPEG, PNG, WebP or GIF — max 5 MB
              </p>

              {/* URL input fallback */}
              <form className="mt-4" onSubmit={handleSaveAvatarUrl}>
                <label
                  className="mb-1 block text-xs font-medium text-[var(--text-secondary)]"
                  htmlFor="avatarUrl"
                >
                  Or paste an image URL
                </label>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    aria-describedby={avatarError ? "avatar-error" : undefined}
                    aria-invalid={avatarError ? true : undefined}
                    className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card-bg)]"
                    id="avatarUrl"
                    onChange={(e) => setAvatarUrl(e.target.value)}
                    placeholder="https://..."
                    type="url"
                    value={avatarUrl.startsWith("j2:") ? "" : avatarUrl}
                  />
                  <button
                    className={`rounded-lg bg-[var(--primary)] px-4 py-2 text-sm font-semibold text-[var(--on-primary)] transition-opacity disabled:opacity-50 ${FOCUS_RING}`}
                    disabled={avatarStatus === "saving" || uploadingAvatar}
                    type="submit"
                  >
                    {avatarStatus === "saving" ? "Saving…" : "Save"}
                  </button>
                </div>
              </form>

              {avatarError ? (
                <p
                  className="mt-2 text-sm text-[var(--color-error-text)]"
                  id="avatar-error"
                  role="alert"
                >
                  {avatarError}
                </p>
              ) : null}
              {avatarStatus === "saved" ? (
                <p
                  className="mt-2 text-sm text-[var(--color-success-text)]"
                  role="status"
                >
                  Avatar updated.
                </p>
              ) : null}
            </div>
          </section>

          {/* Theme preference */}
          <section className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-semibold text-[var(--text-primary)]">
              Theme preference
            </h2>
            <p className="mb-4 text-sm text-[var(--text-secondary)]">
              Current theme:{" "}
              <strong className="text-[var(--text-primary)]">
                {modeLabel} · {lookLabel}
              </strong>
            </p>
            <p className="mb-5 text-sm text-[var(--text-secondary)]">
              Use the theme toggle in the header to change mode or look, then
              save your preference here.
            </p>
            <button
              className={`rounded-lg bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-[var(--on-primary)] transition-opacity disabled:opacity-50 ${FOCUS_RING}`}
              disabled={themeStatus === "saving"}
              onClick={() => void handleSaveTheme()}
              type="button"
            >
              {themeStatus === "saving"
                ? "Saving…"
                : "Save current theme as preference"}
            </button>
            {themeStatus === "saved" ? (
              <p
                className="mt-3 text-sm text-[var(--color-success-text)]"
                role="status"
              >
                Theme preference saved.
              </p>
            ) : null}
            {themeStatus === "error" ? (
              <p
                className="mt-3 text-sm text-[var(--color-error-text)]"
                role="alert"
              >
                Failed to save theme preference.
              </p>
            ) : null}
          </section>

          {/* Email */}
          <section className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-semibold text-[var(--text-primary)]">
              Email
            </h2>
            <p className="mb-1 text-sm text-[var(--text-secondary)]">
              Current email
            </p>
            <p className="mb-5 font-medium text-[var(--text-primary)]">
              {profile.email}
            </p>

            <p className="text-sm text-[var(--text-secondary)]">
              Email one-time codes, passkeys, verification, and account recovery
              are managed by WorkOS AuthKit. Use the hosted sign-in page to
              update your account.
            </p>
          </section>

          {/* Your data */}
          <section className="mb-6 rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-semibold text-[var(--text-primary)]">
              Your data
            </h2>
            <p className="mb-5 text-sm text-[var(--text-secondary)]">
              Download a copy of what this site stores about you: your profile,
              comments, likes and bookmarks, as a JSON file.
            </p>
            <button
              className={`rounded-lg bg-[var(--primary)] px-5 py-2 text-sm font-semibold text-[var(--on-primary)] transition-opacity disabled:opacity-50 ${FOCUS_RING}`}
              disabled={exporting}
              onClick={() => void handleExportData()}
              type="button"
            >
              {exporting ? "Preparing…" : "Download my data"}
            </button>
            {exportError ? (
              <p
                className="mt-3 text-sm text-[var(--color-error-text)]"
                role="alert"
              >
                {exportError}
              </p>
            ) : null}
          </section>

          {/* Delete account */}
          <section className="mb-6 rounded-2xl border border-[var(--color-error-soft-border)] bg-[var(--color-error-soft-bg)] p-6 shadow-sm">
            <h2 className="mb-4 text-xl font-semibold text-[var(--color-error-text)]">
              Delete account
            </h2>
            <p className="mb-2 text-sm text-[var(--text-secondary)]">
              This permanently removes your profile, comments, likes and
              bookmarks from this site. It cannot be undone. Your WorkOS sign-in
              identity is managed by WorkOS, and you are signed out afterwards.
            </p>
            <p className="mb-4 text-sm text-[var(--text-secondary)]">
              Prefer a copy first? Use “Download my data” above.
            </p>
            <label
              className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
              htmlFor="delete-account-confirmation"
            >
              Type DELETE to confirm
            </label>
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                aria-describedby={
                  deleteError ? "delete-account-error" : undefined
                }
                aria-invalid={deleteError ? true : undefined}
                autoComplete="off"
                className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm text-[var(--text-primary)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--card-bg)]"
                id="delete-account-confirmation"
                onChange={(e) => setDeleteConfirmation(e.target.value)}
                placeholder="DELETE"
                type="text"
                value={deleteConfirmation}
              />
              <button
                className={`rounded-lg border border-[var(--color-error-soft-border)] bg-[var(--color-error-soft-bg)] px-5 py-2 text-sm font-semibold text-[var(--color-error-text)] transition-opacity disabled:opacity-50 ${FOCUS_RING}`}
                disabled={
                  deleteConfirmation !== "DELETE" || deleteStatus === "deleting"
                }
                onClick={() => void handleDeleteAccount()}
                type="button"
              >
                {deleteStatus === "deleting"
                  ? "Deleting…"
                  : "Delete my account"}
              </button>
            </div>
            {deleteError ? (
              <p
                className="mt-3 text-sm text-[var(--color-error-text)]"
                id="delete-account-error"
                role="alert"
              >
                {deleteError}
              </p>
            ) : null}
          </section>

          {/* Sign out */}
          <section className="rounded-2xl border border-[var(--border)] bg-[var(--card-bg)] p-6 shadow-sm">
            <h2 className="mb-3 text-xl font-semibold text-[var(--text-primary)]">
              Sign out
            </h2>
            <p className="mb-5 text-sm text-[var(--text-secondary)]">
              You will be returned to the home page.
            </p>
            <LogoutLink
              className={`inline-flex rounded-lg border border-[var(--color-error-soft-border)] bg-[var(--color-error-soft-bg)] px-5 py-2 text-sm font-semibold text-[var(--color-error-text)] transition-colors hover:opacity-90 ${FOCUS_RING}`}
              href="/api/auth/logout"
            >
              Sign out
            </LogoutLink>
          </section>
        </div>
      )}
    </div>
  );
}
