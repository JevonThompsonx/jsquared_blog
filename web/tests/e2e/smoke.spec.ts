import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

import {
  adminStorageStatePath,
  adminTest,
  canRunAdminMutationFlows,
  configuredAdminPostId,
  getAdminMutationHint,
  getAdminStorageStateHint,
  hasAdminStorageState,
  openAdminCommentsPage,
  selectThemeOption,
} from "./helpers/admin";
import { skipIfDummyDbEnv } from "./helpers/db-env-guard";

skipIfDummyDbEnv();

type AxePage = ConstructorParameters<typeof AxeBuilder>[0]["page"];

function buildAxe(
  page: Parameters<typeof test>[0] extends never
    ? never
    : import("@playwright/test").Page,
) {
  return new AxeBuilder({ page: page as unknown as AxePage });
}

// These tests run against a live server (local dev or production).
// Set E2E_BASE_URL to target a specific environment, otherwise defaults to
// http://127.0.0.1:3100 (the managed local dev server starts automatically).

const statusOptionLabels: Record<"published" | "draft" | "scheduled", string> =
  {
    published: "Published",
    draft: "Draft",
    scheduled: "Scheduled",
  };

function getFirstMatchedPath(html: string, pattern: RegExp): string | null {
  const match = html.match(pattern);
  return match?.[1] ?? null;
}

async function discoverPublicSeriesPath(request: {
  get: (url: string) => Promise<{ status(): number; text(): Promise<string> }>;
}): Promise<string | null> {
  const homepageResponse = await request.get("/");
  if (homepageResponse.status() !== 200) {
    return null;
  }

  const homepageHtml = await homepageResponse.text();
  const homepageSeriesSlug =
    homepageHtml.match(/href="\/series\/([^"?#/]+)"/)?.[1] ?? null;
  if (homepageSeriesSlug) {
    return `/series/${homepageSeriesSlug}`;
  }

  const postPath = getFirstMatchedPath(
    homepageHtml,
    /href="(\/posts\/[^"?#]+)"/,
  );
  if (!postPath) {
    return null;
  }

  const postResponse = await request.get(postPath);
  if (postResponse.status() !== 200) {
    return null;
  }

  const postHtml = await postResponse.text();
  const postSeriesSlug =
    postHtml.match(/href="\/series\/([^"?#/]+)"/)?.[1] ?? null;
  return postSeriesSlug ? `/series/${postSeriesSlug}` : null;
}

test.describe("public pages smoke tests", () => {
  test("homepage loads with post feed", async ({ page }) => {
    await page.goto("/");
    // Header is present
    await expect(page.locator("header")).toBeVisible();
    // At least one post card renders
    await expect(page.locator("article").first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test("sitemap.xml returns valid XML", async ({ request }) => {
    const response = await request.get("/sitemap.xml");
    expect(response.status()).toBe(200);
    const contentType = response.headers()["content-type"] ?? "";
    expect(contentType).toMatch(/xml/);
    const body = await response.text();
    expect(body).toContain("<urlset");
    expect(body).toContain("jsquaredadventures.com");
  });

  test("RSS feed returns valid XML", async ({ request }) => {
    const response = await request.get("/feed.xml");
    expect(response.status()).toBe(200);
    const contentType = response.headers()["content-type"] ?? "";
    expect(contentType).toMatch(/xml/);
    const body = await response.text();
    expect(body).toContain("<rss");
  });

  test("favicon route resolves without 404", async ({ request }) => {
    const response = await request.get("/favicon.ico");
    expect(response.status()).toBe(200);
    expect(response.url()).toMatch(/\/icon\.svg$/);
  });

  test("category RSS feed returns valid XML", async ({ request }) => {
    const response = await request.get("/category/Travel/feed.xml");
    expect(response.status()).toBe(200);
    const contentType = response.headers()["content-type"] ?? "";
    expect(contentType).toMatch(/xml/);
    const body = await response.text();
    expect(body).toContain("<rss");
    expect(body).toContain("Travel");
  });

  test("tag RSS feed returns valid XML when a public tag exists", async ({
    request,
  }) => {
    const homepageResponse = await request.get("/");
    expect(homepageResponse.status()).toBe(200);

    const homepageHtml = await homepageResponse.text();
    const tagMatch = homepageHtml.match(/href="\/tag\/([^"?#/]+)"/);

    test.skip(
      !tagMatch,
      "No public tag links were available to verify a tag feed.",
    );

    const tagSlug = tagMatch?.[1];
    const response = await request.get(`/tag/${tagSlug}/feed.xml`);
    expect(response.status()).toBe(200);
    const contentType = response.headers()["content-type"] ?? "";
    expect(contentType).toMatch(/xml/);
    const body = await response.text();
    expect(body).toContain("<rss");
  });

  test("404 page returns 404 status", async ({ request }) => {
    const response = await request.get("/this-page-does-not-exist-xyz");
    expect(response.status()).toBe(404);
  });

  test("auth session endpoint returns JSON", async ({ request }) => {
    const response = await request.get("/api/auth/session");
    expect(response.status()).toBe(200);
    const contentType = response.headers()["content-type"] ?? "";
    expect(contentType).toMatch(/json/);
  });

  test("unauthenticated comment POST returns 401", async ({ request }) => {
    // Pick a plausible post ID — 401 fires before the DB lookup
    const response = await request.post("/api/posts/nonexistent/comments", {
      data: { content: "test" },
    });
    expect(response.status()).toBe(401);
  });

  test("category page loads", async ({ page }) => {
    await page.goto("/category/Travel");
    await expect(page.locator("header")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Travel", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Filtered stories feed" }),
    ).toBeVisible();
  });

  test("about page loads", async ({ page }) => {
    await page.goto("/about");
    await expect(page.locator("header")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "The story behind J²" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Browse stories →" }),
    ).toBeVisible();
  });

  test("map page loads its shell", async ({ page }) => {
    await page.goto("/map");
    await expect(page.getByRole("main").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Adventure Map" }),
    ).toBeVisible();
    await expect(
      page.getByText(
        /story|stories pinned to the map|Stories will appear here as locations are added\./i,
      ),
    ).toBeVisible();

    // The map stays off until the reader asks for it.
    const loadMap = page.getByRole("button", { name: /load .*map/i });
    if (await loadMap.count()) await loadMap.click();

    const mapRegion = page.getByTestId("world-map").first();
    const mapUnavailable = page.getByText(/Map unavailable/i).first();

    await expect
      .poll(
        async () => (await mapRegion.count()) + (await mapUnavailable.count()),
        {
          message:
            "expected either the interactive map or the map unavailable fallback",
        },
      )
      .toBeGreaterThan(0);

    if (await mapRegion.count()) {
      await expect(mapRegion).toBeVisible();
      await expect(mapRegion).toHaveAttribute("data-map-ready", "true");
      const box = await mapRegion.boundingBox();
      expect(box?.width ?? 0).toBeGreaterThan(0);
      expect(box?.height ?? 0).toBeGreaterThan(0);
    } else {
      await expect(mapUnavailable).toBeVisible();
    }
  });

  test("wishlist page loads its shell", async ({ page }) => {
    await page.goto("/wishlist");
    await expect(page.getByRole("main").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Travel Wishlist" }),
    ).toBeVisible();
    await expect(
      page
        .getByText(
          /destination is on the public wishlist|destinations are on the public wishlist|No destinations are on the public wishlist yet\.|Wishlist temporarily unavailable\./i,
        )
        .first(),
    ).toBeVisible();
  });

  test("signup page renders the hosted email-code notice", async ({ page }) => {
    await page.goto("/signup");
    const main = page.getByRole("main");
    await expect(main).toBeVisible();
    await expect(
      main.getByRole("heading", { name: "Create an account" }),
    ).toBeVisible();
    await expect(main.getByText(/one-time email code/i)).toBeVisible();
    await expect(main.getByText(/expire after 10 minutes/i)).toBeVisible();
    await expect(
      main.getByRole("link", { name: "Continue to sign up" }),
    ).toHaveAttribute("href", "/api/auth/signup");
    await expect(main.locator('input[type="password"]')).toHaveCount(0);
  });

  test("tag page loads when a public tag exists", async ({ page, request }) => {
    const homepageResponse = await request.get("/");
    expect(homepageResponse.status()).toBe(200);

    const homepageHtml = await homepageResponse.text();
    const tagSlug = homepageHtml.match(/href="\/tag\/([^"?#/]+)"/)?.[1] ?? null;
    const tagPath = tagSlug ? `/tag/${tagSlug}` : null;

    test.skip(
      !tagPath,
      "No public tag links were available to verify a tag page.",
    );

    await page.goto(tagPath!);
    await expect(page.locator("main").first()).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator('a[href="/"]').first()).toBeVisible();
    await expect(
      page.getByRole("region", { name: "Filtered stories feed" }),
    ).toBeVisible();
  });

  test("series page loads when a public series exists", async ({
    page,
    request,
  }) => {
    const seriesPath = await discoverPublicSeriesPath(request);

    test.skip(
      !seriesPath,
      "No public series links were available to verify a series page.",
    );

    await page.goto(seriesPath!);
    await expect(page.locator("main").first()).toBeVisible();
    await expect(page.getByText(/^Series$/)).toBeVisible();
    await expect(page.locator('a[href="/"]').first()).toBeVisible();
    await expect(
      page
        .getByText(/^\d+\s+(part|parts)$/i)
        .or(page.getByText(/^No published posts yet$/i)),
    ).toBeVisible();
  });

  test("published post detail page loads when a public story exists", async ({
    page,
    request,
  }) => {
    const homepageResponse = await request.get("/");
    expect(homepageResponse.status()).toBe(200);

    const homepageHtml = await homepageResponse.text();
    const postPath = getFirstMatchedPath(
      homepageHtml,
      /href="(\/posts\/[^"?#]+)"/,
    );

    test.skip(
      !postPath,
      "No public post links were available to verify a published story page.",
    );

    await page.goto(postPath!);
    await expect(page.locator("article")).toBeVisible();
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.locator("#article-top").getByText(/min read/),
    ).toBeVisible();
  });

  test("search page is accessible", async ({ page }) => {
    await page.goto("/search?q=adventure");
    await expect(page.getByRole("main").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Results for/i }),
    ).toBeVisible();
  });

  test("login page renders the hosted email-code notice", async ({ page }) => {
    await page.goto("/login");
    const main = page.getByRole("main");
    await expect(main).toBeVisible();
    await expect(
      main.getByRole("heading", { name: "Sign in", exact: true }),
    ).toBeVisible();
    await expect(main.getByText(/one-time email code/i)).toBeVisible();
    await expect(main.getByText(/expire after 10 minutes/i)).toBeVisible();
    await expect(
      main.getByRole("link", { name: "Continue to sign in" }),
    ).toHaveAttribute("href", "/api/auth/login");
    await expect(main.locator('input[type="password"]')).toHaveCount(0);
  });

  test("the Saved tab redirects unauthenticated readers to sign in", async ({
    page,
  }) => {
    await page.goto("/account?tab=saved");
    await page.waitForURL(/\/login\?redirectTo=%2Faccount%3Ftab%3Dsaved$/);
    await expect(
      page.getByRole("heading", { name: "Sign in", exact: true }),
    ).toBeVisible();
  });

  // 6.A.1: axe-core accessibility checks on key public pages
  test("homepage has no critical axe-core violations", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("article").first()).toBeVisible({
      timeout: 15_000,
    });
    const results = await buildAxe(page)
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test("category page has no critical axe-core violations", async ({
    page,
  }) => {
    await page.goto("/category/Travel");
    await expect(
      page.getByRole("heading", { name: "Travel", exact: true }),
    ).toBeVisible({ timeout: 10_000 });
    const results = await buildAxe(page)
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test("login page has no critical axe-core violations", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("main")).toBeVisible();
    const results = await buildAxe(page)
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });

  test("admin redirects to WorkOS sign-in when unauthenticated", async ({
    browser,
  }) => {
    // Use a fresh context with no storage state so we are definitely unauthenticated,
    // regardless of any saved admin session on the test runner machine.
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin(?:\?.*)?$/, { timeout: 10_000 });
    await expect(
      page.getByRole("heading", { name: "Editorial control center" }),
    ).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("link", { name: "Sign in with WorkOS" }),
    ).toHaveAttribute("href", "/api/auth/login?returnTo=%2Fadmin");
    await expect(
      page.getByRole("main").getByText(/one-time code.*10 minutes/i),
    ).toBeVisible();
    await context.close();
  });

  test("admin new-post route redirects to sign-in when unauthenticated", async ({
    browser,
  }) => {
    const context = await browser.newContext({ storageState: undefined });
    const page = await context.newPage();
    await page.goto("/admin/posts/new");
    await expect(page).toHaveURL(/\/admin(?:\?.*)?$/, { timeout: 10_000 });
    await expect(
      page.getByRole("heading", { name: "Editorial control center" }),
    ).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("link", { name: "Sign in with WorkOS" }),
    ).toHaveAttribute("href", "/api/auth/login?returnTo=%2Fadmin");
    await expect(
      page.getByRole("main").getByText(/one-time code.*10 minutes/i),
    ).toBeVisible();
    await context.close();
  });
});

adminTest.describe("authenticated admin smoke tests", () => {
  if (adminStorageStatePath) {
    adminTest.use({ storageState: adminStorageStatePath });
  }
  adminTest.skip(!hasAdminStorageState, getAdminStorageStateHint());

  adminTest("admin can filter, clone, and preview a post", async ({ page }) => {
    adminTest.skip(!canRunAdminMutationFlows, getAdminMutationHint());

    await page.goto("/admin");

    const postRows = page.getByTestId("admin-post-row");
    await expect(postRows.first()).toBeVisible({ timeout: 15_000 });

    const firstPostRow = postRows.first();
    const firstPostTitle =
      (
        await firstPostRow.getByTestId("admin-post-title").textContent()
      )?.trim() ?? "";
    expect(firstPostTitle.length).toBeGreaterThan(0);

    const searchQuery = firstPostTitle
      .slice(0, Math.min(12, firstPostTitle.length))
      .trim();
    await page.getByLabel("Search posts").fill(searchQuery);
    await page.waitForURL(
      (url) => url.searchParams.get("search") === searchQuery,
      { timeout: 10_000 },
    );
    await expect(
      page
        .getByTestId("admin-post-row")
        .first()
        .getByTestId("admin-post-title"),
    ).toContainText(searchQuery);

    const filteredFirstRow = page.getByTestId("admin-post-row").first();
    const filteredStatus =
      await filteredFirstRow.getAttribute("data-post-status");
    if (
      filteredStatus === "published" ||
      filteredStatus === "draft" ||
      filteredStatus === "scheduled"
    ) {
      await selectThemeOption(
        page,
        "Filter posts by status",
        statusOptionLabels[filteredStatus],
      );
      await page.waitForURL(
        (url) => url.searchParams.get("status") === filteredStatus,
        { timeout: 10_000 },
      );
      await expect(page.getByTestId("admin-post-row").first()).toHaveAttribute(
        "data-post-status",
        filteredStatus,
      );
    }

    await filteredFirstRow.getByTestId("admin-post-clone").click();
    await page.waitForURL(
      (url) =>
        /^\/admin\/posts\/[^/]+\/edit$/.test(url.pathname) &&
        url.searchParams.get("cloned") === "1",
      { timeout: 15_000 },
    );
    await expect(
      page.getByText("Draft clone created. You are editing the clone."),
    ).toBeVisible();

    const previewButton = page.getByRole("button", { name: "Preview" });
    await expect(previewButton).toBeVisible();
    const popupPromise = page.waitForEvent("popup");
    await previewButton.click();
    const previewPage = await popupPromise;

    await previewPage.waitForLoadState("domcontentloaded");
    await expect(previewPage).toHaveURL(/\/preview\//, { timeout: 15_000 });
    await expect(previewPage.getByText("Preview Mode")).toBeVisible();
  });

  adminTest(
    "admin dashboard filters and navigation stay usable",
    async ({ page }) => {
      // Navigate directly with status=published so the URL is already set before we
      // open any Radix select — avoids stale-searchParams closure on rapid sequential changes.
      await page.goto("/admin?status=published");

      await expect(page.getByText("Editorial workspace")).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Manage tags", exact: true }),
      ).toBeVisible();
      await expect(page.getByLabel("Search posts")).toBeVisible();

      // Wait for the page to stabilise with the status filter applied.
      await page.waitForURL(
        (url) => url.searchParams.get("status") === "published",
        { timeout: 10_000 },
      );

      await selectThemeOption(page, "Sort posts", "Recently updated");
      // Verify the sort select reflects the new value. The URL update is a best-effort
      // router.push that may race server-component re-renders on dev; asserting on the
      // rendered UI state is the reliable signal here.
      await expect(page.getByLabel("Sort posts")).toContainText(
        "Recently updated",
      );

      const rows = page.getByTestId("admin-post-row");
      await expect(rows.first()).toBeVisible({ timeout: 15_000 });
      await expect(
        rows.first().getByRole("link", { name: "Moderate comments" }),
      ).toBeVisible();
    },
  );

  adminTest(
    "admin create-post page renders for authenticated admins",
    async ({ page }) => {
      await page.goto("/admin/posts/new");

      await expect(
        page.getByRole("heading", { name: "Create post" }),
      ).toBeVisible();
      await expect(
        page.getByRole("link", { name: "Back to dashboard" }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Create post" }),
      ).toBeVisible();
    },
  );

  adminTest(
    "admin wishlist page renders for authenticated admins",
    async ({ page }) => {
      await page.goto("/admin/wishlist");

      await expect(
        page.getByRole("heading", { name: "Travel wishlist" }),
      ).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Add destination" }),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Save destination" }),
      ).toBeVisible();
    },
  );

  adminTest(
    "admin can create, update, and delete a wishlist destination",
    async ({ page }) => {
      adminTest.skip(!canRunAdminMutationFlows, getAdminMutationHint());

      const destinationName = `E2E wishlist ${Date.now()}`;
      const updatedDestinationName = `${destinationName} updated`;
      const updatedLocationName = "Moab, Utah";
      const updatedExternalUrl = "https://example.com/moab-guide";

      await page.goto("/admin/wishlist");

      await expect(
        page.getByTestId("admin-wishlist-create-form"),
      ).toBeVisible();

      try {
        const createForm = page.getByTestId("admin-wishlist-create-form");
        await createForm
          .getByLabel("Name", { exact: true })
          .fill(destinationName);
        await createForm
          .getByLabel("Location label")
          .fill("Arches National Park");
        await createForm.getByLabel("Sort order").fill("42");
        await createForm.getByLabel("Visited already").check();
        await createForm.getByLabel("Show publicly").check();
        await createForm
          .getByRole("button", { name: "Save destination" })
          .click();

        const createdRow = page
          .getByTestId("admin-wishlist-row")
          .filter({ hasText: destinationName })
          .first();
        await expect(createdRow).toBeVisible({ timeout: 15_000 });
        await expect(createdRow).toContainText("Arches National Park");
        await expect(
          createdRow.getByTestId("admin-wishlist-public-badge"),
        ).toHaveText("Public");
        await expect(
          createdRow.getByTestId("admin-wishlist-visited-badge"),
        ).toHaveText("Visited");

        await createdRow.getByTestId("admin-wishlist-edit-link").click();
        await page.waitForURL(/\/admin\/wishlist\/[^/]+$/);
        await expect(
          page.getByRole("heading", { level: 1, name: destinationName }),
        ).toBeVisible({ timeout: 15_000 });

        const updateForm = page.getByTestId("admin-wishlist-update-form");
        await updateForm
          .getByLabel("Name", { exact: true })
          .fill(updatedDestinationName);
        await updateForm.getByLabel("Location label").fill(updatedLocationName);
        await updateForm.getByLabel("Optional link").fill(updatedExternalUrl);
        await updateForm.getByLabel("Visited already").uncheck();
        await updateForm.getByLabel("Show publicly").uncheck();
        await updateForm
          .getByRole("button", { name: "Update destination" })
          .click();

        await expect(
          page.getByRole("heading", { level: 1, name: updatedDestinationName }),
        ).toBeVisible({ timeout: 15_000 });
        await expect(
          page.getByRole("link", { name: "View public page" }),
        ).toHaveCount(0);

        await page.goto("/admin/wishlist");
        const updatedRow = page
          .getByTestId("admin-wishlist-row")
          .filter({ hasText: updatedDestinationName })
          .first();
        await expect(updatedRow).toBeVisible({ timeout: 15_000 });
        await expect(updatedRow).toContainText(updatedLocationName);
        await expect(
          updatedRow.getByRole("link", { name: "Open link" }),
        ).toHaveAttribute("href", updatedExternalUrl);
        await expect(
          updatedRow.getByTestId("admin-wishlist-public-badge"),
        ).toHaveCount(0);
        await expect(
          updatedRow.getByTestId("admin-wishlist-visited-badge"),
        ).toHaveCount(0);

        await updatedRow.getByTestId("admin-wishlist-edit-link").click();
        await page.waitForURL(/\/admin\/wishlist\/[^/]+$/);
        await page
          .getByTestId("admin-wishlist-delete-form")
          .getByRole("button", { name: "Delete destination" })
          .click();
        await page.waitForURL(/\/admin\/wishlist$/);
        await expect(
          page
            .getByTestId("admin-wishlist-row")
            .filter({ hasText: updatedDestinationName }),
        ).toHaveCount(0, { timeout: 15_000 });
      } finally {
        for (const name of [updatedDestinationName, destinationName]) {
          await page.goto("/admin/wishlist");
          const lingeringRow = page
            .getByTestId("admin-wishlist-row")
            .filter({ hasText: name })
            .first();

          if (await lingeringRow.count()) {
            await lingeringRow.getByTestId("admin-wishlist-edit-link").click();
            await page.waitForURL(/\/admin\/wishlist\/[^/]+$/);
            await page
              .getByTestId("admin-wishlist-delete-form")
              .getByRole("button", { name: "Delete destination" })
              .click();
            await page.waitForURL(/\/admin\/wishlist$/);
            await expect(
              page.getByTestId("admin-wishlist-row").filter({ hasText: name }),
            ).toHaveCount(0, { timeout: 15_000 });
          }
        }
      }
    },
  );

  adminTest("admin tags page renders editing controls", async ({ page }) => {
    await page.goto("/admin/tags");

    await expect(page).toHaveURL(/\/admin\/organize\?tab=tags$/);
    await expect(
      page.getByRole("heading", { name: "Manage Tags" }),
    ).toBeVisible();
    const adminNav = page.getByRole("navigation", { name: "Admin" });
    await expect(
      adminNav.getByRole("link", { name: "Organize", exact: true }),
    ).toHaveAttribute("aria-current", "page");
    await expect(
      page
        .getByRole("navigation", { name: "Organize sections" })
        .getByRole("link", { name: "Tags", exact: true }),
    ).toHaveAttribute("aria-current", "page");

    const textareas = page.locator('textarea[name="description"]');
    await expect(textareas.first()).toBeVisible({ timeout: 15_000 });
    await expect(
      page.getByRole("button", { name: "Save" }).first(),
    ).toBeVisible();
  });

  adminTest("admin can edit a tag description inline", async ({ page }) => {
    adminTest.skip(!canRunAdminMutationFlows, getAdminMutationHint());

    await page.goto("/admin/tags");

    const firstTagRow = page
      .locator("li")
      .filter({ has: page.locator('textarea[name="description"]') })
      .first();
    const descriptionField = firstTagRow.locator(
      'textarea[name="description"]',
    );
    const saveButton = firstTagRow.getByRole("button", { name: "Save" });
    const nextDescription = `E2E tag description ${Date.now()}`;

    await expect(descriptionField).toBeVisible({ timeout: 15_000 });
    await page.waitForLoadState("networkidle");
    await descriptionField.fill(nextDescription);
    await expect(descriptionField).toHaveValue(nextDescription);
    await saveButton.click();

    await page.waitForLoadState("networkidle");
    await page.reload();
    const reloadedField = page
      .locator("li")
      .filter({ has: page.locator('textarea[name="description"]') })
      .first()
      .locator('textarea[name="description"]');
    await expect(reloadedField).toHaveValue(nextDescription, {
      timeout: 15_000,
    });
  });

  adminTest(
    "admin moderation page shows summary cards and moderation states",
    async ({ page }) => {
      const resolvedPostId = await openAdminCommentsPage(page);

      await expect(
        page.getByRole("heading", { name: "Comments" }),
      ).toBeVisible();
      await expect(page.getByText("Thread review")).toBeVisible();
      await expect(page.getByRole("button", { name: "Newest" })).toBeVisible();
      await expect(
        page.getByText("Threads", { exact: true }).first(),
      ).toBeVisible();
      await expect(
        page.getByText("Flagged", { exact: true }).first(),
      ).toBeVisible();
      await expect(
        page.getByText("Hidden", { exact: true }).first(),
      ).toBeVisible();
      await expect(
        page.getByText("Deleted", { exact: true }).first(),
      ).toBeVisible();

      if (configuredAdminPostId) {
        expect(resolvedPostId).toBe(configuredAdminPostId);
      }

      await expect(
        page
          .getByText("No comments have been posted on this story.")
          .or(page.getByRole("button", { name: /^Delete$/ }).first()),
      ).toBeVisible({ timeout: 15_000 });
    },
  );

  adminTest(
    "admin moderation page shows inline delete confirmation when comments exist",
    async ({ page }) => {
      adminTest.skip(
        !configuredAdminPostId,
        "Set E2E_ADMIN_POST_ID to a post with comments for this smoke test.",
      );

      await page.goto(`/admin/posts/${configuredAdminPostId}/edit#comments`);

      await expect(
        page.getByRole("heading", { name: "Comments" }),
      ).toBeVisible();

      const deleteButton = page
        .getByRole("button", { name: /^Delete$/ })
        .first();
      await expect(deleteButton).toBeVisible({ timeout: 15_000 });
      await deleteButton.click();

      await expect(page.getByText("Permanently delete?")).toBeVisible();
      await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Delete" }).last(),
      ).toBeVisible();
    },
  );

  adminTest(
    "admin can moderate the seeded comment fixture",
    async ({ page }) => {
      adminTest.skip(
        !configuredAdminPostId,
        "Set E2E_ADMIN_POST_ID to a post with comments for this smoke test.",
      );
      adminTest.skip(!canRunAdminMutationFlows, getAdminMutationHint());

      await page.goto(`/admin/posts/${configuredAdminPostId}/edit#comments`);

      await expect(
        page.getByRole("heading", { name: "Comments" }),
      ).toBeVisible();

      const firstComment = page
        .locator("article")
        .filter({ has: page.getByRole("button", { name: /^Delete$/ }) })
        .first();
      await expect(firstComment).toBeVisible({ timeout: 15_000 });

      const hideButton = firstComment.getByRole("button", { name: "Hide" });
      if (await hideButton.isVisible()) {
        await hideButton.click();
        await expect(
          firstComment.getByText("Hidden", { exact: true }).first(),
        ).toBeVisible();
        await firstComment.getByRole("button", { name: "Unhide" }).click();
        await expect(
          firstComment.getByText("Visible", { exact: true }).first(),
        ).toBeVisible();
      }

      const deleteButton = firstComment
        .getByRole("button", { name: /^Delete$/ })
        .first();
      await deleteButton.click();
      await expect(firstComment.getByText("Permanently delete?")).toBeVisible();
      await firstComment.getByRole("button", { name: "Cancel" }).click();
      await expect(
        firstComment.getByText("Permanently delete?"),
      ).not.toBeVisible();
    },
  );
});
