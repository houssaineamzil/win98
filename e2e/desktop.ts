import { test as base, expect, type Page } from "@playwright/test";

/** Drives the desktop the way a person would. */
export class Desktop {
  constructor(readonly page: Page) {}

  window(name: string | RegExp) {
    return this.page.getByRole("region", { name });
  }

  dialog(name: string) {
    return this.page.getByRole("dialog", { name, exact: true });
  }

  get text() {
    return this.page.getByRole("textbox", { name: "Text" });
  }

  get taskbar() {
    return this.page.getByRole("contentinfo");
  }

  /** `title` is for programs whose window isn't named after them. */
  async open(name: string, title: string | RegExp = new RegExp(name)) {
    await this.page.getByTitle(name, { exact: true }).dblclick();
    // Programs download on first use. Their menus appear once they run.
    await expect(this.window(title).getByRole("menubar")).toBeVisible();
  }

  async start(...path: string[]) {
    await this.page.getByTitle("Click here to begin.").click();
    const menu = this.page.getByRole("navigation", { name: "Start menu" });
    for (const name of path) {
      await menu.getByRole("button", { name, exact: true }).click();
    }
  }

  async menu(window: string | RegExp, menu: string, entry: string) {
    const frame = this.window(window);
    await frame
      .getByRole("menubar")
      .getByRole("button", { name: menu, exact: true })
      .click();
    await frame.getByRole("menuitem", { name: entry }).click();
  }

  async drag(from: { x: number; y: number }, by: { x: number; y: number }) {
    await this.page.mouse.move(from.x, from.y);
    await this.page.mouse.down();
    await this.page.mouse.move(from.x + by.x, from.y + by.y, { steps: 5 });
    await this.page.mouse.up();
  }

  async box(name: string | RegExp) {
    const box = await this.window(name).boundingBox();
    if (!box) throw new Error(`The window ${name} is not visible`);
    return box;
  }
}

export const test = base.extend<{ desktop: Desktop; problems: string[] }>({
  problems: [
    async ({ page }, use) => {
      const problems: string[] = [];
      page.on("pageerror", (error) => problems.push(error.message));
      page.on("console", (message) => {
        if (message.type() === "error") problems.push(message.text());
      });
      await use(problems);
      expect(problems).toEqual([]);
    },
    { auto: true },
  ],
  desktop: async ({ page }, use) => {
    await page.route(
      /web\.archive\.org|bing\.com|live\.com|example\.com/,
      (route) =>
        route.fulfill({
          contentType: "text/html",
          body: `<h1>${route.request().url()}</h1>`,
        }),
    );
    // Only old.com was saved in 1998.
    await page.route("https://archive.org/wayback/available?**", (route) =>
      route.fulfill({
        headers: { "access-control-allow-origin": "*" },
        json: route.request().url().includes("old.com")
          ? { closest: { timestamp: "19980615101112" } }
          : {},
      }),
    );
    await page.goto("/");
    await expect(page.getByText("--:--")).toHaveCount(0);
    await use(new Desktop(page));
  },
});

export { expect };
