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

const hold = async (
  page: Page,
  item: Locator,
  to: { x: number; y: number },
) => {
  const from = await middleOf(item);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
};

/** Moves a window so that it can be seen beside the others. */
const moveTo = async (desktop: Desktop, name: RegExp, x: number, y: number) => {
  const box = await desktop.box(name);
  await desktop.drag(
    { x: box.x + 60, y: box.y + 12 },
    { x: x - box.x, y: y - box.y },
  );
};

const openLyrics = async (desktop: Desktop) => {
  await desktop.open("My Documents");
  await desktop
    .window("My Documents")
    .getByTitle("Lyrics", { exact: true })
    .dblclick();
  const lyrics = desktop.window("Lyrics");
  await expect(lyrics.getByTitle("sunscreen.txt")).toBeVisible();
  return lyrics;
};

test("a program's icon opens files, but not folders", async ({
  desktop,
  page,
}) => {
  const lyrics = await openLyrics(desktop);
  const notepad = icon(page, "Notepad");
  await hold(page, lyrics.getByTitle("sunscreen.txt"), await middleOf(notepad));
  await expect(notepad).toHaveAttribute("data-drop-over", "");
  await page.mouse.up();
  await expect(desktop.window("sunscreen.txt - Notepad")).toBeVisible();
  await expect(desktop.text).toHaveValue("Wear sunscreen...");
  // It was opened, not moved.
  await expect(lyrics.getByTitle("sunscreen.txt")).toBeVisible();

  await page.reload();
  await desktop.open("My Documents");
  const folder = desktop
    .window("My Documents")
    .getByTitle("Lyrics", { exact: true });
  await hold(page, folder, await middleOf(notepad));
  await expect(page.locator("body")).toHaveAttribute("data-drag", "none");
  await page.mouse.up();
  await expect(desktop.window("Notepad")).toHaveCount(0);
});

test("an open Notepad asks before it takes another file", async ({
  desktop,
  page,
}) => {
  const lyrics = await openLyrics(desktop);
  await desktop.open("Notepad");
  await desktop.text.fill("mine");
  await moveTo(desktop, /Notepad/, 900, 200);
  await desktop.taskbar.getByRole("button", { name: /Lyrics/ }).click();
  const drop = async () => {
    await hold(page, lyrics.getByTitle("sunscreen.txt"), { x: 1200, y: 400 });
    await page.mouse.up();
  };
  await drop();
  const question = desktop.dialog("Notepad");
  await question.getByRole("button", { name: "Cancel" }).click();
  await expect(desktop.text).toHaveValue("mine");
  await desktop.taskbar.getByRole("button", { name: /Lyrics/ }).click();
  await drop();
  await question.getByRole("button", { name: "No", exact: true }).click();
  await expect(desktop.text).toHaveValue("Wear sunscreen...");
  await expect(desktop.window(/Notepad/)).toHaveCount(1);
});

test("an open Paint takes a picture", async ({ desktop, page }) => {
  await desktop.open("My Pictures");
  await desktop.open("Paint");
  const canvas = page
    .frameLocator('iframe[title="Paint"]')
    .locator(".main-canvas");
  await expect(canvas).toBeVisible();
  await page.keyboard.press("Control+s");
  await page.getByLabel("File name:").fill("empty");
  await page.keyboard.press("Enter");
  await expect(desktop.window("empty.bmp - Paint")).toBeVisible();
  await desktop.menu("Paint", "File", "New");
  await expect(desktop.window("untitled - Paint")).toBeVisible();
  await moveTo(desktop, /Paint/, 700, 60);
  await desktop.taskbar.getByRole("button", { name: /My Pictures/ }).click();
  const picture = desktop.window("My Pictures").getByTitle("empty.bmp");
  await hold(page, picture, { x: 1220, y: 300 });
  await page.mouse.up();
  await expect(desktop.window("empty.bmp - Paint")).toBeVisible();
});

test("Internet Explorer shows a page and hands on a text", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  await desktop.text.fill("<title>Mine</title><h1>Hello page</h1>");
  await page.keyboard.press("Control+s");
  await page.getByLabel("File name:").fill("mine.html");
  await page.keyboard.press("Enter");
  await desktop
    .window(/mine\.html/)
    .getByTitle("Close")
    .click();
  await desktop.open("My Documents");
  const documents = desktop.window("My Documents");
  const html = documents.getByTitle("mine.html", { exact: true });

  // On its icon, then on its window.
  await hold(page, html, await middleOf(icon(page, "Internet Explorer")));
  await page.mouse.up();
  const website = page.frameLocator('iframe[title="Internet Explorer"]');
  await expect(website.getByText("Hello page")).toBeVisible();
  const explorer = page
    .getByRole("region")
    .filter({ has: page.locator('iframe[title="Internet Explorer"]') });
  const box = await explorer.boundingBox();
  if (!box) throw new Error("Not visible");
  await desktop.drag(
    { x: box.x + 60, y: box.y + 12 },
    { x: 900 - box.x, y: 100 - box.y },
  );
  await desktop.taskbar
    .getByRole("button", { name: "My Documents", exact: true })
    .click();
  await documents.getByTitle("Lyrics", { exact: true }).dblclick();
  const lyrics = desktop.window("Lyrics");
  await hold(page, lyrics.getByTitle("sunscreen.txt"), { x: 1200, y: 450 });
  await page.mouse.up();
  await expect(desktop.window("sunscreen.txt - Notepad")).toBeVisible();
  await expect(website.getByText("Hello page")).toBeVisible();
});
