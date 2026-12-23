import type { Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const TITLE = "Display Properties";
const stretched = (page: Page) => page.locator("main > img");
const tiled = (page: Page) =>
  page.locator('main > [style*="background-image"]');

const open = async (desktop: Desktop, page: Page) => {
  await page.mouse.click(700, 120, { button: "right" });
  await page.getByRole("menuitem", { name: "Properties" }).click();
  const window = desktop.window(TITLE);
  await expect(window.getByRole("radio", { name: "(None)" })).toBeVisible();
  return window;
};

/** A real picture, drawn by the browser. */
const draw = async (page: Page, width: number, height: number) => {
  const address = await page.evaluate(
    ([wide, high]) => {
      const canvas = document.createElement("canvas");
      canvas.width = wide;
      canvas.height = high;
      const context = canvas.getContext("2d");
      if (context) {
        context.fillStyle = "red";
        context.fillRect(0, 0, wide, high);
      }
      return canvas.toDataURL("image/png");
    },
    [width, height] as const,
  );
  return Buffer.from(address.split(",")[1] ?? "", "base64");
};

test("chooses another wallpaper, and keeps it after a refresh", async ({
  desktop,
  page,
}) => {
  const window = await open(desktop, page);
  await expect(window.getByRole("radio", { name: "Clouds" })).toBeChecked();
  const apply = window.getByRole("button", { name: "Apply" });
  await expect(apply).toBeDisabled();

  await window.getByText("Windows 98").click();
  await expect(stretched(page)).toHaveAttribute("src", /official/);
  await apply.click();
  await expect(stretched(page)).toHaveAttribute("src", /sky/);
  await expect(apply).toBeDisabled();

  // The arrow keys move through the list.
  await window.getByRole("radio", { name: "Windows 98" }).press("ArrowDown");
  await window.getByLabel("Display:").selectOption("Tile");
  await window.getByRole("button", { name: "OK" }).click();
  await expect(window).toHaveCount(0);
  await expect(tiled(page)).toHaveCSS("background-image", /blue\.webp/);

  await page.reload();
  await expect(tiled(page)).toHaveCSS("background-image", /blue\.webp/);
  const again = await open(desktop, page);
  await expect(
    again.getByRole("radio", { name: "Windows Logo" }),
  ).toBeChecked();
  await again.getByText("(None)").click();
  await again.getByRole("button", { name: "Cancel" }).click();
  await expect(tiled(page)).toHaveCount(1);
});

test("no wallpaper shows the plain desktop", async ({ desktop, page }) => {
  await desktop.start("Settings", "Active Desktop", "Customize my Desktop...");
  const window = desktop.window(TITLE);
  await window.getByText("(None)").click();
  await expect(window.getByLabel("Display:")).toBeDisabled();
  await window.getByRole("button", { name: "OK" }).click();
  await expect(stretched(page)).toHaveCount(0);
});

test("a picture from the person's computer becomes the wallpaper", async ({
  desktop,
  page,
}) => {
  const buffer = await draw(page, 4000, 1000);
  const window = await open(desktop, page);
  const upload = window.getByLabel("Upload a picture");
  const file = { name: "holiday.png", mimeType: "image/png", buffer };
  await upload.setInputFiles(file);
  await expect(
    window.getByRole("radio", { name: "holiday.png" }),
  ).toBeChecked();
  await window.getByRole("button", { name: "Apply" }).click();
  await expect(stretched(page)).toHaveAttribute("src", /^data:image\//);
  const width = () =>
    stretched(page).evaluate((image) =>
      image instanceof HTMLImageElement ? image.naturalWidth : 0,
    );
  await expect.poll(width).toBe(2560);

  // The same name again doesn't replace the first one.
  await upload.setInputFiles(file);
  await expect(
    window.getByRole("radio", { name: "holiday (2).png" }),
  ).toBeChecked();
  await window.getByRole("button", { name: "Cancel" }).click();

  // It stays without its file, and after a refresh.
  await desktop.page.getByTitle("My Pictures", { exact: true }).dblclick();
  const folder = desktop.window("My Pictures");
  await folder.getByTitle("holiday.png").click();
  await page.keyboard.press("Delete");
  await page.getByRole("button", { name: "Yes" }).click();
  await expect(folder.getByTitle("holiday.png")).toHaveCount(0);
  await page.reload();
  await expect.poll(width).toBe(2560);
  const again = await open(desktop, page);
  await expect(again.getByRole("radio", { name: "holiday.png" })).toBeChecked();
});

test("refuses what is not a picture", async ({ desktop, page }) => {
  const window = await open(desktop, page);
  const upload = window.getByLabel("Upload a picture");
  for (const [name, message] of [
    ["fake.png", "damaged"],
    ["page.html", "not a picture"],
  ] as const) {
    await upload.setInputFiles({
      name,
      mimeType: "image/png",
      buffer: Buffer.from("<script>alert(1)</script>"),
    });
    const dialog = desktop.dialog(TITLE);
    await expect(dialog).toContainText(message);
    await dialog.getByRole("button", { name: "OK" }).click();
    await expect(window.getByText(name)).toHaveCount(0);
  }
  await expect(window.getByRole("radio", { name: "Clouds" })).toBeChecked();
});

test("Browse finds pictures anywhere on the disk", async ({
  desktop,
  page,
}) => {
  const buffer = await draw(page, 20, 20);
  const window = await open(desktop, page);
  await window.getByLabel("Upload a picture").setInputFiles({
    name: "dot.png",
    mimeType: "image/png",
    buffer,
  });
  await expect(window.getByRole("radio", { name: "dot.png" })).toBeChecked();
  await window.getByText("(None)").click();
  await window.getByRole("button", { name: "Browse..." }).click();
  await desktop.dialog("Open").getByTitle("dot.png").dblclick();
  await expect(window.getByRole("radio", { name: "dot.png" })).toBeChecked();
  await expect(window.getByRole("radio", { name: "dot.png" })).toHaveCount(1);
  await window.getByLabel("Display:").selectOption("Center");
  await window.getByRole("button", { name: "OK" }).click();
  await expect(tiled(page)).toHaveCSS("background-repeat", "no-repeat");
});
