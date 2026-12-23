import { type Desktop, expect, test } from "./desktop";

const openDocuments = async (desktop: Desktop) => {
  await desktop.open("My Documents");
  const window = desktop.window("My Documents");
  const item = (name: string) => window.locator(`[data-item$="\\\\${name}"]`);
  const tool = (name: string) =>
    window.getByRole("button", { name, exact: true });
  await expect(item("Lyrics")).toBeVisible();
  return { window, item, tool };
};

test("browses folders with double click, Back, Up and the address bar", async ({
  desktop,
  page,
}) => {
  const { item } = await openDocuments(desktop);
  await item("Lyrics").dblclick();
  const lyrics = desktop.window("Lyrics");
  await expect(lyrics).toContainText("2 object(s)");
  await lyrics.getByRole("button", { name: "Back", exact: true }).click();
  await expect(desktop.window("My Documents")).toBeVisible();
  await page.keyboard.press("Alt+ArrowRight");
  await expect(lyrics).toBeVisible();
  await page.keyboard.press("Backspace");
  const address = desktop
    .window("My Documents")
    .getByRole("textbox", { name: "Address" });
  await address.fill("C:\\Nowhere");
  await address.press("Enter");
  await expect(desktop.dialog("Address")).toContainText("Cannot find");
  await page.keyboard.press("Enter");
  await address.fill("c:\\my pictures");
  await address.press("Enter");
  await expect(desktop.window("My Pictures")).toContainText("0 object(s)");
});

test("opens a text file in Notepad", async ({ desktop }) => {
  const { item } = await openDocuments(desktop);
  await item("Lyrics").dblclick();
  await desktop
    .window("Lyrics")
    .locator('[data-item$="sunscreen.txt"]')
    .dblclick();
  await expect(desktop.text).toHaveValue("Wear sunscreen...");
});

test("creates, renames and undoes", async ({ desktop, page }) => {
  const { window, item, tool } = await openDocuments(desktop);
  await window.getByRole("button", { name: "File", exact: true }).click();
  await window.getByRole("menuitem", { name: "New" }).hover();
  await window.getByRole("menuitem", { name: "Folder", exact: true }).click();
  const name = window.getByRole("textbox", { name: "New name" });
  await expect(name).toHaveValue("New Folder");
  await page.keyboard.type("Recipes");
  await page.keyboard.press("Enter");
  await expect(item("Recipes")).toBeVisible();
  await page.keyboard.press("F2");
  await page.keyboard.type("lyrics");
  await page.keyboard.press("Enter");
  await expect(desktop.dialog("Error Renaming File")).toContainText(
    "already exists",
  );
  await page.keyboard.press("Enter");
  await tool("Undo").click();
  await expect(item("New Folder")).toBeVisible();
});

test("deletes to the Recycle Bin and brings back with Undo", async ({
  desktop,
  page,
}) => {
  const { item } = await openDocuments(desktop);
  await item("Lyrics").click();
  await page.keyboard.press("Delete");
  await desktop
    .dialog("Confirm File Delete")
    .getByRole("button", { name: "Yes" })
    .click();
  await expect(item("Lyrics")).toHaveCount(0);
  await desktop.open("Recycle Bin");
  const bin = desktop.window("Recycle Bin").locator('[data-item$="Lyrics"]');
  await expect(bin).toBeVisible();
  await desktop.taskbar.getByRole("button", { name: "My Documents" }).click();
  await page.keyboard.press("Control+z");
  await expect(item("Lyrics")).toBeVisible();
  await expect(bin).toHaveCount(0);
});

test("copies and moves between windows", async ({ desktop, page }) => {
  const { item } = await openDocuments(desktop);
  await item("Lyrics").click();
  await page.keyboard.press("Control+c");
  await page.keyboard.press("Control+v");
  await expect(item("Copy of Lyrics")).toBeVisible();
  await item("Copy of Lyrics").click();
  await page.keyboard.press("Control+x");
  await desktop.open("My Pictures");
  const pictures = desktop.window("My Pictures");
  await expect(pictures).toContainText("0 object(s)");
  await page.keyboard.press("Control+v");
  await expect(pictures.locator("[data-item]")).toHaveCount(1);
  await expect(item("Copy of Lyrics")).toHaveCount(0);
});

test("Windows folders can't be deleted, and text keys stay in the address bar", async ({
  desktop,
  page,
}) => {
  const { item, tool, window } = await openDocuments(desktop);
  await item("Lyrics").click();
  await window.getByRole("textbox", { name: "Address" }).focus();
  await page.keyboard.press("Delete");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await tool("Up").click();
  const root = desktop.window("(C:)");
  await root.locator('[data-item$="My Documents"]').click();
  await expect(
    root.getByRole("button", { name: "Delete", exact: true }),
  ).toBeDisabled();
});

test("selects with a rectangle and the arrow keys", async ({
  desktop,
  page,
}) => {
  const icons = page.getByRole("group", { name: "Desktop" });
  // Tall enough for all icons in one column, however many programs there are.
  await page.setViewportSize({ width: 1280, height: 1400 });
  await desktop.drag({ x: 300, y: 60 }, { x: -280, y: 240 });
  await expect(icons.locator('[aria-pressed="true"]')).toHaveCount(4);
  await icons.getByTitle("My Documents").click();
  await page.keyboard.press("ArrowDown");
  await expect(icons.locator('[aria-pressed="true"]')).toHaveText(
    "Network Neighborhood",
  );
  await page.keyboard.press("Enter");
  await expect(desktop.window("Network Neighborhood")).toBeVisible();
});

test("every view shows the files", async ({ desktop }) => {
  const { window, item, tool } = await openDocuments(desktop);
  for (const _view of ["small", "list", "details"]) {
    await tool("Views").click();
    await expect(item("Lyrics")).toBeInViewport();
  }
  await expect(window).toContainText("File Folder");
});
