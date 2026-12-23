import type { Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const choose = async (page: Page, ...names: string[]) => {
  // The empty part, left of the clock.
  await page.mouse.click(1120, 788, { button: "right" });
  for (const name of names) {
    await page
      .getByRole("menuitem", { name, exact: true })
      .or(page.getByRole("menuitemcheckbox", { name, exact: true }))
      .click();
  }
};
const toolbar = (desktop: Desktop, name: string) =>
  desktop.taskbar.getByRole("toolbar", { name });

test("arranges the windows, and undoes it", async ({ desktop, page }) => {
  await desktop.open("Notepad");
  await desktop.open("Paint");
  const before = await desktop.box(/Notepad/);
  await choose(page, "Tile Windows Vertically");
  await expect.poll(async () => (await desktop.box(/Notepad/)).width).toBe(640);
  expect((await desktop.box(/Paint/)).x).toBe(640);
  await choose(page, "Undo Tile");
  await expect.poll(() => desktop.box(/Notepad/)).toEqual(before);
  await choose(page, "Minimize All Windows");
  await expect(desktop.window(/Notepad/)).toBeHidden();
  await choose(page, "Undo Minimize All");
  await expect(desktop.window(/Notepad/)).toBeVisible();
});

test("toolbars come, work, and are still there after a refresh", async ({
  desktop,
  page,
}) => {
  await choose(page, "Toolbars", "Address");
  const address = toolbar(desktop, "Address").getByRole("textbox");
  await address.fill("C:\\My Documents");
  await address.press("Enter");
  await expect(desktop.window("My Documents")).toBeVisible();
  await address.fill("D:\\nothing");
  await address.press("Enter");
  await expect(desktop.dialog("Address")).toContainText("Drive not found.");
  await page.keyboard.press("Enter");

  await choose(page, "Toolbars", "Desktop");
  await toolbar(desktop, "Desktop").getByTitle("More of Desktop").click();
  await page.getByRole("menuitem", { name: "Minesweeper" }).click();
  await expect(desktop.window("Minesweeper")).toBeVisible();

  await choose(page, "Toolbars", "Links");
  await choose(page, "Toolbars", "Quick Launch");
  await choose(page, "Toolbars", "New Toolbar...");
  const picker = desktop.window("New Toolbar");
  await picker.getByRole("treeitem", { name: "My Documents" }).click();
  await picker.getByRole("button", { name: "OK" }).click();
  await expect(toolbar(desktop, "My Documents")).toBeVisible();

  await page.reload();
  await expect(desktop.taskbar.getByRole("toolbar")).toHaveCount(4);
  await expect(page.getByLabel("Show Desktop")).toHaveCount(0);
  await choose(page, "Toolbars", "My Documents");
  await expect(toolbar(desktop, "My Documents")).toHaveCount(0);
});

test("Properties change the taskbar", async ({ desktop, page }) => {
  await desktop.open("Notepad");
  await choose(page, "Properties");
  const properties = desktop.window("Taskbar Properties");
  await properties.getByLabel("Show Clock").uncheck();
  await properties.getByLabel("Auto hide").check();
  await properties.getByRole("button", { name: "Apply" }).click();
  await expect(desktop.taskbar.getByText(/[AP]M/)).toHaveCount(0);
  const top = async () => (await desktop.taskbar.boundingBox())?.y ?? 0;
  await page.mouse.move(600, 300);
  await expect.poll(top).toBe(798);
  await page.mouse.move(600, 799);
  await expect.poll(top).toBe(772);

  await properties.getByLabel("Auto hide").uncheck();
  await properties.getByLabel("Always on top").uncheck();
  await properties.getByRole("button", { name: "OK" }).click();
  await expect(properties).toHaveCount(0);
  // Now a maximized window covers it.
  await desktop
    .window(/Notepad/)
    .getByRole("button", { name: "Maximize" })
    .click();
  await expect
    .poll(async () => (await desktop.box(/Notepad/)).height)
    .toBe(800);
  await expect(
    page.evaluate(
      () => document.elementFromPoint(30, 790)?.closest("footer") === null,
    ),
  ).resolves.toBe(true);
});
