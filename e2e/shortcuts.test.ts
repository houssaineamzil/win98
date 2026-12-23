import type { Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const icon = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "Desktop" })
    .getByTitle(name, { exact: true });

const choose = async (page: Page, ...path: string[]) => {
  for (const name of path) {
    await page.getByRole("menuitem", { name, exact: true }).click();
  }
};

const openLyrics = async (desktop: Desktop) => {
  await desktop.open("My Documents");
  const documents = desktop.window("My Documents");
  await documents.getByTitle("Lyrics", { exact: true }).dblclick();
  const lyrics = desktop.window("Lyrics");
  await expect(lyrics.getByTitle("sunscreen.txt")).toBeVisible();
  return lyrics;
};

test("Send To puts a shortcut on the desktop that opens the file", async ({
  desktop,
  page,
}) => {
  const lyrics = await openLyrics(desktop);
  await lyrics.getByTitle("sunscreen.txt").click({ button: "right" });
  await choose(page, "Send To", "Desktop as Shortcut");
  const shortcut = icon(page, "Shortcut to sunscreen.txt");
  await expect(shortcut).toBeVisible();
  await page.reload();
  await shortcut.dblclick();
  await expect(desktop.text).toHaveValue("Wear sunscreen...");
});

test("tells when the file is gone, and renaming keeps the ending", async ({
  desktop,
  page,
}) => {
  const lyrics = await openLyrics(desktop);
  await lyrics.getByTitle("sunscreen.txt").click();
  await desktop.menu("Lyrics", "File", "Create Shortcut");
  const shortcut = lyrics.getByTitle("Shortcut to sunscreen.txt");
  await expect(shortcut).toHaveAttribute("aria-pressed", "true");
  await desktop.menu("Lyrics", "File", "Rename");
  const field = lyrics.getByRole("textbox", { name: "New name" });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("Shortcut to sunscreen.txt");
  await field.fill("Sun");
  await page.keyboard.press("Enter");
  const renamed = lyrics.getByTitle("Sun", { exact: true });
  await expect(renamed).toBeVisible();

  await lyrics.getByTitle("sunscreen.txt").click();
  await page.keyboard.press("Delete");
  await page.getByRole("button", { name: "Yes" }).click();
  await expect(lyrics.getByTitle("sunscreen.txt")).toHaveCount(0);
  await renamed.dblclick();
  await expect(desktop.dialog("Problem with Shortcut")).toContainText(
    "'sunscreen.txt'",
  );
});

test("a shortcut to a folder opens it, and takes files", async ({
  desktop,
  page,
}) => {
  await desktop.open("My Documents");
  const documents = desktop.window("My Documents");
  await documents.getByTitle("Lyrics", { exact: true }).click();
  await page.keyboard.press("Control+c");
  await page.mouse.click(1200, 650, { button: "right" });
  await choose(page, "Paste Shortcut");
  const shortcut = icon(page, "Shortcut to Lyrics");
  await documents.getByTitle("ASCII Art", { exact: true }).dragTo(shortcut);
  await expect(documents.getByTitle("ASCII Art", { exact: true })).toHaveCount(
    0,
  );
  await shortcut.dblclick();
  await expect(
    desktop.window("Lyrics").getByTitle("ASCII Art", { exact: true }),
  ).toBeVisible();
});

test("the wizard makes a shortcut to a program", async ({ desktop, page }) => {
  await page.mouse.click(900, 600, { button: "right" });
  await choose(page, "New", "Shortcut");
  const wizard = desktop.window("Create Shortcut");
  const line = wizard.getByRole("textbox", { name: "Command line:" });
  await line.fill("nothing.exe");
  await page.keyboard.press("Enter");
  await expect(desktop.dialog("Create Shortcut")).toContainText(
    "Cannot find the file",
  );
  await page.keyboard.press("Enter");
  await line.fill("calc.exe");
  await wizard.getByRole("button", { name: "Next >" }).click();
  const naming = desktop.window("Select a Title for the Program");
  const name = naming.getByRole("textbox");
  await expect(name).toHaveValue("Calculator");
  await name.fill("My sums");
  await naming.getByRole("button", { name: "Finish" }).click();
  await expect(naming).toHaveCount(0);
  await icon(page, "My sums").dblclick();
  await expect(desktop.window("Calculator")).toBeVisible();
});

test("programs on the desktop get shortcuts, and Undo removes them", async ({
  desktop,
  page,
}) => {
  await icon(page, "Notepad").click({ button: "right" });
  await choose(page, "Create Shortcut");
  await expect(icon(page, "Shortcut to Notepad")).toBeVisible();
  await icon(page, "Shortcut to Notepad").dblclick();
  await expect(desktop.window("Notepad")).toBeVisible();
  await icon(page, "Shortcut to Notepad").click({ button: "right" });
  await choose(page, "Create Shortcut");
  await expect(icon(page, "Shortcut (2) to Notepad")).toBeVisible();
  await page.keyboard.press("Control+z");
  await expect(icon(page, "Shortcut (2) to Notepad")).toHaveCount(0);
  await expect(icon(page, "Shortcut to Notepad")).toBeVisible();
});

test("MS-DOS and Open dialogs follow shortcuts", async ({ desktop, page }) => {
  const lyrics = await openLyrics(desktop);
  await lyrics.getByTitle("sunscreen.txt").click({ button: "right" });
  await choose(page, "Send To", "Desktop as Shortcut");
  await expect(icon(page, "Shortcut to sunscreen.txt")).toBeVisible();
  await desktop.open("Notepad");
  await desktop.menu("Notepad", "File", "Open");
  const dialog = desktop.dialog("Open");
  await dialog.getByRole("button", { name: "View Desktop" }).click();
  await dialog.getByTitle("Shortcut to sunscreen.txt").dblclick();
  await expect(desktop.text).toHaveValue("Wear sunscreen...");
  await expect(desktop.window("sunscreen.txt")).toBeVisible();

  await page.getByTitle("MS-DOS Prompt", { exact: true }).dblclick();
  const screen = desktop.window("MS-DOS Prompt").getByRole("log");
  await expect(screen).toContainText("C:\\>");
  await page.keyboard.type("cd Windows\\Desktop");
  await page.keyboard.press("Enter");
  await page.keyboard.type("start Shortcut to sunscreen.txt.lnk");
  await page.keyboard.press("Enter");
  await expect(desktop.window("sunscreen.txt")).toHaveCount(2);
});
