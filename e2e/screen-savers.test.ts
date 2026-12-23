import type { Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

for (const name of ["3D Pipes", "3D Flower Box"]) {
  test(`${name} fills the screen until someone is back`, async ({
    desktop,
    page,
  }) => {
    await desktop.open("Notepad");
    await desktop.text.fill("draft");
    const icon = page.getByTitle(name, { exact: true });
    const screen = page.getByRole("application", { name: "Screen saver" });

    await icon.dblclick();
    await expect(screen).toBeVisible();
    await expect(
      page.getByTitle("3D Pipes").or(page.getByLabel("3D Flower Box")).last(),
    ).toBeVisible();
    // The key only ends it, and doesn't reach a program.
    await page.keyboard.press("a");
    await expect(screen).toHaveCount(0);
    await expect(desktop.text).toHaveValue("draft");

    await icon.dblclick();
    await expect(screen).toBeVisible();
    await page.mouse.move(400, 400);
    await page.mouse.move(405, 400);
    await expect(screen).toBeVisible();
    await page.mouse.move(500, 400);
    await expect(screen).toHaveCount(0);
  });
}

const screenOf = (page: Page) =>
  page.getByRole("application", { name: "Screen saver" });

/** Opens the Screen Saver page of Display Properties. */
const openPage = async (desktop: Desktop, page: Page) => {
  await page.mouse.click(700, 120, { button: "right" });
  await page.getByRole("menuitem", { name: "Properties" }).click();
  const window = desktop.window("Display Properties");
  await window.getByRole("tab", { name: "Screen Saver" }).click();
  return {
    window,
    savers: window.getByRole("combobox", { name: "Screen Saver" }),
    wait: window.getByRole("spinbutton", { name: "Wait:" }),
    ok: window.getByRole("button", { name: "OK" }),
  };
};

/** Minutes pass at once from here on. */
const startAfterAMinute = async (desktop: Desktop, page: Page) => {
  await page.clock.install();
  const { savers, wait, ok } = await openPage(desktop, page);
  await savers.selectOption("3D Flower Box");
  await wait.fill("1");
  await ok.click();
  await expect(ok).toHaveCount(0);
};

test("the chosen one starts when nobody is there", async ({
  desktop,
  page,
}) => {
  await startAfterAMinute(desktop, page);
  const screen = screenOf(page);
  await page.clock.fastForward(50_000);
  await page.mouse.move(600, 300);
  await page.clock.fastForward(50_000);
  await expect(screen).toHaveCount(0);
  await page.clock.fastForward(20_000);
  await expect(screen).toBeVisible();
  await page.keyboard.press("a");
  await expect(screen).toHaveCount(0);

  await page.reload();
  const { savers, wait } = await openPage(desktop, page);
  await expect(savers).toHaveValue("flower-box");
  await expect(wait).toHaveValue("1");
});

test("drawing in Paint counts as being there", async ({ desktop, page }) => {
  await startAfterAMinute(desktop, page);
  await desktop.open("Paint");
  await page.clock.fastForward(10_000);
  await page.clock.fastForward(40_000);
  const box = await desktop.box(/Paint/);
  await page.mouse.move(box.x + 300, box.y + 300);
  await page.mouse.move(box.x + 330, box.y + 320);
  await page.clock.fastForward(50_000);
  await expect(screenOf(page)).toHaveCount(0);
  await page.clock.fastForward(20_000);
  await expect(screenOf(page)).toBeVisible();
});

test("it doesn't start while the mouse is over a website", async ({
  desktop,
  page,
}) => {
  await startAfterAMinute(desktop, page);
  await desktop.open("Internet Explorer", /google/);
  const site = desktop.window(/google/).locator("iframe");
  await expect(site).toBeVisible();
  await site.hover();
  for (let time = 0; time < 5; time += 1) await page.clock.fastForward(30_000);
  await expect(screenOf(page)).toHaveCount(0);
});

test("Preview shows it, and the wait stays between 1 and 99 minutes", async ({
  desktop,
  page,
}) => {
  const { window, savers, wait, ok } = await openPage(desktop, page);
  const preview = window.getByRole("button", { name: "Preview" });
  await expect(preview).toBeDisabled();
  await expect(wait).toBeDisabled();
  await savers.selectOption("3D Pipes");
  await expect(window.locator('iframe[title="3D Pipes"]')).toBeVisible();
  await preview.click();
  await expect(screenOf(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(screenOf(page)).toHaveCount(0);
  await expect(window).toBeVisible();

  await wait.fill("99");
  await wait.press("ArrowUp");
  await expect(wait).toHaveValue("99");
  await wait.fill("500");
  await wait.blur();
  await expect(wait).toHaveValue("99");
  await wait.fill("");
  await ok.click();
  await expect(window).toHaveCount(0);
  const again = await openPage(desktop, page);
  await expect(again.savers).toHaveValue("pipes");
  await expect(again.wait).toHaveValue("99");
});
