import type { Page } from "@playwright/test";
import { expect, test } from "./desktop";

const run = async (page: Page, ...lines: string[]) => {
  for (const line of lines) {
    await page.keyboard.type(line);
    await page.keyboard.press("Enter");
  }
};

test("works with the same files as the other programs", async ({
  desktop,
  page,
}) => {
  await page.getByTitle("MS-DOS Prompt", { exact: true }).dblclick();
  const prompt = desktop.window("MS-DOS Prompt");
  const screen = prompt.getByRole("log");
  await expect(screen).toContainText("C:\\>");

  await run(page, "cd My Documents", "echo hello > note.txt", "type note.txt");
  await expect(screen).toContainText("\nhello\n");
  await run(page, "cls");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowUp");
  await expect(screen).toHaveText("C:\\My Documents>type note.txt", {
    useInnerText: true,
  });
  await page.keyboard.press("Control+c");
  await expect(screen).toContainText("^C");

  await run(page, "notepad note.txt");
  await expect(desktop.window("note.txt - Notepad")).toBeVisible();
  await expect(desktop.text).toHaveValue(/hello/);

  await desktop.taskbar.getByRole("button", { name: "MS-DOS Prompt" }).click();
  await run(page, "exit");
  await expect(prompt).toHaveCount(0);
});

test("starts from the Start menu, and asks before it deletes", async ({
  desktop,
  page,
}) => {
  await desktop.start("Programs", "MS-DOS Prompt");
  const screen = desktop.window("MS-DOS Prompt").getByRole("log");
  await expect(screen).toContainText("C:\\>");
  await run(page, "md test", "cd test", "echo 1 > a", "del *.*");
  await expect(screen).toContainText("Are you sure (Y/N)?");
  await run(page, "y", "dir");
  await expect(screen).toContainText("0 file(s)");
});
