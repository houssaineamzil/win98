import type { Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const control = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });
const slider = (page: Page) => page.getByRole("slider");
const secondsAt = async (page: Page, name: string): Promise<number> =>
  Number.parseFloat(
    (await page.getByRole("timer", { name }).innerText()).replace(
      /[^\d.]/g,
      "",
    ),
  );

const record = async (page: Page, milliseconds: number) => {
  await control(page, "Record").click();
  await expect(control(page, "Stop")).toBeEnabled();
  await page.waitForTimeout(milliseconds);
  await control(page, "Stop").click();
  await expect(control(page, "Record")).toBeEnabled();
};

const effect = (desktop: Desktop, name: string) =>
  desktop.menu(/Sound Recorder/, "Effects", name);
const edit = (desktop: Desktop, name: string) =>
  desktop.menu(/Sound Recorder/, "Edit", name);

const hasWave = (page: Page) =>
  page
    .getByRole("img", { name: "Wave" })
    .evaluate((canvas: HTMLCanvasElement) => {
      const data = canvas
        .getContext("2d")
        ?.getImageData(0, 0, canvas.width, 4).data;
      // Green near the top, not only the line in the middle.
      return data?.some((value, index) => index % 4 === 1 && value > 0);
    });

test.use({
  permissions: ["microphone"],
  launchOptions: {
    args: [
      "--use-fake-ui-for-media-stream",
      // Beeps once a second.
      "--use-fake-device-for-media-stream",
    ],
  },
});

test("a recording is still there after a refresh", async ({
  desktop,
  page,
}) => {
  await desktop.open("Sound Recorder", /Sound Recorder/);
  await expect(control(page, "Play")).toBeDisabled();
  await record(page, 1300);
  const length = await secondsAt(page, "Length");
  expect(length).toBeGreaterThan(0.8);
  expect(length).toBeLessThan(2.5);

  await page.keyboard.press("Control+s");
  await expect(desktop.dialog("Save As")).toContainText("My Documents");
  await page.getByLabel("File name:").fill("hello");
  await page.keyboard.press("Enter");
  await expect(desktop.window("hello.wav - Sound Recorder")).toBeVisible();

  await page.reload();
  await page.getByTitle("My Documents", { exact: true }).dblclick();
  await desktop
    .window("My Documents")
    .getByTitle("hello.wav", { exact: true })
    .dblclick();
  await expect(desktop.window("hello.wav - Sound Recorder")).toBeVisible();
  await expect.poll(() => secondsAt(page, "Length")).toBeCloseTo(length, 1);
  await expect(control(page, "Seek To Start")).toBeDisabled();

  // Emptied, then the same file dropped on it.
  await desktop.menu("Sound Recorder", "File", "New");
  await expect(control(page, "Play")).toBeDisabled();
  const recorder = await desktop.box(/Sound Recorder/);
  await desktop.drag(
    { x: recorder.x + 60, y: recorder.y + 12 },
    { x: 900 - recorder.x, y: 420 - recorder.y },
  );
  await desktop.taskbar.getByRole("button", { name: "My Documents" }).click();
  const file = await desktop
    .window("My Documents")
    .getByTitle("hello.wav", { exact: true })
    .boundingBox();
  if (!file) throw new Error("The file isn't visible");
  await desktop.drag(
    { x: file.x + 20, y: file.y + 20 },
    { x: 1060 - file.x, y: 540 - file.y },
  );
  await expect(desktop.window("hello.wav - Sound Recorder")).toBeVisible();
  await expect.poll(() => secondsAt(page, "Length")).toBeCloseTo(length, 1);

  await control(page, "Play").click();
  await expect(control(page, "Stop")).toBeEnabled();
  // It plays to the end, and stops by itself.
  await expect(control(page, "Play")).toBeEnabled();
  expect(await secondsAt(page, "Position")).toBeCloseTo(length, 1);
});

test("sounds can be cut, pasted and changed", async ({ desktop, page }) => {
  await desktop.open("Sound Recorder", /Sound Recorder/);
  await record(page, 1300);
  const length = await secondsAt(page, "Length");
  const expectLength = (seconds: number) =>
    expect.poll(() => secondsAt(page, "Length")).toBeCloseTo(seconds, 1);

  await effect(desktop, "Increase Speed");
  await expectLength(length / 2);
  await effect(desktop, "Decrease Speed");
  await expectLength(length);
  await edit(desktop, "Copy");
  await edit(desktop, "Paste Insert");
  await expectLength(length * 2);
  await edit(desktop, "Paste Mix");
  await effect(desktop, "Add Echo");
  await effect(desktop, "Reverse");
  await effect(desktop, "Increase Volume");

  const box = await slider(page).boundingBox();
  if (!box) throw new Error("No slider");
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect.poll(() => secondsAt(page, "Position")).toBeCloseTo(length, 0);
  await edit(desktop, "Delete Before Current Position");
  await expect.poll(() => secondsAt(page, "Position")).toBe(0);
  const rest = await secondsAt(page, "Length");
  expect(rest).toBeGreaterThan(length * 0.8);
  expect(rest).toBeLessThan(length * 1.2);
  await edit(desktop, "Delete After Current Position");
  await expectLength(0);
  await expect(control(page, "Play")).toBeDisabled();
});

test("closing while recording keeps what was recorded", async ({
  desktop,
  page,
}) => {
  await desktop.open("Sound Recorder", /Sound Recorder/);
  await control(page, "Record").click();
  await expect(control(page, "Stop")).toBeEnabled();
  // The wave shows what the microphone hears.
  // Beeps once a second, so looking once a second could miss them all.
  await expect.poll(() => hasWave(page), { intervals: [130] }).toBe(true);
  await desktop
    .window(/Sound Recorder/)
    .getByRole("button", { name: "Close", exact: true })
    .click();
  const question = desktop.dialog("Sound Recorder");
  await expect(question).toContainText("Do you want to save these changes?");
  expect(await secondsAt(page, "Length")).toBeGreaterThan(0);
  await question.getByRole("button", { name: "No" }).click();
  await expect(desktop.window(/Sound Recorder/)).toHaveCount(0);
});

test("without a microphone, it says so", async ({ desktop, page }) => {
  await desktop.open("Sound Recorder", /Sound Recorder/);
  await page.evaluate(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("No microphone", "NotFoundError"));
  });
  await control(page, "Record").click();
  const problem = desktop.dialog("Sound Recorder");
  await expect(problem).toContainText("can't use a microphone");
  await problem.getByRole("button", { name: "OK" }).click();
  await expect(control(page, "Record")).toBeEnabled();
});

test("a file that isn't sound is refused", async ({ desktop, page }) => {
  await desktop.open("Notepad");
  await desktop.text.fill("not a sound");
  await page.keyboard.press("Control+s");
  await page.getByLabel("File name:").fill("fake.wav");
  await page.keyboard.press("Enter");
  await expect(desktop.dialog("Save As")).toHaveCount(0);
  await page.getByTitle("My Documents", { exact: true }).dblclick();
  await desktop
    .window("My Documents")
    .getByTitle(/^fake\.wav/)
    .dblclick();
  await expect(desktop.dialog("Sound Recorder")).toContainText(
    "is not a sound that Sound Recorder can open",
  );
});
