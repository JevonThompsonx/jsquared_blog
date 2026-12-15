import { expect, test, type Page } from "@playwright/test";

type CapturedTheme = {
  backgroundToken: string;
  mode: string | null;
  look: string | null;
  hasPreference: boolean;
};

declare global {
  interface Window {
    __themeAtInsertion?: CapturedTheme | null;
  }
}

/**
 * Records the computed theme of `.theme-root` the moment it is inserted into
 * the DOM, which is long before React hydrates. That is the first-paint state.
 */
async function captureThemeAtInsertion(page: Page) {
  await page.addInitScript(() => {
    window.__themeAtInsertion = null;
    const record = () => {
      const element = document.querySelector<HTMLElement>(".theme-root");
      if (!element || window.__themeAtInsertion) return;
      // One frame later the preset stylesheet is parsed and applied, and
      // hydration (which needs the JS bundles) has still not happened.
      window.requestAnimationFrame(() => {
        if (window.__themeAtInsertion) return;
        const styles = window.getComputedStyle(element);
        window.__themeAtInsertion = {
          backgroundToken: styles.getPropertyValue("--background").trim(),
          mode: element.getAttribute("data-theme-mode"),
          look: element.getAttribute("data-theme-look"),
          hasPreference: element.hasAttribute("data-theme-preference"),
        };
      });
    };
    new MutationObserver(record).observe(document, {
      childList: true,
      subtree: true,
    });
  });
}

async function readCapturedTheme(page: Page): Promise<CapturedTheme> {
  await page.waitForFunction(() => Boolean(window.__themeAtInsertion));
  return (await page.evaluate(() => window.__themeAtInsertion))!;
}

test.describe("theme first paint", () => {
  test.use({ colorScheme: "dark" });

  test("system dark paints dark before hydration", async ({ page }) => {
    await captureThemeAtInsertion(page);

    const response = await page.goto("/");
    const captured = await readCapturedTheme(page);

    expect(captured.hasPreference).toBe(false);
    // Dark sage preset, applied by the media query before hydration.
    expect(captured.backgroundToken).toContain("#19231d");

    // The preset stylesheet carries the request nonce. Browsers hide the
    // content attribute, so read the IDL property instead of getAttribute().
    const nonce = await page
      .locator("style[data-theme-presets]")
      .evaluate((element) => (element as HTMLStyleElement).nonce);
    expect(nonce).toBeTruthy();
    expect(response?.headers()["content-security-policy"]).toContain(
      `'nonce-${nonce}'`,
    );
  });

  test("a stored preference wins over the dark system", async ({
    page,
    context,
    baseURL,
  }) => {
    await context.addCookies([
      {
        name: "j2_theme",
        value: encodeURIComponent(
          JSON.stringify({
            mode: "light",
            lightLook: "sage",
            darkLook: "lichen",
          }),
        ),
        url: baseURL!,
      },
    ]);
    await captureThemeAtInsertion(page);

    await page.goto("/");
    const captured = await readCapturedTheme(page);

    expect(captured.hasPreference).toBe(true);
    expect(captured.mode).toBe("light");
    // Light sage preset from the cookie, despite the dark system preference.
    expect(captured.backgroundToken).toContain("#f6f2e8");
  });

  test("blocked localStorage still renders the page", async ({ page }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (error) => pageErrors.push(error.message));
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {
        configurable: true,
        get() {
          throw new DOMException("storage is blocked", "SecurityError");
        },
      });
    });

    await page.goto("/");

    await expect(page.locator("main").first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});
