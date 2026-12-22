import type { Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const canvasOf = (page: Page) =>
  page.frameLocator('iframe[title="Paint"]').locator(".main-canvas");

const openPaint = async (desktop: Desktop) => {
  await desktop.open("Paint");
  await expect(canvasOf(desktop.page)).toBeVisible();
};

/** A black line down from a corner of the picture. */
const drawLine = async (desktop: Desktop) => {
  const box = await canvasOf(desktop.page).boundingBox();
  if (!box) throw new Error("The picture is not visible");
  await desktop.drag({ x: box.x + 40, y: box.y + 40 }, { x: 0, y: 60 });
};

const colorAt = (page: Page, x: number, y: number) =>
  canvasOf(page).evaluate(
    (canvas: HTMLCanvasElement, [left, top]) =>
      canvas.getContext("2d")?.getImageData(left, top, 1, 1).data.join(),
    [x, y] as const,
  );

const BLACK = "0,0,0,255";
const WHITE = "255,255,255,255";

const saveAs = async (page: Page, name: string) => {
  await page.getByLabel("File name:").fill(name);
  await page.keyboard.press("Enter");
};

test("a drawing is still there after a refresh", async ({ desktop, page }) => {
  await openPaint(desktop);
  await drawLine(desktop);
  expect(await colorAt(page, 40, 70)).toBe(BLACK);
  await page.keyboard.press("Control+s");
  await expect(desktop.dialog("Save As")).toContainText("My Pictures");
  await saveAs(page, "line");
  await expect(desktop.window("line.bmp - Paint")).toBeVisible();

  await page.reload();
  await page.getByTitle("My Pictures", { exact: true }).dblclick();
  await desktop
    .window("My Pictures")
    .getByTitle("line.bmp", { exact: true })
    .dblclick();
  await expect(desktop.window("line.bmp - Paint")).toBeVisible();
  await expect.poll(() => colorAt(page, 40, 70)).toBe(BLACK);

  // Saving again goes to the same file without asking.
  await drawLine(desktop);
  await page.keyboard.press("Control+s");
  await desktop
    .window(/line/)
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await expect(desktop.window(/Paint/)).toHaveCount(0);
});

test("opens with the whole picture in view", async ({ desktop, page }) => {
  await openPaint(desktop);
  const { width, height } = await desktop.box(/Paint/);
  expect(width / height).toBeCloseTo(16 / 9, 2);
  const hidden = await page
    .frameLocator('iframe[title="Paint"]')
    .locator(".canvas-area")
    .evaluate((area) => [
      area.scrollWidth - area.clientWidth,
      area.scrollHeight - area.clientHeight,
    ]);
  expect(hidden).toEqual([0, 0]);
});

test("the file type decides the name and the contents", async ({
  desktop,
  page,
}) => {
  await openPaint(desktop);
  await drawLine(desktop);
  await desktop.menu(/Paint/, "File", "Save As");
  await page.getByLabel("File name:").fill("photo.bmp");
  await page.getByLabel("Save as type:").selectOption({ label: "PNG (*.png)" });
  await expect(page.getByLabel("File name:")).toHaveValue("photo.png");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(desktop.window("photo.png - Paint")).toBeVisible();

  // Paint recognises pictures by their contents, whatever they are called.
  await page.keyboard.press("Control+o");
  await desktop.dialog("Open").getByTitle("photo.png").dblclick();
  await desktop.menu(/photo/, "File", "Save As");
  await expect(
    page.getByLabel("Save as type:").locator("option:checked"),
  ).toHaveText("PNG (*.png)");
});

test("asks before closing with an unsaved drawing", async ({
  desktop,
  page,
}) => {
  await openPaint(desktop);
  await drawLine(desktop);
  const close = desktop
    .window(/Paint/)
    .getByRole("button", { name: "Close", exact: true });
  await close.click();
  await expect(desktop.dialog("Paint")).toContainText(
    "Save changes to untitled?",
  );
  await page.keyboard.press("Escape");
  expect(await colorAt(page, 40, 70)).toBe(BLACK);

  // Giving up in the second dialog keeps the drawing too.
  await close.click();
  await page.getByRole("button", { name: "Yes", exact: true }).click();
  await desktop
    .dialog("Save As")
    .getByRole("button", { name: "Cancel", exact: true })
    .click();
  await expect(desktop.window(/Paint/)).toBeVisible();

  await desktop.menu(/Paint/, "File", "Exit");
  await page.getByRole("button", { name: "No", exact: true }).click();
  await expect(desktop.window(/Paint/)).toHaveCount(0);
});

test("menus follow the drawing", async ({ desktop, page }) => {
  await openPaint(desktop);
  const window = desktop.window(/Paint/);
  const names = await window
    .getByRole("menubar")
    .getByRole("button")
    .allTextContents();
  expect(names).toEqual(["File", "Edit", "View", "Image", "Colors", "Help"]);

  const openMenu = (name: string) =>
    window.getByRole("button", { name, exact: true }).click();
  await openMenu("Edit");
  await expect(window.getByRole("menuitem", { name: "Undo" })).toBeDisabled();
  await page.keyboard.press("Escape");

  // The keyboard goes back to the picture when a menu closes.
  await drawLine(desktop);
  await openMenu("Edit");
  await expect(window.getByRole("menuitem", { name: "Undo" })).toBeEnabled();
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+z");
  expect(await colorAt(page, 40, 70)).toBe(WHITE);

  await openMenu("View");
  await window.getByRole("menuitemcheckbox", { name: "Color Box" }).click();
  await expect(
    page.frameLocator('iframe[title="Paint"]').locator(".colors-component"),
  ).toBeHidden();
  await openMenu("View");
  await expect(
    window.getByRole("menuitem", { name: "Color Box" }),
  ).toBeVisible();
});

for (const shape of ["Ellipse", "Rounded Rectangle", "Rectangle"]) {
  test(`filling a shape stays inside it: ${shape}`, async ({
    desktop,
    page,
  }) => {
    await openPaint(desktop);
    const paint = page.frameLocator('iframe[title="Paint"]');
    const tool = (name: string) =>
      paint.locator(`.tool[title="${name}"]`).click();
    const box = await canvasOf(page).boundingBox();
    if (!box) throw new Error("The picture is not visible");
    await tool(shape);
    for (const [left, size] of [
      [10, 71],
      [90, 100],
    ] as const) {
      await desktop.drag(
        { x: box.x + left, y: box.y + 20 },
        { x: size, y: size + 30 },
      );
    }
    await tool("Fill With Color");
    await page.mouse.click(box.x + 45, box.y + 60);
    await page.mouse.click(box.x + 140, box.y + 80);
    await expect.poll(() => colorAt(page, 140, 80)).toBe(BLACK);
    expect(await colorAt(page, 45, 60)).toBe(BLACK);
    expect(await colorAt(page, 85, 10)).toBe(WHITE);
  });
}

test("a picture can be pasted from a file", async ({ desktop, page }) => {
  await openPaint(desktop);
  await drawLine(desktop);
  await page.keyboard.press("Control+s");
  await saveAs(page, "stamp");
  await expect(desktop.window("stamp.bmp - Paint")).toBeVisible();
  await desktop.menu(/stamp/, "File", "New");
  await expect(desktop.window("untitled - Paint")).toBeVisible();
  expect(await colorAt(page, 40, 70)).toBe(WHITE);
  await desktop.menu(/Paint/, "Edit", "Paste From...");
  await desktop.dialog("Open").getByTitle("stamp.bmp").dblclick();
  await expect(
    page.frameLocator('iframe[title="Paint"]').locator(".selection"),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect.poll(() => colorAt(page, 40, 70)).toBe(BLACK);
});

test("a drawing can become the wallpaper", async ({ desktop, page }) => {
  await openPaint(desktop);
  await drawLine(desktop);
  await desktop.menu(/Paint/, "File", "Set As Wallpaper (Tiled)");
  const wallpaper = page.locator('main > [style*="data:image/png"]');
  await expect(wallpaper).toHaveCSS("background-repeat", "repeat");
  await desktop.menu(/Paint/, "File", "Set As Wallpaper (Centered)");
  await expect(wallpaper).toHaveCSS("background-repeat", "no-repeat");
  await desktop.menu(/Paint/, "File", "Exit");
  await page.getByRole("button", { name: "No", exact: true }).click();
  await page.reload();
  await expect(wallpaper).toHaveCSS("background-repeat", "no-repeat");
});

test("a full disk doesn't lose the drawing", async ({ desktop, page }) => {
  await openPaint(desktop);
  await drawLine(desktop);
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException("full", "QuotaExceededError");
    };
  });
  await page.keyboard.press("Control+s");
  await saveAs(page, "a");
  await expect(page.getByText("not enough free space")).toBeVisible();
  await page.getByRole("button", { name: "OK", exact: true }).click();
  await desktop
    .window(/Paint/)
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await expect(desktop.dialog("Paint")).toContainText("Save changes");
});

test("a file that isn't a picture shows a message", async ({
  desktop,
  page,
}) => {
  await openPaint(desktop);
  await page.keyboard.press("Control+o");
  await page
    .getByLabel("File name:")
    .fill("C:\\My Documents\\Lyrics\\sunscreen.txt");
  await page.keyboard.press("Enter");
  await expect(desktop.dialog("Paint")).toContainText("not a valid bitmap");
});

for (const [month, date] of [
  ["June", "2027-06-15T12:00:00"],
  ["December", "2026-12-24T12:00:00"],
] as const) {
  test(`looks the same in ${month}, and stays on this computer`, async ({
    desktop,
    page,
  }) => {
    const outside: string[] = [];
    page.on("request", (request) => {
      const { protocol, hostname } = new URL(request.url());
      if (protocol.startsWith("http") && hostname !== "127.0.0.1") {
        outside.push(request.url());
      }
    });
    await page.clock.setFixedTime(date);
    await openPaint(desktop);
    await expect(desktop.window("untitled - Paint")).toBeVisible();
    await expect(
      page.frameLocator('iframe[title="Paint"]').locator(".grinch-button"),
    ).toHaveCount(0);
    expect(outside).toEqual([]);
  });
}
