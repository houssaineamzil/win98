import type { Page } from "@playwright/test";
import { expect, test } from "./desktop";

const icons = (page: Page) => page.getByRole("group", { name: "Desktop" });
const icon = (page: Page, name: string) =>
  icons(page).getByTitle(name, { exact: true });

const placeOf = async (page: Page, name: string) => {
  const box = await icon(page, name).boundingBox();
  return [box?.x, box?.y];
};
const names = (page: Page) =>
  icons(page).locator("[data-item]").allTextContents();

const choose = async (page: Page, ...path: string[]) => {
  await page.mouse.click(900, 600, { button: "right" });
  for (const name of path) {
    await page
      .getByRole("menuitem", { name, exact: true })
      .or(page.getByRole("menuitemcheckbox", { name, exact: true }))
      .click();
  }
};

test("with Auto Arrange, a dropped icon goes between the others", async ({
  desktop,
  page,
}) => {
  await desktop.drag({ x: 37, y: 20 }, { x: 0, y: 150 });
  await expect
    .poll(async () => (await names(page)).slice(0, 3))
    .toEqual(["My Documents", "Network Neighborhood", "My Computer"]);
  await page.reload();
  await expect.poll(async () => (await names(page))[2]).toBe("My Computer");
  // It moved, so nothing opened.
  await expect(page.getByRole("region")).toHaveCount(0);
  await choose(page, "Arrange Icons", "by Name");
  await expect.poll(async () => (await names(page))[0]).toBe("My Computer");
});

test("without Auto Arrange, icons stay where they are put", async ({
  desktop,
  page,
}) => {
  await choose(page, "Arrange Icons", "Auto Arrange");
  await desktop.drag({ x: 37, y: 20 }, { x: 500, y: 333 });
  await expect.poll(() => placeOf(page, "My Computer")).toEqual([500, 333]);
  // The others didn't move up.
  expect(await placeOf(page, "My Documents")).toEqual([0, 75]);
  await page.reload();
  await expect.poll(() => placeOf(page, "My Computer")).toEqual([500, 333]);

  // A new folder takes the free place, and keeps it with another name.
  await choose(page, "New", "Folder");
  await expect(page.getByRole("textbox", { name: "New name" })).toBeFocused();
  await page.keyboard.type("Mine");
  await page.keyboard.press("Enter");
  await expect.poll(() => placeOf(page, "Mine")).toEqual([0, 0]);

  // Two at once, dragged by one of them.
  await page.keyboard.down("Control");
  await icon(page, "My Computer").click();
  await page.keyboard.up("Control");
  await desktop.drag({ x: 537, y: 350 }, { x: 100, y: 50 });
  await expect.poll(() => placeOf(page, "My Computer")).toEqual([600, 383]);
  expect(await placeOf(page, "Mine")).toEqual([100, 50]);

  await choose(page, "Line Up Icons");
  await expect.poll(() => placeOf(page, "My Computer")).toEqual([600, 375]);

  await choose(page, "Arrange Icons", "Auto Arrange");
  await expect.poll(() => placeOf(page, "My Documents")).toEqual([0, 0]);
  expect((await names(page)).at(-1)).toBe("My Computer");
});

test("Escape and dropping on a window leave the icon alone", async ({
  desktop,
  page,
}) => {
  await choose(page, "Arrange Icons", "Auto Arrange");
  await page.mouse.move(37, 20);
  await page.mouse.down();
  await page.mouse.move(400, 300, { steps: 4 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect(await placeOf(page, "My Computer")).toEqual([0, 0]);
  await desktop.open("Notepad");
  const box = await desktop.box(/Notepad/);
  await desktop.drag(
    { x: 37, y: 20 },
    { x: box.x + 100 - 37, y: box.y + 100 - 20 },
  );
  expect(await placeOf(page, "My Computer")).toEqual([0, 0]);
});
