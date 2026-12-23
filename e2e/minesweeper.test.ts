import type { Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const COLUMNS = 9;
const board = (page: Page) =>
  page.getByRole("application", { name: "Minefield" });
const tile = (page: Page, index: number) =>
  board(page).locator("[data-look]").nth(index);
const face = (page: Page) => page.getByRole("button", { name: "New game" });
const minesLeft = (page: Page, count: number) =>
  page.getByRole("img", { name: `Mines left: ${count}`, exact: true });

/** With these dice, the mines fill the first cells that weren't clicked. */
const openBeginner = async (desktop: Desktop) => {
  await desktop.page.evaluate(() => {
    Math.random = () => 0;
  });
  await desktop.open("Minesweeper");
  await desktop.menu("Minesweeper", "Game", "Beginner");
  await expect(board(desktop.page).locator("[data-look]")).toHaveCount(81);
};

const LAST = 80;

test("looks and measures like the original", async ({ desktop, page }) => {
  await desktop.open("Minesweeper");
  await expect(minesLeft(page, 40)).toBeVisible();
  const frame = desktop.window("Minesweeper");
  await expect(frame.getByTitle("Maximize")).toBeDisabled();
  const size = async () => {
    const { width, height } = await desktop.box("Minesweeper");
    const game = await board(page).boundingBox();
    return [width, height - (game?.height ?? 0), game?.width, game?.height];
  };
  const [width, chrome] = await size();
  expect(width).toBe(288);
  await desktop.menu("Minesweeper", "Game", "Expert");
  await expect.poll(size).toEqual([512, chrome, 484, 260]);
  await desktop.menu("Minesweeper", "Game", "Beginner");
  await expect.poll(size).toEqual([176, chrome, 148, 148]);
});

test("a bigger board stays on the screen", async ({ desktop, page }) => {
  await desktop.open("Minesweeper");
  const box = await desktop.box("Minesweeper");
  await desktop.drag({ x: box.x + 60, y: box.y + 12 }, { x: 600, y: 300 });
  await desktop.menu("Minesweeper", "Game", "Expert");
  await expect(board(page).locator("[data-look]")).toHaveCount(480);
  await expect
    .poll(async () => {
      const { x, width } = await desktop.box("Minesweeper");
      return x + width;
    })
    .toBeLessThanOrEqual(1280);
});

test("keeps its size after being minimized", async ({ desktop, page }) => {
  await desktop.open("Minesweeper");
  const before = await desktop.box("Minesweeper");
  const task = desktop.taskbar.getByRole("button", { name: "Minesweeper" });
  for (let round = 0; round < 2; round += 1) {
    await task.click();
    await expect(board(page)).toBeHidden();
    await task.click();
    await expect(board(page)).toBeVisible();
    expect(await desktop.box("Minesweeper")).toEqual(before);
  }
});

test("winning saves the best time", async ({ desktop, page }) => {
  await openBeginner(desktop);
  await tile(page, LAST).click();
  await expect(face(page)).toHaveAttribute("data-face", "cool");
  await expect(minesLeft(page, 0)).toBeVisible();
  await expect(tile(page, 0)).toHaveAttribute("data-look", "flag");

  await expect(desktop.dialog("Congratulations")).toContainText("beginner");
  await page.keyboard.type("Ada");
  await page.keyboard.press("Enter");
  const best = desktop.dialog("Fastest Mine Sweepers");
  await expect(best.getByRole("row", { name: /Beginner/ })).toContainText(
    /1 seconds.*Ada/,
  );
  await page.keyboard.press("Enter");
  await expect(best).toHaveCount(0);

  await page.reload();
  await desktop.open("Minesweeper");
  await expect(board(page).locator("[data-look]")).toHaveCount(81);
  await desktop.menu("Minesweeper", "Game", "Best Times...");
  await expect(best).toContainText("Ada");
  await best.getByRole("button", { name: "Reset Scores" }).click();
  await expect(best).not.toContainText("Ada");
});

test("losing shows every mine and wrong flag", async ({ desktop, page }) => {
  await openBeginner(desktop);
  await tile(page, 0).click();
  await expect(tile(page, 0)).toHaveAttribute("data-look", "3");
  await tile(page, 2).click({ button: "right" });
  await tile(page, LAST).click({ button: "right" });
  await expect(minesLeft(page, 8)).toBeVisible();
  await tile(page, 1).click();

  await expect(face(page)).toHaveAttribute("data-face", "dead");
  await expect(tile(page, 1)).toHaveAttribute("data-look", "exploded-mine");
  await expect(tile(page, 2)).toHaveAttribute("data-look", "flag");
  await expect(tile(page, 3)).toHaveAttribute("data-look", "mine");
  await expect(tile(page, LAST)).toHaveAttribute("data-look", "wrong-flag");

  await page.keyboard.press("F2");
  await expect(face(page)).toHaveAttribute("data-face", "smile");
  await expect(tile(page, 1)).toHaveAttribute("data-look", "covered");
});

test("both buttons open the cells around a number", async ({
  desktop,
  page,
}) => {
  await openBeginner(desktop);
  const number = COLUMNS + 2;
  await tile(page, number).click();
  await expect(tile(page, number)).toHaveAttribute("data-look", "3");
  for (const mine of [1, 2, 3]) {
    await tile(page, mine).click({ button: "right" });
  }
  await tile(page, number).hover();
  await page.mouse.down();
  await page.mouse.down({ button: "right" });
  // They look pressed until the buttons are let go.
  await expect(tile(page, number + 1)).toHaveAttribute("data-look", "empty");
  await expect(tile(page, 2)).toHaveAttribute("data-look", "flag");
  await expect(face(page)).toHaveAttribute("data-face", "surprised");
  await page.mouse.up({ button: "right" });
  await page.mouse.up();
  await expect(tile(page, number + 1)).toHaveAttribute("data-look", /^[1-8]$/);
  await expect(face(page)).toHaveAttribute("data-face", "cool");
});

test("letting go outside the board opens nothing", async ({
  desktop,
  page,
}) => {
  await openBeginner(desktop);
  await tile(page, 0).hover();
  await page.mouse.down();
  await tile(page, 1).hover();
  await expect(tile(page, 0)).toHaveAttribute("data-look", "covered");
  await expect(tile(page, 1)).toHaveAttribute("data-look", "empty");
  await page.mouse.move(5, 700);
  await expect(tile(page, 1)).toHaveAttribute("data-look", "covered");
  await page.mouse.up();
  await expect(face(page)).toHaveAttribute("data-face", "smile");
  await expect(board(page).locator('[data-look="covered"]')).toHaveCount(81);
});

test("a click on the edge of a cell opens that cell", async ({
  desktop,
  page,
}) => {
  await openBeginner(desktop);
  await tile(page, 1).click({ position: { x: 15, y: 15 } });
  await expect(tile(page, 1)).not.toHaveAttribute("data-look", "covered");
  await expect(tile(page, 2)).toHaveAttribute("data-look", "covered");
});

test("the clock runs, and waits while minimized", async ({ desktop, page }) => {
  await page.clock.install();
  await openBeginner(desktop);
  const clock = (seconds: number) =>
    page.getByRole("img", { name: `Seconds: ${seconds}`, exact: true });
  await expect(clock(0)).toBeVisible();
  await tile(page, 0).click();
  await expect(clock(1)).toBeVisible();
  await page.clock.runFor(3000);
  await expect(clock(4)).toBeVisible();
  const task = desktop.taskbar.getByRole("button", { name: "Minesweeper" });
  await task.click();
  await page.clock.runFor(5000);
  await task.click();
  await page.clock.runFor(1000);
  await expect(clock(5)).toBeVisible();
});

test("a custom board is made to fit and remembered", async ({
  desktop,
  page,
}) => {
  await desktop.open("Minesweeper");
  await desktop.menu("Minesweeper", "Game", "Custom...");
  const dialog = desktop.dialog("Custom Field");
  await expect(dialog.getByLabel("Height:")).toBeFocused();
  await dialog.getByLabel("Height:").fill("12");
  await dialog.getByLabel("Width:").fill("99");
  await dialog.getByLabel("Mines:").fill("abc");
  await page.keyboard.press("Enter");
  await expect(board(page).locator("[data-look]")).toHaveCount(30 * 12);
  await expect(minesLeft(page, 10)).toBeVisible();

  await page.reload();
  await desktop.open("Minesweeper");
  await expect(board(page).locator("[data-look]")).toHaveCount(30 * 12);
});

test("question marks can be turned off", async ({ desktop, page }) => {
  await openBeginner(desktop);
  const mark = () => tile(page, 0).click({ button: "right" });
  await mark();
  await mark();
  await expect(tile(page, 0)).toHaveAttribute("data-look", "question");
  await mark();
  await page.getByRole("button", { name: "Game", exact: true }).click();
  await page.getByRole("menuitemcheckbox", { name: "Marks" }).click();
  await mark();
  await expect(tile(page, 0)).toHaveAttribute("data-look", "flag");
  await mark();
  await expect(tile(page, 0)).toHaveAttribute("data-look", "covered");
});
