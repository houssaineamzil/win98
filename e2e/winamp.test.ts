import { readFileSync } from "node:fs";
import { expect, test } from "./desktop";

const APP = /Winamp$/;

test("plays, and works as one window with the others", async ({
  desktop,
  page,
}) => {
  await page.getByTitle("Winamp", { exact: true }).dblclick();
  const winamp = desktop.window(APP);
  await expect(winamp.locator("#main-window")).toBeVisible();
  await winamp.locator("#play").click();
  await expect(winamp.locator("#main-window")).toHaveClass(/play/);
  await expect(
    desktop.taskbar.getByRole("button", { name: /Llama Whippin' Intro/ }),
  ).toBeVisible();

  // Beside its windows, the desktop is still there.
  await page.getByTitle("Notepad", { exact: true }).dblclick();
  await expect(desktop.window(/Notepad/)).toBeVisible();

  await desktop.taskbar.getByRole("button", { name: APP }).click();
  await winamp.locator("#minimize").click();
  await expect(winamp).toBeHidden();
  // Starting it again brings back the one that runs.
  await page.getByTitle("Winamp", { exact: true }).dblclick();
  await expect(winamp).toHaveCount(1);
  await expect(winamp.locator("#main-window")).toBeVisible();
  await winamp.locator("#close").click();
  await expect(winamp).toHaveCount(0);
});

test("opens music from the disk", async ({ desktop, page }) => {
  const music = readFileSync("public/programs/winamp/llama.mp3");
  await page.evaluate(
    ({ bytes }) =>
      new Promise<void>((resolve, reject) => {
        const opening = indexedDB.open("win98");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const disk = opening.result;
          const change = disk.transaction(["entries", "contents"], "readwrite");
          const path = "C:\\My Documents\\song.mp3";
          change.objectStore("entries").put({
            key: path.toLowerCase(),
            parentKey: "c:\\my documents",
            path,
            name: "song.mp3",
            kind: "file",
            size: bytes.length,
            modifiedAt: 0,
          });
          change
            .objectStore("contents")
            .put(Uint8Array.from(bytes), path.toLowerCase());
          change.oncomplete = () => {
            disk.close();
            resolve();
          };
          change.onerror = () => reject(change.error);
        };
      }),
    { bytes: [...music] },
  );
  await page.getByTitle("My Documents", { exact: true }).dblclick();
  await desktop
    .window("My Documents")
    .getByTitle("song.mp3", { exact: true })
    .dblclick();
  const winamp = desktop.window(APP);
  await expect(winamp.locator("#main-window")).toHaveClass(/play/);
  await expect(winamp.locator(".playlist-tracks")).toContainText("1.");
  await expect(winamp.locator(".playlist-tracks")).not.toContainText("2.");

  // Dropping it on the open player starts it again.
  await winamp.locator("#stop").click();
  await expect(winamp.locator("#main-window")).not.toHaveClass(/play/);
  // The player lies over the file.
  const documents = await desktop.box("My Documents");
  await desktop.drag(
    { x: documents.x + 100, y: documents.y + 12 },
    { x: 420, y: 60 },
  );
  const player = await winamp.locator("#main-window").boundingBox();
  const song = await desktop
    .window("My Documents")
    .getByTitle("song.mp3", { exact: true })
    .boundingBox();
  if (!player || !song) throw new Error("Not visible");
  await desktop.drag(
    { x: song.x + 20, y: song.y + 20 },
    { x: player.x + 60 - song.x, y: player.y + 40 - song.y },
  );
  await expect(winamp.locator("#main-window")).toHaveClass(/play/);
});
