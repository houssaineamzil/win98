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

test("Pac-Man eats dots, and pauses behind another window", async ({
  desktop,
  page,
}) => {
  await desktop.open("Pac-Man");
  const window = desktop.window("Pac-Man");
  const score = window.getByText(/^Score: /);
  await expect(message(page)).toContainText("Press an arrow key");
  await page.keyboard.press("ArrowLeft");
  await expect(message(page)).toContainText("Ready!");
  await expect(score).toHaveText("Score: 50");

  await desktop.start("Programs", "Accessories", "Notepad");
  await expect(desktop.window(/Notepad/)).toBeVisible();
  await expect(message(page)).toContainText("Paused");
  await desktop.text.fill("wasd");
  await expect(score).toHaveText("Score: 50");

  await desktop.taskbar.getByRole("button", { name: "Pac-Man" }).click();
  await expect(message(page)).toContainText("Paused");
  await page.keyboard.press("ArrowRight");
  await expect(message(page)).toHaveCount(0);
  await expect(score).not.toHaveText("Score: 50");
  await desktop.menu("Pac-Man", "Game", "New");
  await expect(score).toHaveText("Score: 0");
  await expect(window.getByText("Lives: 3")).toBeVisible();
});

test("Pac-Man loses its lives when nobody plays", async ({ desktop, page }) => {
  await page.clock.install();
  await desktop.open("Pac-Man");
  await page.keyboard.press("ArrowLeft");
  await expect
    .poll(
      async () => {
        await page.clock.runFor(4000);
        return (await message(page).allTextContents()).join();
      },
      { timeout: 20_000 },
    )
    .toContain("Game over");
  await expect(desktop.window("Pac-Man").getByText("Lives: 0")).toBeVisible();
});

test("both start from the MS-DOS Prompt", async ({ desktop, page }) => {
  for (const name of ["pacman", "snake"]) {
    await page.getByTitle("MS-DOS Prompt", { exact: true }).dblclick();
    const prompt = desktop.window("MS-DOS Prompt");
    await expect(prompt).toContainText("C:\\");
    await page.keyboard.type(`${name}\n`);
    await expect(
      desktop.window(name === "snake" ? "Snake" : "Pac-Man"),
    ).toBeVisible();
    await prompt.getByRole("button", { name: "Close" }).click();
  }
});

test("SkiFree goes down with the keys and the mouse, and keeps the best", async ({
  desktop,
  page,
}) => {
  await desktop.open("SkiFree");
  const window = desktop.window("SkiFree");
  const distance = async () => {
    const text = await window.getByText(/^Dist: /).textContent();
    return Number(/\d+/.exec(text ?? "")?.[0]);
  };
  await expect(message(page)).toContainText("click to start");
  await page.waitForTimeout(200);
  expect(await distance()).toBe(0);
  await page.keyboard.press("ArrowDown");
  await expect(message(page)).toHaveCount(0);
  await expect.poll(distance).toBeGreaterThan(5);

  await page.keyboard.press("p");
  await expect(message(page)).toContainText("Paused");
  const paused = await distance();
  await page.waitForTimeout(200);
  expect(await distance()).toBe(paused);

  await page.keyboard.press("F2");
  await expect(window.getByText("Dist: 0 m")).toBeVisible();
  const box = await window.getByRole("img", { name: "SkiFree" }).boundingBox();
  if (!box) throw new Error("The game isn't visible");
  await page.mouse.click(box.x + box.width / 2 + 40, box.y + 400);
  await expect.poll(distance).toBeGreaterThan(5);
  await page.keyboard.press("p");
  const best = await window.getByText(/^Best: /).textContent();
  await page.reload();
  await desktop.open("SkiFree");
  await expect(window.getByText(best ?? "?")).toBeVisible();
});
