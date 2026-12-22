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
  await expect.poll(() => desktop.box(/Notepad/)).toEqual(resized);

  await page.getByRole("button", { name: "Maximize" }).click();
  const taskbar = await desktop.taskbar.boundingBox();
  await expect
    .poll(() => desktop.box(/Notepad/))
    .toEqual({ x: 0, y: 0, width: 1280, height: taskbar?.y });

  await page.getByRole("button", { name: "Restore" }).click();
  await expect.poll(() => desktop.box(/Notepad/)).toEqual(resized);
});

test("closing the top window activates the next, which drags at once", async ({
  desktop,
}) => {
  await desktop.open("Notepad");
  await desktop.open("My Computer", "(C:)");
  const explorer = desktop.window("(C:)");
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
  await desktop.open("My Computer", "(C:)");
  const top = await desktop.box("(C:)");
  await desktop.drag({ x: top.x + 200, y: top.y + 12 }, { x: 0, y: 350 });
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
  await desktop.open("My Computer", "(C:)");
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
  await desktop.open("My Computer", "(C:)");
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
      return x <= 540 && y <= 344;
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

test("double-clicking the title bar maximizes and restores", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  const start = await desktop.box(/Notepad/);
  await page.mouse.dblclick(start.x + 200, start.y + 12);
  await expect
    .poll(async () => (await desktop.box(/Notepad/)).width)
    .toBe(1280);
  await page.mouse.dblclick(200, 9);
  await expect.poll(() => desktop.box(/Notepad/)).toEqual(start);
});

test("changing your mind while a window is flying ends in the right place", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  const start = await desktop.box(/Notepad/);
  const task = desktop.taskbar.getByRole("button", { name: /Notepad/ });
  await task.evaluate((button) => {
    if (!(button instanceof HTMLElement)) return;
    button.click();
    setTimeout(() => button.click(), 80);
  });
  await page.waitForTimeout(500);
  expect(await desktop.box(/Notepad/)).toEqual(start);
  await page.keyboard.type("still focused");
  await expect(desktop.text).toHaveValue("still focused");
});

test("windows don't fly for people who prefer less motion", async ({
  desktop,
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await desktop.open("Notepad");
  await page.getByRole("button", { name: "Minimize" }).click();
  await expect(desktop.window(/Notepad/)).toBeHidden({ timeout: 50 });
  await desktop.taskbar.getByRole("button", { name: /Notepad/ }).click();
  await expect(desktop.window(/Notepad/)).toBeVisible();
});

test("a window resizes from anywhere on its sides", async ({ desktop }) => {
  await desktop.open("Notepad");
  for (const part of [0.1, 0.5, 0.9]) {
    const { x, y, width, height } = await desktop.box(/Notepad/);
    await desktop.drag(
      { x: x + width - 1, y: y + height * part },
      { x: 30, y: 0 },
    );
    await desktop.drag(
      { x: x + width * part, y: y + height - 1 },
      { x: 0, y: 20 },
    );
    const after = await desktop.box(/Notepad/);
    expect(after.width).toBeCloseTo(width + 30, 0);
    expect(after.height).toBeCloseTo(height + 20, 0);
  }
});
