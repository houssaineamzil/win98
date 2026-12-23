import type { Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const icon = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "Desktop" })
    .getByTitle(name, { exact: true });

const answerYes = (desktop: Desktop, title: string) =>
  desktop.dialog(title).getByRole("button", { name: "Yes" }).click();

/** Deletes a folder of My Documents, and shows the Recycle Bin after a refresh. */
const deleteLyrics = async (desktop: Desktop, page: Page) => {
  await desktop.open("My Documents");
  await desktop
    .window("My Documents")
    .getByTitle("Lyrics", { exact: true })
    .click();
  await page.keyboard.press("Delete");
  await answerYes(desktop, "Confirm File Delete");
  await expect(
    icon(page, "Recycle Bin").locator('img[src*="full"]'),
  ).toBeVisible();
  await page.reload();
  await desktop.open("Recycle Bin");
  const bin = desktop.window("Recycle Bin");
  const lyrics = bin.getByTitle("Lyrics", { exact: true });
  await expect(lyrics).toBeVisible();
  return { bin, lyrics };
};

const entry = (page: Page, name: string) =>
  page.getByRole("menuitem", { name, exact: true });

test("restores to the original place, also after a refresh", async ({
  desktop,
  page,
}) => {
  const { bin, lyrics } = await deleteLyrics(desktop, page);
  await lyrics.dblclick();
  await expect(desktop.dialog("Lyrics Properties")).toContainText(
    "Origin: C:\\My Documents",
  );
  await page.keyboard.press("Enter");
  await lyrics.click({ button: "right" });
  await entry(page, "Restore").click();
  await expect(bin).toContainText("0 object(s)");
  await expect(
    icon(page, "Recycle Bin").locator('img[src*="empty"]'),
  ).toBeVisible();
  // With everything in it.
  await desktop.open("My Documents");
  await desktop
    .window("My Documents")
    .getByTitle("Lyrics", { exact: true })
    .dblclick();
  await expect(desktop.window("Lyrics")).toContainText("2 object(s)");
});

test("restoring never replaces a newer file", async ({ desktop, page }) => {
  const { bin } = await deleteLyrics(desktop, page);
  await desktop.open("My Documents");
  const documents = desktop.window("My Documents");
  await documents.getByRole("button", { name: "File", exact: true }).click();
  await documents.getByRole("menuitem", { name: "New" }).hover();
  await documents
    .getByRole("menuitem", { name: "Folder", exact: true })
    .click();
  await expect(
    documents.getByRole("textbox", { name: "New name" }),
  ).toBeFocused();
  await page.keyboard.type("Lyrics");
  await page.keyboard.press("Enter");
  await expect(documents.getByTitle("Lyrics", { exact: true })).toBeVisible();
  await desktop.taskbar.getByRole("button", { name: "Recycle Bin" }).click();
  await bin.getByRole("button", { name: "Restore All" }).click();
  await expect(
    documents.getByTitle("Lyrics (2)", { exact: true }),
  ).toBeVisible();
  await expect(bin.getByRole("button", { name: "Restore All" })).toBeDisabled();
});

test("empties from the desktop, after asking", async ({ desktop, page }) => {
  const { bin } = await deleteLyrics(desktop, page);
  await icon(page, "Recycle Bin").click({ button: "right" });
  await entry(page, "Empty Recycle Bin").click();
  await desktop
    .dialog("Confirm File Delete")
    .getByRole("button", { name: "No" })
    .click();
  await expect(bin).toContainText("1 object(s)");
  await bin.getByRole("button", { name: "Empty Recycle Bin" }).click();
  await answerYes(desktop, "Confirm File Delete");
  await expect(bin).toContainText("0 object(s)");
  await icon(page, "Recycle Bin").click({ button: "right" });
  await expect(entry(page, "Empty Recycle Bin")).toBeDisabled();
});
