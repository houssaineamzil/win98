import { type Desktop, expect, test } from "./desktop";

const save = async (desktop: Desktop, text: string, path: string) => {
  await desktop.text.fill(text);
  await desktop.menu(/Notepad/, "File", "Save As...");
  const dialog = desktop.dialog("Save As");
  await dialog.getByLabel("File name:").fill(path);
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toHaveCount(0);
};

test("a web page opens in Internet Explorer, away from everything else", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  // What it finds out about the desktop around it ends up in its text.
  await save(
    desktop,
    `<h1>Hello</h1><p>-</p><script>
      let found = "nothing";
      try { found = parent.document.title; } catch {}
      document.querySelector("p").textContent = "It found " + found;
    </script>`,
    "C:\\My Documents\\50% #1.html",
  );
  await page.getByRole("button", { name: "Close" }).first().click();

  await desktop.open("My Documents");
  const file = desktop
    .window("My Documents")
    .locator('[data-item$="50% #1.html"]');
  await expect(file.locator("img")).toHaveAttribute("src", /html-0/);
  await file.dblclick();
  const browser = desktop.window(/50% #1\.html/);
  const view = browser.frameLocator("iframe");
  await expect(view.locator("h1")).toHaveText("Hello");
  await expect(view.locator("p")).toHaveText("It found nothing");
  await expect(browser.getByRole("textbox", { name: "Address" })).toHaveValue(
    "C:\\My Documents\\50% #1.html",
  );

  await browser.getByTitle("Refresh", { exact: true }).click();
  await expect(view.locator("h1")).toHaveText("Hello");
});

test("other files open in their program, or say there is none", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  await save(desktop, "# Notes", "C:\\My Documents\\notes.md");
  await save(desktop, "?", "C:\\My Documents\\thing.xyz");
  await page.getByRole("button", { name: "Close" }).first().click();

  await desktop.open("My Documents");
  const documents = desktop.window("My Documents");
  const strange = documents.locator('[data-item$="thing.xyz"]');
  await expect(strange.locator("img")).toHaveAttribute("src", /file_windows/);
  await strange.dblclick();
  await expect(desktop.dialog("thing.xyz")).toContainText("no program");
  await page.keyboard.press("Enter");
  await documents.locator('[data-item$="notes.md"]').dblclick();
  await expect(desktop.text).toHaveValue("# Notes");
});
