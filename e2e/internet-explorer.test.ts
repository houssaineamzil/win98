import { type Desktop, expect, test } from "./desktop";

test("opens the 1998 copy, or the live site without one", async ({
  desktop,
  page,
}) => {
  await page.getByRole("button", { name: "Navigator" }).click();
  const address = page.getByRole("textbox", { name: "Address" });
  const view = page.frameLocator("iframe").locator("h1");
  await expect(address).toHaveValue("http://www.google.com/");
  await expect(view).toHaveText(
    "https://web.archive.org/web/1998/http://www.google.com/",
  );

  await address.fill("old.com");
  await page.keyboard.press("Enter");
  await expect(view).toHaveText(
    "https://web.archive.org/web/1998/http://old.com",
  );
  await expect(address).toHaveValue("http://old.com");

  await address.fill("example.com");
  await page.keyboard.press("Enter");
  await expect(view).toHaveText("https://example.com/");
  await expect(address).toHaveValue("https://example.com");

  await page.getByTitle("Refresh", { exact: true }).click();
  await expect(view).toHaveText("https://example.com/");
  await page.getByTitle("Back", { exact: true }).click();
  await expect(address).toHaveValue("http://old.com");
  await desktop.menu(/old\.com/, "Go", "Forward");
  await expect(address).toHaveValue("https://example.com");
});

test("clicking an embedded page activates its window", async ({
  desktop,
  page,
}) => {
  await page.getByRole("button", { name: "Navigator" }).click();
  await desktop.open("Notepad");
  const box = await desktop.box(/google/);
  await page.mouse.click(box.x + 40, box.y + box.height - 60);
  await expect(
    desktop.taskbar.getByRole("button", { name: /google/ }),
  ).toHaveAttribute("aria-pressed", "true");
});

const openBrowser = async ({ page }: Desktop) => {
  await page.getByTitle("Internet Explorer", { exact: true }).dblclick();
  const address = page.getByRole("textbox", { name: "Address" });
  await expect(address).toHaveValue("http://www.google.com/");
  return address;
};

test("New Window stays inside the desktop", async ({ desktop, page }) => {
  const address = await openBrowser(desktop);
  await address.fill("old.com");
  await page.keyboard.press("Enter");
  await expect(desktop.window("http://old.com")).toBeVisible();

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: "New", exact: true }).hover();
  await page.getByRole("menuitem", { name: "Window" }).click();
  await expect(desktop.window("http://old.com")).toHaveCount(2);
  expect(page.context().pages()).toHaveLength(1);
});

test("the View menu shows and hides the toolbars", async ({
  desktop,
  page,
}) => {
  const address = await openBrowser(desktop);
  const view = page.getByRole("button", { name: "View", exact: true });
  const toggle = async (...path: string[]) => {
    await view.click();
    for (const name of path) {
      const entry = page.getByRole("menuitem", { name });
      await entry.or(page.getByRole("menuitemcheckbox", { name })).click();
    }
  };
  await toggle("Toolbars", "Address Bar");
  await expect(address).toBeHidden();
  await toggle("Toolbars", "Address Bar");
  await expect(address).toBeVisible();

  await expect(page.getByText("Internet", { exact: true })).toBeVisible();
  await toggle("Status Bar");
  await expect(page.getByText("Internet", { exact: true })).toBeHidden();
});

test("the arrow beside Back jumps to an earlier page", async ({
  desktop,
  page,
}) => {
  const address = await openBrowser(desktop);
  for (const site of ["old.com", "old.com/news"]) {
    await address.fill(site);
    await page.keyboard.press("Enter");
    await expect(address).toHaveValue(`http://${site}`);
  }
  await page.getByTitle("Earlier pages").click();
  await page.getByRole("menuitem", { name: /google/ }).click();
  await expect(address).toHaveValue("http://www.google.com/");
});

const barOrder = (desktop: Desktop) =>
  desktop.page
    .locator("[data-bar]")
    .evaluateAll((bars) => bars.map((bar) => bar.getAttribute("data-bar")));

const gripOf = async (desktop: Desktop, bar: string) => {
  const box = await desktop.page.locator(`[data-bar="${bar}"]`).boundingBox();
  if (!box) throw new Error(`The bar ${bar} is not visible`);
  return { x: box.x + 4, y: box.y + box.height / 2, height: box.height };
};

test("bars can be rearranged by their grip", async ({ desktop, page }) => {
  await openBrowser(desktop);
  expect(await barOrder(desktop)).toEqual(["menus", "buttons", "address"]);

  // As in the original: the buttons on top, the menus below them.
  const buttons = await gripOf(desktop, "buttons");
  await desktop.drag(buttons, { x: 0, y: -45 });
  expect(await barOrder(desktop)).toEqual(["buttons", "menus", "address"]);
  await desktop.menu(/google/, "Help", "About Windows 98");
  await expect(desktop.dialog("About Windows")).toBeVisible();
  await page.keyboard.press("Enter");

  // The mouse may end up over the page, which must not keep the bar held.
  await desktop.drag(await gripOf(desktop, "buttons"), { x: 60, y: 300 });
  await page.mouse.move(600, 150);
  const order = await barOrder(desktop);
  await page.mouse.move(600, 200);
  expect(await barOrder(desktop)).toEqual(order);
});

test("bars of different heights don't flicker while trading places", async ({
  desktop,
  page,
}) => {
  await openBrowser(desktop);
  const grip = await gripOf(desktop, "address");
  await page.mouse.move(grip.x, grip.y);
  await page.mouse.down();
  const seen: string[] = [];
  for (let y = grip.y; y > grip.y - 80; y -= 2) {
    await page.mouse.move(grip.x, y);
    const order = (await barOrder(desktop)).join();
    if (seen.at(-1) !== order) seen.push(order);
  }
  await page.mouse.up();
  expect(seen).toEqual([
    "menus,buttons,address",
    "menus,address,buttons",
    "address,menus,buttons",
  ]);
});

test("what doesn't fit in a bar moves behind a button", async ({
  desktop,
  page,
}) => {
  await openBrowser(desktop);
  const box = await desktop.box(/google/);
  await expect(page.getByTitle("More")).toHaveCount(0);
  await desktop.drag(
    { x: box.x + box.width - 1, y: box.y + box.height / 2 },
    { x: -(box.width - 250), y: 0 },
  );
  await expect(page.getByTitle("Search", { exact: true })).toBeHidden();
  await page.locator('[data-bar="buttons"]').getByTitle("More").click();
  await page
    .getByRole("group", { name: "More buttons" })
    .getByTitle("Search", { exact: true })
    .click();
  await expect(page.getByRole("textbox", { name: "Address" })).toHaveValue(
    "https://www.bing.com/",
  );
  await expect(page.getByRole("group", { name: "More buttons" })).toBeHidden();

  await page.locator('[data-bar="menus"]').getByTitle("More").click();
  await page.getByRole("menuitem", { name: "Help", exact: true }).hover();
  await page.getByRole("menuitem", { name: "About Windows 98" }).click();
  await expect(desktop.dialog("About Windows")).toBeVisible();
});

test("the status bar explains the menu entry under the mouse", async ({
  desktop,
  page,
}) => {
  await openBrowser(desktop);
  await page.getByRole("button", { name: "Go", exact: true }).click();
  await page.getByRole("menuitem", { name: "Up One Level" }).hover();
  await expect(page.getByText("Goes up one level.")).toBeVisible();
  await expect(page.getByText("Internet", { exact: true })).toBeHidden();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Internet", { exact: true })).toBeVisible();
});

test("one window shows both folders and websites", async ({
  desktop,
  page,
}) => {
  const address = await openBrowser(desktop);
  await address.fill("My Documents");
  await address.press("Enter");
  const documents = desktop.window("My Documents");
  await expect(documents.getByTitle("Lyrics", { exact: true })).toBeVisible();
  await address.fill("Lyrics");
  await address.press("Enter");
  await expect(desktop.window("Lyrics")).toContainText("2 object(s)");
  await address.fill("old.com");
  await address.press("Enter");
  await expect(desktop.window("http://old.com")).toBeVisible();
  await page.getByTitle("Back", { exact: true }).click();
  await expect(desktop.window("Lyrics")).toContainText("2 object(s)");
  await address.fill("D:");
  await address.press("Enter");
  await expect(desktop.dialog("Address")).toContainText("Drive not found.");
});

test("working offline asks before opening a website", async ({ desktop }) => {
  const address = await openBrowser(desktop);
  await desktop.menu(/google/, "File", "Work Offline");
  const dialog = desktop.dialog("Web page unavailable while offline");
  await address.fill("old.com");
  await address.press("Enter");
  await dialog.getByRole("button", { name: "Stay Offline" }).click();
  await expect(desktop.window("http://www.google.com/")).toBeVisible();
  await address.press("Enter");
  await dialog.getByRole("button", { name: "Connect" }).click();
  await expect(desktop.window("http://old.com")).toBeVisible();
});

test("Facebook opens inside the desktop, as it was at first", async ({
  desktop,
  page,
}) => {
  await desktop.start("Find", "People...");
  const browser = desktop.window(/thefacebook/);
  const view = browser.frameLocator("iframe").locator("h1");
  const first =
    "https://web.archive.org/web/20040212031928/http://www.thefacebook.com/";
  await expect(view).toHaveText(first);
  const address = browser.getByRole("textbox", { name: "Address" });
  await expect(address).toHaveValue("http://www.thefacebook.com/");
  await address.fill("facebook.com");
  await address.press("Enter");
  await expect(view).toHaveText(first);
  await expect(address).toHaveValue("http://www.thefacebook.com/");
  expect(page.context().pages()).toHaveLength(1);
});
