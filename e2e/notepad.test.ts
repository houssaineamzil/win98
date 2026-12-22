import { expect, test } from "./desktop";

test("text survives minimizing and Escape", async ({ desktop, page }) => {
  await desktop.open("Notepad");
  await desktop.text.fill("hello");
  await page.getByRole("button", { name: "Minimize" }).click();
  await desktop.taskbar.getByRole("button", { name: /Notepad/ }).click();
  await expect(desktop.text).toHaveValue("hello");
  await expect(desktop.text).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(desktop.text).toHaveValue("hello");
});

test("saves a file that is still there after a refresh", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  await desktop.text.fill("remember me");
  await page.keyboard.press("Control+s");
  await page.getByLabel("File name:").fill("notes");
  await page.keyboard.press("Enter");
  await expect(desktop.window("notes.txt - Notepad")).toBeVisible();

  await page.reload();
  await desktop.open("Notepad");
  await page.keyboard.press("Control+o");
  await desktop.dialog("Open").getByTitle("notes.txt").dblclick();
  await expect(desktop.text).toHaveValue("remember me");
  await expect(desktop.window("notes.txt - Notepad")).toBeVisible();
});

test("asks before replacing a file, whatever the letter case", async ({
  desktop,
  page,
}) => {
  await desktop.start("Documents", "ASCII Art", "facepalm");
  await expect(desktop.text).toHaveValue("*facepalm*");
  await desktop.text.fill("changed");
  await desktop.menu(/facepalm/, "File", "Save As...");
  await page.getByLabel("File name:").fill("SQUIRTEL");
  await page.keyboard.press("Enter");
  const warning = page.getByText("already exists");
  await expect(warning).toBeVisible();
  await page.getByRole("button", { name: "No", exact: true }).click();
  await expect(warning).toBeHidden();

  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await expect(desktop.window("squirtel.txt - Notepad")).toBeVisible();
});

test("asks once before closing with unsaved text", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  await desktop.text.fill("hello");
  const close = desktop
    .window(/Notepad/)
    .getByRole("button", { name: "Close", exact: true });
  await close.dblclick({ force: true });
  await expect(desktop.dialog("Notepad")).toHaveCount(1);

  await page.keyboard.press("Escape");
  await expect(desktop.dialog("Notepad")).toHaveCount(0);
  await expect(desktop.text).toHaveValue("hello");

  await close.click();
  await page.getByRole("button", { name: "No", exact: true }).click();
  await expect(page.getByRole("region")).toHaveCount(0);
});

test("Shut Down also asks about unsaved text", async ({ desktop, page }) => {
  await desktop.open("Notepad");
  await desktop.text.fill("hello");
  await desktop.start("Shut Down...");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(desktop.text).toHaveValue("hello");
});

test("menus work: New, Undo, Time/Date", async ({ desktop, page }) => {
  await desktop.open("Notepad");
  await desktop.menu(/Notepad/, "Edit", "Time/Date");
  await expect(desktop.text).toHaveValue(/\d+:\d\d (AM|PM) \d+\/\d+\/\d{4}/);
  await desktop.menu(/Notepad/, "Edit", "Undo");
  await expect(desktop.text).toHaveValue("");

  await desktop.text.fill("hello");
  await desktop.menu(/Notepad/, "File", "New");
  await page.getByRole("button", { name: "No", exact: true }).click();
  await expect(desktop.text).toHaveValue("");
});

test("a missing document shows a message", async ({ desktop, page }) => {
  await desktop.open("Notepad");
  await page.keyboard.press("Control+o");
  await page.getByLabel("File name:").fill("nope");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Cannot find the file")).toBeVisible();
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await expect(desktop.dialog("Open")).toBeVisible();
});

test("text is kept when storage fails", async ({ desktop, page }) => {
  await desktop.open("Notepad");
  await desktop.text.fill("precious");
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await page.keyboard.press("Control+s");
  await page.getByLabel("File name:").fill("a");
  await page.keyboard.press("Enter");
  await expect(page.getByText("not enough free space")).toBeVisible();
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await expect(desktop.text).toHaveValue("precious");
});

test("the browser warns before leaving with unsaved text", async ({
  desktop,
  page,
}) => {
  const warnings: string[] = [];
  page.on("dialog", async (dialog) => {
    warnings.push(dialog.type());
    await dialog.accept();
  });
  await desktop.open("Notepad");
  await page.reload();
  expect(warnings).toEqual([]);

  await desktop.open("Notepad");
  await desktop.text.fill("hello");
  await page.reload();
  expect(warnings).toEqual(["beforeunload"]);
});

test("an app that fails to load only affects its own window", async ({
  desktop,
  page,
  problems,
}) => {
  await desktop.open("My Computer", "(C:)");
  await page.route("**/_next/static/**", (route) => route.abort());
  await page.getByTitle("Notepad", { exact: true }).dblclick();
  await expect(page.getByText("illegal operation")).toBeVisible();
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await expect(page.getByRole("region")).toHaveCount(1);
  problems.length = 0; // The failed download is expected.

  await page.unrouteAll();
  await desktop.open("Notepad");
  await expect(desktop.text).toBeFocused();
});
