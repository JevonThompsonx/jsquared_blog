import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { skipIfDummyDbEnv } from "./helpers/db-env-guard";

skipIfDummyDbEnv();

const STATIC_PATHS = [
  "/",
  "/about",
  "/explore",
  "/map",
  "/wishlist",
  "/search",
  "/search?q=zzzz-no-match",
  "/privacy",
  "/terms",
  "/accessibility",
  "/login",
  "/this-page-does-not-exist",
];

/** Follow real links so the run does not depend on fixture slugs. */
async function discoverPaths(page: Page): Promise<string[]> {
  const found = new Set<string>();
  const collect = async (path: string, prefixes: string[]) => {
    await page.goto(path);
    const hrefs = await page
      .locator("main a[href^='/']")
      .evaluateAll((links) =>
        links.map((link) => link.getAttribute("href") ?? ""),
      );
    for (const prefix of prefixes) {
      const match = hrefs.find((href) => href.startsWith(prefix));
      if (match) found.add(match);
    }
  };

  await collect("/explore", ["/category/", "/tag/", "/series/"]);
  await collect("/wishlist", ["/wishlist/"]);
  await collect("/", ["/posts/"]);
  const post = [...found].find((path) => path.startsWith("/posts/"));
  if (post) await collect(post, ["/author/"]);
  return [...found];
}

for (const colorScheme of ["light", "dark"] as const) {
  test(`every public page passes axe in ${colorScheme} mode`, async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const context = await browser.newContext({
      colorScheme,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    const paths = [...STATIC_PATHS, ...(await discoverPaths(page))];

    for (const path of paths) {
      await page.goto(path);
      await expect(page.getByRole("main")).toBeVisible();
      await expect(page.getByTestId("consent-banner")).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
        .analyze();
      expect
        .soft(
          results.violations.flatMap((violation) =>
            violation.nodes.map(
              (node) =>
                `${violation.id}: ${node.html.slice(0, 140)} ${node.any[0]?.message ?? ""}`,
            ),
          ),
          `${colorScheme} ${path}`,
        )
        .toEqual([]);
    }
    await context.close();
  });
}

test("public pages never scroll sideways", async ({ page }) => {
  test.setTimeout(240_000);
  const paths = [...STATIC_PATHS, ...(await discoverPaths(page))];

  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    for (const path of paths) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      );
      expect.soft(overflow, `${width}px ${path}`).toBeLessThanOrEqual(0);
    }
  }
});

test("no optional third party is contacted before consent", async ({
  page,
}) => {
  const thirdParty: string[] = [];
  page.on("request", (request) => {
    if (
      /plausible\.io|sentry\.io|stadiamaps\.com|spotify\.com|youtube|vimeo/.test(
        new URL(request.url()).hostname,
      )
    ) {
      thirdParty.push(request.url());
    }
  });

  for (const path of ["/map", ...(await discoverPaths(page))]) {
    await page.goto(path);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForLoadState("networkidle");
    // A preconnect is not a request, but it still hands over the IP address.
    await expect(
      page.locator('link[rel="preconnect"], link[rel="dns-prefetch"]'),
    ).toHaveCount(0);
  }

  expect(thirdParty).toEqual([]);

  await page.getByRole("button", { name: "Reject all" }).click();
  await page.reload();
  await expect(page.getByTestId("consent-banner")).toHaveCount(0);
  await page.getByRole("button", { name: "Privacy choices" }).click();
  await expect(page.getByTestId("consent-banner")).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the main pages still read as pages", async ({ page }) => {
    for (const path of ["/", "/about", "/search?q=lake", "/login"]) {
      await page.goto(path);
      await expect(page.locator("main h1"), path).toBeVisible();
    }
    await page.goto("/search");
    await page.locator("main input[type='search']").fill("lake");
    await page.locator("main input[type='search']").press("Enter");
    await expect(page).toHaveURL(/\/search\?q=lake$/);
    await page.goto("/");
    const post = await page
      .locator("main a[href^='/posts/']")
      .first()
      .getAttribute("href");
    await page.goto(post ?? "/posts/missing");
    await expect(page.locator(".prose-content")).toContainText(/\w{3,}/);
  });
});
