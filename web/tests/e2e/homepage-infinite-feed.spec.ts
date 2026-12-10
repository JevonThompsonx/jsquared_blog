import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { skipIfDummyDbEnv } from "./helpers/db-env-guard";

skipIfDummyDbEnv();

async function scrollToFeedEnd(page: Page) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    await page.evaluate(() => {
      window.scrollTo({ top: document.body.scrollHeight, behavior: "auto" });
    });
    await page.waitForTimeout(250);
  }
}

async function skipIfHomepageFeedCannotPaginate(page: Page) {
  test.skip(
    await page
      .getByText("You've reached the end of the adventures!", { exact: true })
      .isVisible(),
    "Quarantined until the managed public fixture guarantees a second homepage feed page (>20 published posts).",
  );
}

test.describe("homepage server feed", () => {
  test("scrolling the homepage requests the next server-rendered page", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: "Stories from the trail" }),
    ).toBeVisible();
    await expect(page.locator("article").first()).toBeVisible({
      timeout: 15_000,
    });

    await skipIfHomepageFeedCannotPaginate(page);

    const initialCount = await page.locator("article").count();
    await scrollToFeedEnd(page);

    // The sentinel navigates to the next ?limit= page instead of calling the
    // JSON API, so more cards arrive already rendered by the server.
    await expect(page).toHaveURL(/[?&]limit=\d+/);
    await expect
      .poll(() => page.locator("article").count())
      .toBeGreaterThan(initialCount);
  });
});
