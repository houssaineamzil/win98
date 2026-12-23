import type { Page } from "@playwright/test";
import { expect, test } from "./desktop";

const display = (page: Page) => page.getByLabel("Display");
const click = async (page: Page, ...names: string[]) => {
  for (const name of names) {
    await page.getByRole("button", { name, exact: true }).click();
  }
};

test("calculates with the mouse and the keyboard", async ({
  desktop,
  page,
}) => {
  await desktop.open("Calculator");
  await click(page, "7", "Multiply", "6", "Equals");
  await expect(display(page)).toHaveText("42.");
  // The last clicked button has the focus, and Enter must not press it.
  await page.keyboard.type("+0.5");
  await page.keyboard.press("Enter");
  await expect(display(page)).toHaveText("42.5");
  await page.keyboard.press("Control+m");
  await expect(page.getByLabel("Memory")).toHaveText("M");
  await page.keyboard.press("Escape");
  await click(page, "1", "Divide", "0", "Equals");
  await expect(display(page)).toHaveText("Cannot divide by zero.");
  await click(page, "C", "MR");
  await expect(display(page)).toHaveText("42.5");
});

test("remembers the scientific view, which fits its window", async ({
  desktop,
  page,
}) => {
  await desktop.open("Calculator");
  const small = await desktop.box("Calculator");
  await desktop.menu("Calculator", "View", "Scientific");
  await expect(page.getByRole("button", { name: "Mod" })).toBeVisible();
  expect((await desktop.box("Calculator")).width).toBeGreaterThan(
    small.width + 200,
  );
  await page.reload();
  await desktop.open("Calculator");

  await page.keyboard.type("2+3*4=");
  await expect(display(page)).toHaveText("14.");
  await page.getByLabel("Bin").click();
  await expect(display(page)).toHaveText("1110");
  await expect(
    page.getByRole("button", { name: "2", exact: true }),
  ).toBeDisabled();
  await expect(page.getByLabel("Byte")).toBeVisible();
  // F5 is hexadecimal here, and doesn't start over.
  await page.keyboard.press("F5");
  await expect(display(page)).toHaveText("E");
});

test("keeps numbers in the Statistics Box", async ({ desktop, page }) => {
  await desktop.open("Calculator");
  await desktop.menu("Calculator", "View", "Scientific");
  await click(page, "Sta");
  const box = desktop.window("Statistics Box");
  await expect(box).toBeVisible();
  await box.getByRole("button", { name: "RET" }).click();
  await click(page, "2", "Dat", "4", "Dat", "Ave");
  await expect(display(page)).toHaveText("3.");
  await expect(box.getByRole("option")).toHaveText(["2.", "4."]);
  await desktop
    .window("Calculator")
    .getByRole("button", { name: "Close", exact: true })
    .click();
  await expect(box).toHaveCount(0);
});

test.describe("the clipboard", () => {
  test.use({ permissions: ["clipboard-read", "clipboard-write"] });

  test("copies and pastes", async ({ desktop, page }) => {
    await desktop.open("Calculator");
    await page.keyboard.type("1.5*3=");
    await page.keyboard.press("Control+c");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Control+v");
    await expect(display(page)).toHaveText("4.5");
  });
});
