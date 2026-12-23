import type { Page } from "@playwright/test";
import { expect, test } from "./desktop";

const message = (page: Page) => page.getByRole("status");

test("Snake eats, dies, keeps the best score and starts again", async ({
  desktop,
  page,
}) => {
  // Every apple comes in the free cell at the top left.
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await desktop.open("Snake");
  const window = desktop.window("Snake");
  await expect(window.getByTitle("Maximize")).toBeDisabled();
  await desktop.menu("Snake", "Game", "Fast");
  await expect(message(page)).toContainText("Press an arrow key");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowLeft");
  await expect(message(page)).toHaveCount(0);
  // Along the row above, into the left wall.
  await expect(message(page)).toContainText("Game over");
  await expect(window.getByText("Score: 0")).toBeVisible();

  await page.keyboard.press("F2");
  await page.keyboard.press("ArrowUp");
  // Seven steps up to the top row, then left to the apple.
  await page.waitForTimeout(75 * 6 + 40);
  await page.keyboard.press("a");
  await expect(message(page)).toContainText("Game over");
  const score = await window.getByText(/^Score: /).textContent();
  await page.reload();
  await desktop.open("Snake");
  await expect(window.getByText("Speed: Fast")).toBeVisible();
  await expect(
    window.getByText(score?.replace("Score", "Best") ?? "?"),
  ).toBeVisible();
});

test("Snake without walls comes back on the other side", async ({
  desktop,
  page,
}) => {
  await desktop.open("Snake");
  const window = desktop.window("Snake");
  await window.getByRole("button", { name: "Game", exact: true }).click();
  await window.getByRole("menuitemcheckbox", { name: "Walls" }).click();
  await desktop.menu("Snake", "Game", "Fast");
  await page.keyboard.press("ArrowRight");
  // More than one time around.
  await page.waitForTimeout(2200);
  await expect(message(page)).toHaveCount(0);
  await page.keyboard.press("p");
  await expect(message(page)).toContainText("Paused");
  await page.keyboard.press("p");
  await expect(message(page)).toHaveCount(0);
});
