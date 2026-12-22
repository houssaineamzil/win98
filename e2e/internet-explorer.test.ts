import { expect, test } from "./desktop";

test("opens the 1998 copy, or the live site without one", async ({
  desktop,
  page,
}) => {
  await page.getByRole("button", { name: "Navigator" }).click();
  const address = page.getByRole("textbox", { name: "Address" });
  const view = page.frameLocator("iframe").locator("h1");
  await expect(address).toHaveValue("http://www.google.com/");
  await expect(view).toHaveText(
    /web\/1998\d+if_\/http:\/\/www\.google\.com\/$/,
  );

  await address.fill("old.com");
  await page.keyboard.press("Enter");
  await expect(view).toHaveText(
    "https://web.archive.org/web/19980615101112if_/http://old.com",
  );
  await expect(address).toHaveValue("http://old.com");

  await address.fill("example.com");
  await page.keyboard.press("Enter");
  await expect(view).toHaveText("https://example.com/");
  await expect(address).toHaveValue("https://example.com");

  await page.getByTitle("Refresh").click();
  await expect(view).toHaveText("https://example.com/");
  await page.getByTitle("Back").click();
  await expect(address).toHaveValue("http://old.com");
  await desktop.menu("Navigator", "Go", "Forward");
  await expect(address).toHaveValue("https://example.com");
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
