import path from "node:path";

import { expect } from "@playwright/test";

import {
  E2E_FIXTURE_POST_ID,
  E2E_FIXTURE_POST_SLUG,
  E2E_FIXTURE_POST_TITLE,
} from "@/lib/e2e/fixture-post";
import {
  adminStorageStatePath,
  adminTest,
  canRunAdminMutationFlows,
  getAdminMutationHint,
  getAdminStorageStateHint,
  hasAdminStorageState,
} from "./helpers/admin";
import { skipIfDummyDbEnv } from "./helpers/db-env-guard";

skipIfDummyDbEnv();

adminTest.describe("admin post editor", () => {
  if (adminStorageStatePath) {
    adminTest.use({ storageState: adminStorageStatePath });
  }
  adminTest.skip(!hasAdminStorageState, getAdminStorageStateHint());
  adminTest.skip(!canRunAdminMutationFlows, getAdminMutationHint());

  adminTest(
    "types, formats, inserts an image, saves, and shows the published post",
    async ({ page }) => {
      const unique = `E2E editor ${Date.now()}`;
      const boldText = `Bold trail note ${unique}`;
      const imageAlt = `E2E editor image ${unique}`;

      await page.goto(`/admin/posts/${E2E_FIXTURE_POST_ID}/edit`);
      await expect(
        page.getByRole("heading", { level: 1, name: "Edit post" }),
      ).toBeVisible({ timeout: 15_000 });

      const editor = page.locator(".ProseMirror");
      await expect(editor).toBeVisible({ timeout: 15_000 });
      await expect(page.getByTitle("Paragraph")).toBeVisible({
        timeout: 15_000,
      });
      await editor.click();
      await expect(editor).toBeFocused();
      await editor.press("Control+A");
      await editor.press("Delete");
      await expect(editor).not.toContainText("Day 1 on the trail");

      await page.getByTitle("Paragraph").click();
      await page.keyboard.type(`Plain lead ${unique} `);
      await page.getByTitle("Bold (Ctrl+B)").click();
      await page.keyboard.type(boldText);
      await page.getByTitle("Bold (Ctrl+B)").click();
      await page.keyboard.type(" closing line.");
      await expect(editor.locator("strong")).toHaveText(boldText);

      const [fileChooser] = await Promise.all([
        page.waitForEvent("filechooser"),
        page.getByTitle("Insert image").click(),
      ]);
      await fileChooser.setFiles(
        path.join(process.cwd(), "public", "images", "hiking.webp"),
      );

      const altField = page.getByLabel("Image alt text", { exact: true });
      await expect(altField).toBeVisible({ timeout: 15_000 });
      await altField.fill(imageAlt);
      await page
        .getByRole("button", { name: "Insert image", exact: true })
        .click();

      const insertedImage = editor.locator(`img[alt="${imageAlt}"]`);
      await expect(insertedImage).toBeVisible({ timeout: 15_000 });

      await page.getByRole("button", { name: "Save changes" }).click();
      await page.waitForURL(
        (url) =>
          url.pathname === "/admin" &&
          url.searchParams.get("saved") === "1" &&
          url.searchParams.get("postId") === E2E_FIXTURE_POST_ID,
        { timeout: 30_000 },
      );
      await expect(page.getByText("Post saved successfully.")).toBeVisible();

      const publicResponse = await page.goto(`/posts/${E2E_FIXTURE_POST_SLUG}`);
      expect(publicResponse?.status()).toBe(200);
      await expect(
        page.getByRole("heading", {
          level: 1,
          name: E2E_FIXTURE_POST_TITLE,
        }),
      ).toBeVisible();

      const prose = page.locator(".prose-content");
      await expect(prose).toContainText(`Plain lead ${unique}`);
      await expect(prose.locator("strong")).toHaveText(boldText);
      const publishedImage = prose.locator(`img[alt="${imageAlt}"]`);
      await expect(publishedImage).toBeVisible({ timeout: 15_000 });
      const imageSrc = await publishedImage.getAttribute("src");
      expect(imageSrc).toMatch(/^\/media\/editorial\/\d{4}\/\d{2}\//);
      const imageResponse = await page.request.get(imageSrc!);
      expect(imageResponse.status()).toBe(200);
    },
  );
});
