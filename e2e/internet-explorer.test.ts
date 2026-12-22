import { expect, test } from "./desktop";

test("browses, goes back and refreshes", async ({ desktop, page }) => {
  await page.getByRole("button", { name: "Navigator" }).click();
  const view = page.frameLocator("iframe").locator("h1");
  await expect(view).toHaveText("web.archive.org");

  await page.getByRole("textbox", { name: "Address" }).fill("example.com");
  await page.keyboard.press("Enter");
  await expect(view).toHaveText("example.com");

  await page.getByTitle("Refresh").click();
  await expect(view).toHaveText("example.com");
  await page.getByTitle("Back").click();
  await expect(view).toHaveText("web.archive.org");
  await desktop.menu("Navigator", "Go", "Forward");
  await expect(view).toHaveText("example.com");
});

test("clicking an embedded page activates its window", async ({
  desktop,
  page,
}) => {
  await page.getByRole("button", { name: "Navigator" }).click();
  await desktop.open("Notepad");
  const box = await desktop.box("Navigator");
  await page.mouse.click(box.x + 40, box.y + box.height - 60);
  await expect(
    desktop.taskbar.getByRole("button", { name: "Navigator" }).last(),
  ).toHaveAttribute("aria-pressed", "true");
});
