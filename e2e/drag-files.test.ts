import type { Locator, Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const icon = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "Desktop" })
    .getByTitle(name, { exact: true });

const middleOf = async (target: Locator) => {
  const box = await target.boundingBox();
  if (!box) throw new Error("Not visible");
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

const pickUp = async (page: Page, item: Locator) => {
  const from = await middleOf(item);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
};

const dragTo = async (
  page: Page,
  item: Locator,
  target: Locator | { x: number; y: number },
) => {
  const to = "x" in target ? target : await middleOf(target);
  await pickUp(page, item);
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
};

const openDocuments = async (desktop: Desktop) => {
  await desktop.open("My Documents");
  const files = desktop
    .window("My Documents")
    .getByRole("group", { name: "My Documents" });
  const file = (name: string) => files.getByTitle(name, { exact: true });
  await expect(file("Lyrics")).toBeVisible();
  return { files, file };
};

test("moves from a window to the desktop and back, with Undo", async ({
  desktop,
  page,
}) => {
  const { files, file } = await openDocuments(desktop);
  await dragTo(page, file("Lyrics"), { x: 1220, y: 700 });
  await expect(icon(page, "Lyrics")).toBeVisible();
  await expect(file("Lyrics")).toHaveCount(0);
  await dragTo(page, icon(page, "Lyrics"), files);
  await expect(file("Lyrics")).toBeVisible();
  await expect(icon(page, "Lyrics")).toHaveCount(0);
  // The desktop started this one, and any place can undo it.
  await page.keyboard.press("Control+z");
  await expect(icon(page, "Lyrics")).toBeVisible();
});

test("moves into a folder's icon, and copies with Ctrl", async ({
  desktop,
  page,
}) => {
  const { file } = await openDocuments(desktop);
  await pickUp(page, file("Lyrics"));
  const target = await middleOf(icon(page, "My Pictures"));
  await page.mouse.move(target.x, target.y, { steps: 5 });
  await expect(icon(page, "My Pictures")).toHaveAttribute("data-drop-over", "");
  await page.keyboard.down("Control");
  await expect(page.locator("body")).toHaveAttribute("data-drag", "copy");
  await page.mouse.up();
  await page.keyboard.up("Control");
  await expect(page.locator("[data-drop-over]")).toHaveCount(0);
  await expect(file("Lyrics")).toBeVisible();

  await dragTo(page, file("Lyrics"), file("ASCII Art"));
  await expect(file("Lyrics")).toHaveCount(0);
  await icon(page, "My Pictures").dblclick();
  await expect(
    desktop.window("My Pictures").getByTitle("Lyrics", { exact: true }),
  ).toBeVisible();
});

test("deletes onto the Recycle Bin, and restores by dragging out", async ({
  desktop,
  page,
}) => {
  const { file } = await openDocuments(desktop);
  await file("ASCII Art").click();
  await page.keyboard.down("Control");
  await file("Lyrics").click();
  await page.keyboard.up("Control");
  await dragTo(page, file("Lyrics"), icon(page, "Recycle Bin"));
  await expect(file("Lyrics")).toHaveCount(0);
  await expect(file("ASCII Art")).toHaveCount(0);
  await desktop.window("My Documents").getByTitle("Close").click();
  await desktop.open("Recycle Bin");
  const bin = desktop.window("Recycle Bin");
  await expect(bin).toContainText("2 object(s)");
  await dragTo(page, bin.getByTitle("Lyrics", { exact: true }), {
    x: 1220,
    y: 700,
  });
  await expect(icon(page, "Lyrics")).toBeVisible();
  await expect(bin).toContainText("1 object(s)");
});

test("programs don't go into folders, and nothing is replaced", async ({
  desktop,
  page,
}) => {
  const { files, file } = await openDocuments(desktop);
  await pickUp(page, icon(page, "Notepad"));
  const over = await middleOf(files);
  await page.mouse.move(over.x, over.y, { steps: 5 });
  await expect(page.locator("body")).toHaveAttribute("data-drag", "none");
  await page.mouse.up();
  await expect(page.locator("body")).not.toHaveAttribute("data-drag");
  await expect(icon(page, "Notepad")).toBeVisible();
  await expect(file("Notepad")).toHaveCount(0);

  await page.keyboard.down("Control");
  await dragTo(page, file("Lyrics"), { x: 1220, y: 700 });
  await page.keyboard.up("Control");
  await expect(icon(page, "Lyrics")).toBeVisible();
  await dragTo(page, icon(page, "Lyrics"), files);
  await expect(desktop.dialog("Error Moving File")).toContainText(
    "already exists",
  );
  await page.keyboard.press("Enter");
  await expect(icon(page, "Lyrics")).toBeVisible();
});

test("without Auto Arrange, a file lands where it is dropped", async ({
  desktop,
  page,
}) => {
  await page.mouse.click(900, 600, { button: "right" });
  await page.getByRole("menuitem", { name: "Arrange Icons" }).click();
  await page.getByRole("menuitemcheckbox", { name: "Auto Arrange" }).click();
  const { file } = await openDocuments(desktop);
  await dragTo(page, file("Lyrics"), { x: 1200, y: 650 });
  const place = await middleOf(icon(page, "Lyrics"));
  expect(Math.abs(place.x - 1200)).toBeLessThan(3);
  expect(Math.abs(place.y - 650)).toBeLessThan(3);
});
