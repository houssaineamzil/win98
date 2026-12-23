import type { Page } from "@playwright/test";
import { expect, test } from "./desktop";

const entry = (page: Page, name: string) =>
  page.getByRole("menuitem", { name, exact: true });

test("files and folders have their right-click menus", async ({
  desktop,
  page,
}) => {
  await page.getByTitle("My Documents", { exact: true }).dblclick();
  const folder = desktop.window("My Documents");
  const files = folder.getByRole("group", { name: "My Documents" });
  await expect(files).toBeVisible();

  await files.click({ button: "right", position: { x: 200, y: 150 } });
  await entry(page, "New").click();
  await entry(page, "Text Document").click();
  await folder.getByRole("textbox", { name: "New name" }).fill("note.txt");
  await page.keyboard.press("Enter");

  const note = folder.getByTitle("note.txt", { exact: true });
  await note.click({ button: "right" });
  await entry(page, "Copy").click();
  await expect(page.getByRole("menu")).toHaveCount(0);
  await files.click({ button: "right", position: { x: 200, y: 150 } });
  await entry(page, "Paste").click();
  await expect(folder.getByTitle(/note/)).toHaveCount(2);

  await note.click({ button: "right" });
  await entry(page, "Open").click();
  await expect(desktop.window("note.txt - Notepad")).toBeVisible();
});

test("text has Undo, Cut, Copy and Paste", async ({ desktop, page }) => {
  await desktop.open("Notepad");
  await desktop.text.fill("hello");
  await desktop.text.click({ button: "right" });
  await expect(entry(page, "Cut")).toBeDisabled();
  await entry(page, "Select All").click();
  await desktop.text.click({ button: "right", position: { x: 10, y: 8 } });
  await entry(page, "Delete").click();
  await expect(desktop.text).toHaveValue("");
  await desktop.text.click({ button: "right" });
  await entry(page, "Undo").click();
  await expect(desktop.text).toHaveValue("hello");
});

test("title bars, the taskbar and the desktop have theirs", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  const box = await desktop.box(/Notepad/);
  await page.mouse.click(box.x + 200, box.y + 12, { button: "right" });
  await page.getByRole("menuitem", { name: "Maximize" }).click();
  await expect
    .poll(async () => (await desktop.box(/Notepad/)).width)
    .toBe(1280);

  const task = desktop.taskbar.getByRole("button", { name: /Notepad/ });
  await task.click({ button: "right" });
  const menu = page.getByRole("menu");
  const bounds = await menu.boundingBox();
  // Opens upwards, as there is no room below.
  expect((bounds?.y ?? 0) + (bounds?.height ?? 0)).toBeLessThanOrEqual(800);
  await entry(page, "Minimize").click();
  await expect(desktop.window(/Notepad/)).toBeHidden();

  await page.mouse.click(700, 300, { button: "right" });
  await expect(entry(page, "Active Desktop")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);

  await page
    .getByTitle("Minesweeper", { exact: true })
    .click({ button: "right" });
  await entry(page, "Open").click();
  await expect(desktop.window("Minesweeper")).toBeVisible();
});

test("the browser's own menu never opens, not even in Pinball", async ({
  desktop,
  page,
}) => {
  await desktop.open("Pinball");
  const table = page.frameLocator('iframe[title="Pinball table"]');
  const isStopped = await table
    .locator("body")
    .evaluate(
      (body) =>
        !body.dispatchEvent(
          new MouseEvent("contextmenu", { bubbles: true, cancelable: true }),
        ),
    );
  expect(isStopped).toBe(true);
});
