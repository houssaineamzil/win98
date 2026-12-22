import { expect, test } from "./desktop";

test("a window keeps its size after minimizing and maximizing", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  const start = await desktop.box(/Notepad/);
  await desktop.drag(
    { x: start.x + start.width - 1, y: start.y + start.height - 1 },
    { x: 100, y: 80 },
  );
  const resized = await desktop.box(/Notepad/);
  expect(resized.width).toBeGreaterThan(start.width + 90);

  await page.getByRole("button", { name: "Minimize" }).click();
  await expect(desktop.window(/Notepad/)).toBeHidden();
  await desktop.taskbar.getByRole("button", { name: /Notepad/ }).click();
  expect(await desktop.box(/Notepad/)).toEqual(resized);

  await page.getByRole("button", { name: "Maximize" }).click();
  const taskbar = await desktop.taskbar.boundingBox();
  const maximized = await desktop.box(/Notepad/);
  expect(maximized).toEqual({ x: 0, y: 0, width: 1280, height: taskbar?.y });

  await page.getByRole("button", { name: "Restore" }).click();
  expect(await desktop.box(/Notepad/)).toEqual(resized);
});

test("closing the top window activates the next, which drags at once", async ({
  desktop,
}) => {
  await desktop.open("Notepad");
  await desktop.open("File Explorer");
  const explorer = desktop.window("File Explorer");
  await explorer.getByRole("button", { name: "Close", exact: true }).click();
  await expect(
    desktop.taskbar.getByRole("button", { name: /Notepad/ }),
  ).toHaveAttribute("aria-pressed", "true");

  const before = await desktop.box(/Notepad/);
  await desktop.drag({ x: before.x + 200, y: before.y + 12 }, { x: 90, y: 40 });
  const after = await desktop.box(/Notepad/);
  expect(after.x - before.x).toBeCloseTo(90, 0);
  expect(after.y - before.y).toBeCloseTo(40, 0);
});

test("an inactive window can be dragged without clicking it first", async ({
  desktop,
}) => {
  await desktop.open("Notepad");
  await desktop.open("File Explorer");
  const top = await desktop.box("File Explorer");
  await desktop.drag({ x: top.x + 200, y: top.y + 12 }, { x: 0, y: 150 });
  const before = await desktop.box(/Notepad/);
  await desktop.drag(
    { x: before.x + 200, y: before.y + 12 },
    { x: 60, y: 200 },
  );
  expect((await desktop.box(/Notepad/)).y).toBeCloseTo(before.y + 200, 0);
});

test("the switcher cycles through windows and focuses on release", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  await desktop.open("File Explorer");
  await page.keyboard.down("Alt");
  await page.keyboard.press("Backquote");
  await expect(desktop.dialog("Switch window")).toContainText("Notepad");
  await page.keyboard.up("Alt");
  await expect(desktop.dialog("Switch window")).toBeHidden();
  await expect(
    desktop.taskbar.getByRole("button", { name: /Notepad/ }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("Show Desktop minimizes everything", async ({ desktop, page }) => {
  await desktop.open("Notepad");
  await desktop.open("File Explorer");
  await page.getByRole("button", { name: "Show Desktop" }).click();
  await expect(page.getByRole("region")).toHaveCount(0);
});

test("title bars stay reachable when the browser shrinks", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  const box = await desktop.box(/Notepad/);
  await desktop.drag({ x: box.x + 200, y: box.y + 12 }, { x: 900, y: 500 });
  await page.setViewportSize({ width: 600, height: 400 });
  await expect
    .poll(async () => {
      const { x, y } = await desktop.box(/Notepad/);
      return x <= 540 && y <= 334;
    })
    .toBe(true);
});

test("programs that don't exist yet are disabled", async ({
  desktop,
  page,
}) => {
  await desktop.start("Programs", "Accessories");
  for (const name of ["Paint", "Minesweeper", "SkiFree"]) {
    await expect(
      page.getByRole("button", { name, exact: true }),
    ).toBeDisabled();
  }
});
