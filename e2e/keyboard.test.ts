import type { Page } from "@playwright/test";
import { expect, test } from "./desktop";

/** Presses keys, and tells which of them the browser would have used. */
const leaked = async (page: Page, keys: readonly string[]) => {
  const found: string[] = [];
  for (const key of keys) {
    // Added now, so it runs after every other listener.
    const isStopped = page.evaluate(
      () =>
        new Promise<boolean>((resolve) => {
          const listen = (event: KeyboardEvent) => {
            if (["Control", "Alt", "Shift"].includes(event.key)) return;
            window.removeEventListener("keydown", listen);
            resolve(event.defaultPrevented);
            event.preventDefault();
          };
          window.addEventListener("keydown", listen);
          document.documentElement.dataset.ready = "yes";
        }),
    );
    await page.waitForSelector("html[data-ready]");
    await page.keyboard.press(key);
    if (!(await isStopped)) found.push(key);
    await page.evaluate(() => delete document.documentElement.dataset.ready);
  }
  return found;
};

const browserKeys = [
  "Control+s",
  "Control+o",
  "Control+p",
  "Control+f",
  "Control+d",
  "Control+h",
  "Control+u",
  "Control+r",
  "F1",
  "F3",
  "F5",
  "Alt+ArrowLeft",
  "Alt+d",
];

test.beforeEach(async ({ desktop, page }) => {
  // The code for the keys is downloaded after the desktop shows.
  await expect.poll(async () => (await leaked(page, ["F1"])).length).toBe(0);
  await expect(desktop.taskbar).toBeVisible();
});

test("the browser gets none of its shortcuts", async ({ desktop, page }) => {
  expect(await leaked(page, browserKeys)).toEqual([]);
  await desktop.open("Minesweeper");
  expect(await leaked(page, browserKeys)).toEqual([]);
  // These have to keep working.
  const native = ["Control+c", "Control+v", "Control+0", "F12"];
  expect(await leaked(page, native)).toEqual(native);
});

test("Alt and F10 open menus, and the text gets the keyboard back", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  const menus = desktop.window("Notepad").getByRole("menubar");
  await desktop.text.fill("a/b");
  await page.keyboard.press("Alt+e");
  await expect(menus.getByRole("menuitem", { name: "Undo" })).toBeVisible();
  // Also highlighted, not only focused.
  await expect(menus.getByRole("menuitem", { name: "Undo" })).toHaveCSS(
    "background-color",
    "rgb(0, 0, 128)",
  );
  await page.keyboard.press("ArrowLeft");
  const first = menus.getByRole("menuitem", { name: "New" });
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(menus.getByRole("menuitem", { name: "Open" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menus.getByRole("menu")).toHaveCount(0);
  await expect(desktop.text).toBeFocused();

  for (const key of ["F10", "Alt"]) {
    await page.keyboard.press(key);
    await expect(menus.getByRole("button", { name: "File" })).toBeFocused();
    await page.keyboard.press(key);
    await expect(desktop.text).toBeFocused();
  }
  // Opens File, then runs Save.
  await page.keyboard.press("Alt+f");
  await page.keyboard.press("s");
  await expect(page.getByRole("dialog", { name: /Save/ })).toBeVisible();
});

test("submenus open and close with the arrows", async ({ desktop, page }) => {
  await desktop.open("My Documents");
  const menus = desktop.window("My Documents").getByRole("menubar");
  await page.keyboard.press("Alt+f");
  const opener = menus.getByRole("menuitem", { name: "New", exact: true });
  await expect(opener).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(menus.getByRole("menuitem", { name: "Window" })).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(opener).toBeFocused();
  await expect(menus.getByRole("menu")).toHaveCount(1);
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("f");
  await expect(page.getByRole("textbox", { name: "New name" })).toBeFocused();
});

test("Alt+F4 closes, and Ctrl+Esc opens the Start menu", async ({
  desktop,
  page,
}) => {
  await desktop.open("Calculator");
  await page.keyboard.press("Alt+F4");
  await expect(desktop.window("Calculator")).toHaveCount(0);
  const start = page.getByRole("navigation", { name: "Start menu" });
  await page.keyboard.press("Control+Escape");
  await expect(start).toBeVisible();
  await page.keyboard.press("Control+Escape");
  await expect(start).toHaveCount(0);
});

test("Paint passes its keys on, except typing", async ({ desktop, page }) => {
  await desktop.open("Paint");
  const frame = page.frameLocator('iframe[title="Paint"]');
  await expect(frame.locator(".main-canvas")).toBeVisible();
  await page.locator('iframe[title="Paint"]').focus();
  await page.keyboard.press("Alt+f");
  const menus = desktop.window("Paint").getByRole("menubar");
  await expect(menus.getByRole("menuitem", { name: "New" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menus.getByRole("menu")).toHaveCount(0);
  const results = await frame.locator("body").evaluate((body) => {
    const input = document.createElement("textarea");
    body.append(input);
    const isStopped = (target: Element, init: KeyboardEventInit) =>
      !target.dispatchEvent(
        new KeyboardEvent("keydown", {
          ...init,
          bubbles: true,
          cancelable: true,
        }),
      );
    const stopped = {
      slashInText: isStopped(input, { key: "/", code: "Slash" }),
      reload: isStopped(body, { key: "F5", code: "F5" }),
      print: isStopped(body, { key: "h", code: "KeyH", ctrlKey: true }),
    };
    input.remove();
    return stopped;
  });
  expect(results).toEqual({ slashInText: false, reload: true, print: true });
});

test("full screen asks for every key, and gives them back", async ({
  desktop,
  page,
}) => {
  await page.evaluate(() => {
    const calls = document.documentElement.dataset;
    Object.defineProperty(navigator, "keyboard", {
      value: {
        lock: async () => {
          calls.keys = "locked";
        },
        unlock: () => {
          calls.keys = "free";
        },
      },
    });
  });
  const root = page.locator("html");
  await desktop.taskbar.getByRole("button", { name: "Full Screen" }).click();
  const leave = desktop.taskbar.getByRole("button", {
    name: "Exit Full Screen",
  });
  await expect(leave).toBeVisible();
  await expect(root).toHaveAttribute("data-keys", "locked");
  const start = page.getByRole("navigation", { name: "Start menu" });
  await page.keyboard.press("Meta");
  await expect(start).toBeVisible();
  await page.keyboard.press("Meta");
  await page.keyboard.press("F11");
  await expect(leave).toHaveCount(0);
  await expect(root).toHaveAttribute("data-keys", "free");
  // In a tab, the Windows key belongs to the computer.
  await page.keyboard.press("Meta");
  await expect(start).toHaveCount(0);
});

test("the Start menu works with the arrows and letters", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  await page.keyboard.press("Control+Escape");
  const start = page.getByRole("navigation", { name: "Start menu" });
  const item = (name: string) =>
    start.getByRole("button", { name, exact: true });
  await expect(start).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("p");
  await expect(item("Accessories")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(item("Programs")).toBeFocused();
  await expect(item("Accessories")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(start).toHaveCount(0);
  await expect(desktop.text).toBeFocused();
  await expect(desktop.text).toHaveValue("");

  await page.keyboard.press("Control+Escape");
  await expect(start).toBeVisible();
  for (const key of ["p", "ArrowRight", "c"]) await page.keyboard.press(key);
  await expect(desktop.window("Calculator")).toBeVisible();
});

test("right-click menus work with the arrows and letters", async ({
  desktop,
  page,
}) => {
  await desktop.open("Notepad");
  await desktop.text.fill("hello");
  await desktop.text.click({ button: "right" });
  const entry = (name: string) => page.getByRole("menuitem", { name });
  await page.keyboard.press("ArrowUp");
  await expect(entry("Select All")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("menu")).toHaveCount(0);
  await expect(desktop.text).toBeFocused();
  await page.keyboard.type("bye");
  await expect(desktop.text).toHaveValue("bye");

  await page.mouse.click(1200, 650, { button: "right" });
  await page.keyboard.press("w");
  await expect(entry("Folder")).toBeFocused();
  await page.keyboard.press("f");
  await expect(page.getByRole("textbox", { name: "New name" })).toBeFocused();
});
