// @vitest-environment jsdom

import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/link", () => ({
  default: ({
    children,
    href,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/script", () => ({
  default: ({ src }: { src: string }) => <span data-script={src} />,
}));

import { ProseContent } from "@/components/blog/prose-content";
import { ConsentBanner } from "@/components/consent/consent-banner";
import { EmbedFrame } from "@/components/consent/embed-frame";
import { PlausibleAnalytics } from "@/components/consent/plausible-analytics";
import { PrivacyChoicesButton } from "@/components/consent/privacy-choices-button";
import { CONSENT_STORAGE_KEY } from "@/lib/consent";
import { hasConsent, resetConsentStoreForTests } from "@/lib/consent-store";

const VIDEO =
  '<p>Hi</p><iframe src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ" title="Embedded video" loading="lazy"></iframe>';

function Page() {
  return (
    <>
      <PlausibleAnalytics domain="example.test" />
      <EmbedFrame
        height={152}
        provider="Spotify"
        src="https://open.spotify.com/embed/track/abc"
        title="Song"
      />
      <ProseContent html={VIDEO} />
      <PrivacyChoicesButton />
      <ConsentBanner />
    </>
  );
}

describe("consent gating", () => {
  let container: HTMLDivElement;
  let root: Root;

  const banner = () => container.querySelector("[data-testid=consent-banner]");
  const click = async (label: string) => {
    const button = [...container.querySelectorAll("button")].find((b) =>
      b.textContent?.startsWith(label),
    );
    if (!button) throw new Error(`No button "${label}"`);
    await act(async () => button.click());
  };

  beforeEach(async () => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    window.localStorage.clear();
    resetConsentStoreForTests();
    container = document.createElement("div");
    document.body.appendChild(container);
    root = createRoot(container);
    await act(async () => root.render(<Page />));
  });

  afterEach(async () => {
    await act(async () => root.unmount());
    container.remove();
    vi.unstubAllGlobals();
  });

  it("sends no third-party request from the server HTML", () => {
    const markup = renderToStaticMarkup(<Page />);

    expect(markup).not.toContain("<iframe");
    expect(markup).not.toContain("data-script");
    expect(markup).not.toContain("consent-banner");
  });

  it("asks first and loads nothing optional while undecided", () => {
    expect(banner()).not.toBeNull();
    expect(container.querySelector("iframe, [data-script]")).toBeNull();
    expect(hasConsent("errorMonitoring")).toBe(false);
  });

  it("stays off after a rejection and remembers it", async () => {
    await click("Reject all");

    expect(banner()).toBeNull();
    expect(container.querySelector("iframe, [data-script]")).toBeNull();
    resetConsentStoreForTests();
    expect(hasConsent("analytics")).toBe(false);
    expect(window.localStorage.getItem(CONSENT_STORAGE_KEY)).toContain(
      '"analytics":false',
    );
  });

  it("loads everything after acceptance", async () => {
    await click("Accept all");

    expect(container.querySelector("[data-script]")).not.toBeNull();
    expect(container.querySelectorAll("iframe")).toHaveLength(2);
    expect(hasConsent("errorMonitoring")).toBe(true);
  });

  it("saves one category at a time and reopens from the footer button", async () => {
    await click("Choose");
    await act(async () =>
      container.querySelector<HTMLInputElement>("[name=analytics]")?.click(),
    );
    await click("Save choices");

    expect(container.querySelector("[data-script]")).not.toBeNull();
    expect(container.querySelector("iframe")).toBeNull();

    await click("Privacy choices");
    expect(
      container.querySelector<HTMLInputElement>("[name=analytics]")?.checked,
    ).toBe(true);
    expect(document.activeElement?.id).toBe("consent-heading");
  });

  it("loads a single player or video on click without any consent", async () => {
    await click("Load Spotify");
    expect(container.querySelector('iframe[title="Song"]')).not.toBeNull();

    await click("Load YouTube");
    expect(
      container
        .querySelector('iframe[title="Embedded video"]')
        ?.getAttribute("src"),
    ).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(hasConsent("embeds")).toBe(false);
  });

  it("still works when storage is blocked", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    await click("Accept all");
    vi.restoreAllMocks();

    expect(banner()).toBeNull();
    expect(hasConsent("analytics")).toBe(true);
  });
});
