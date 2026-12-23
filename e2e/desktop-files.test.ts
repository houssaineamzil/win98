import type { Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const icons = (page: Page) => page.getByRole("group", { name: "Desktop" });
const icon = (page: Page, name: string) =>
  icons(page).getByTitle(name, { exact: true });

const choose = async (page: Page, ...path: string[]) => {
  await page.mouse.click(900, 500, { button: "right" });
  for (const name of path) {
    await page.getByRole("menuitem", { name, exact: true }).click();
  }
};

const create = async (page: Page, kind: string, name: string) => {
  await choose(page, "New", kind);
  await expect(page.getByRole("textbox", { name: "New name" })).toBeFocused();
  await page.keyboard.type(name);
  await page.keyboard.press("Enter");
  await expect(icon(page, name)).toBeVisible();
};

const confirm = (desktop: Desktop, title = "Confirm File Delete") =>
  desktop.dialog(title).getByRole("button", { name: "Yes" }).click();

test("creates, opens, renames and deletes on the desktop", async ({
  desktop,
  page,
}) => {
  await create(page, "Text Document", "todo.txt");
  await page.keyboard.press("Enter");
  await expect(desktop.window("todo.txt - Notepad")).toBeVisible();
  await desktop.text.fill("milk");
  await page.keyboard.press("Control+s");
  await desktop
    .window(/Notepad/)
    .getByTitle("Close")
    .click();

  await page.reload();
  await icon(page, "todo.txt").click();
  await page.keyboard.press("F2");
  await page.keyboard.type("shopping.txt");
  await page.keyboard.press("Enter");
  await expect(icon(page, "todo.txt")).toHaveCount(0);
  await icon(page, "shopping.txt").dblclick();
  await expect(desktop.text).toHaveValue("milk");
  await desktop
    .window(/Notepad/)
    .getByTitle("Close")
    .click();

  await icon(page, "shopping.txt").click();
  await page.keyboard.press("Delete");
  await confirm(desktop);
  await expect(icon(page, "shopping.txt")).toHaveCount(0);
  // The desktop has the keyboard again.
  await page.keyboard.press("Control+z");
  await expect(icon(page, "shopping.txt")).toBeVisible();
});

test("copies and moves between the desktop and folders", async ({
  desktop,
  page,
}) => {
  await create(page, "Folder", "Stuff");
  await desktop.open("My Documents");
  const documents = desktop.window("My Documents");
  await documents.getByTitle("Lyrics", { exact: true }).click();
  await page.keyboard.press("Control+c");
  await page.mouse.click(1200, 730);
  await page.keyboard.press("Control+v");
  await expect(icon(page, "Lyrics")).toBeVisible();
  // The keys went to the desktop only.
  await expect(documents.getByTitle(/Copy of/)).toHaveCount(0);

  await page.keyboard.press("Control+v");
  await expect(icon(page, "Lyrics")).toHaveCount(1);
  await expect(desktop.dialog("Paste")).toContainText("already exists");
  await page.keyboard.press("Enter");

  await icon(page, "Lyrics").click();
  await page.keyboard.press("Control+x");
  await desktop.window("My Documents").getByTitle("Close").click();
  await icon(page, "Stuff").dblclick();
  const stuff = desktop.window("Stuff");
  await expect(stuff).toContainText("0 object(s)");
  await page.keyboard.press("Control+v");
  await expect(stuff.getByTitle("Lyrics", { exact: true })).toBeVisible();
  await expect(icon(page, "Lyrics")).toHaveCount(0);
});

test("programs stay, also when everything is selected", async ({
  desktop,
  page,
}) => {
  await create(page, "Folder", "Mine");
  await page.keyboard.press("Control+a");
  await expect(icon(page, "Notepad")).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Delete");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await icon(page, "Notepad").click({ button: "right" });
  await expect(
    page.getByRole("menuitem", { name: "Delete", exact: true }),
  ).toBeDisabled();
  await page.keyboard.press("Escape");
  await icon(page, "Mine").click();
  await icon(page, "Mine").click({ button: "right" });
  await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
  await confirm(desktop);
  await expect(icon(page, "Mine")).toHaveCount(0);
});

test("arranges the icons, and remembers how", async ({ desktop, page }) => {
  await create(page, "Folder", "Zebra");
  const names = () => icons(page).locator("[data-item]").allTextContents();
  expect((await names()).at(-1)).toBe("Zebra");
  await expect(desktop.window(/./)).toHaveCount(0);
  await choose(page, "Arrange Icons", "by Name");
  const arranged = await names();
  expect(arranged[0]).toBe("My Computer");
  // Folders come first, after Windows' own icons.
  expect(arranged.slice(6, 9)).toEqual(["Zebra", "3D Flower Box", "3D Pipes"]);
  await page.reload();
  await expect.poll(names).toEqual(arranged);
});

test("saves to the desktop, which is a folder on C:", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  await desktop.text.fill("hello");
  await page.keyboard.press("Control+s");
  const dialog = desktop.dialog("Save As");
  await dialog.getByRole("button", { name: "View Desktop" }).click();
  await expect(dialog).toContainText("C:\\Windows\\Desktop");
  await dialog.getByRole("textbox", { name: "File name:" }).fill("hi.txt");
  await page.keyboard.press("Enter");
  await expect(icon(page, "hi.txt")).toBeVisible();

  await desktop.open("My Computer", "(C:)");
  const address = desktop
    .window("(C:)")
    .getByRole("textbox", { name: "Address" });
  await address.fill("Desktop");
  await address.press("Enter");
  await expect(
    desktop.window("Desktop").getByTitle("hi.txt", { exact: true }),
  ).toBeVisible();
});
