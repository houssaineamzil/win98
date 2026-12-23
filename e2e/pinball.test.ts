import type { Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const APP = /Pinball/;

const start = async (desktop: Desktop) => {
  await desktop.open("Pinball");
  const loading = desktop.window(APP).getByRole("status", { name: "Loading" });
  await expect(loading).toHaveCount(0, { timeout: 15_000 });
};

const savedSettings = (page: Page): Promise<string> =>
  page.evaluate(
    () =>
      new Promise<string>((resolve, reject) => {
        const opening = indexedDB.open("win98");
        opening.onerror = () => reject(opening.error);
        opening.onsuccess = () => {
          const disk = opening.result;
          const reading: IDBRequest<{ Settings?: string } | undefined> = disk
            .transaction("registry")
            .objectStore("registry")
            .get("pinball");
          reading.onsuccess = () => {
            disk.close();
            resolve(reading.result?.Settings ?? "");
          };
          reading.onerror = () => reject(reading.error);
        };
      }),
  );

test("plays from its menus, and remembers the options", async ({
  desktop,
  page,
}) => {
  test.slow();
  await start(desktop);
  const pinball = desktop.window(APP);
  const choose = async (...path: string[]) => {
    const [menu = "", ...entries] = path;
    await pinball.getByRole("button", { name: menu, exact: true }).click();
    for (const name of entries) {
      await pinball
        .getByRole("menuitem", { name })
        .or(pinball.getByRole("menuitemcheckbox", { name }))
        .click();
    }
  };
  await choose("Options", "Select Players", "3 Players");
  await choose("Options", "Music");
  await expect
    .poll(() => savedSettings(page))
    .toMatch(/Music=0[\s\S]*Players=3/);

  // A high score, as it's kept when a game ends.
  await page.evaluate(
    (settings) => {
      const opening = indexedDB.open("win98");
      return new Promise<void>((resolve) => {
        opening.onsuccess = () => {
          const change = opening.result.transaction("registry", "readwrite");
          change.objectStore("registry").put(
            {
              Settings: settings
                .replace("0.Name=\n0.Score=-999", "0.Name=AB\n0.Score=5000")
                .replace(
                  /Verification=(-?\d+)/,
                  (_, sum: string) =>
                    `Verification=${Number(sum) + 5999 + 65 + 66}`,
                ),
            },
            "pinball",
          );
          change.oncomplete = () => {
            opening.result.close();
            resolve();
          };
        };
      });
    },
    await savedSettings(page),
  );
  await page.reload();
  await start(desktop);
  // It took the score, or it would have cleared them all.
  await choose("Options", "Sounds");
  await expect
    .poll(() => savedSettings(page))
    .toMatch(/Sounds=0[\s\S]*Players=3[\s\S]*0\.Name=AB\n0\.Score=5000/);
  await pinball.getByRole("button", { name: "Options", exact: true }).click();
  for (const name of ["Sounds", "Music"]) {
    await expect(pinball.getByRole("menuitem", { name })).toBeVisible();
  }
});

test("runs only once", async ({ desktop, page }) => {
  await start(desktop);
  await desktop
    .window(APP)
    .getByRole("button", { name: "Minimize", exact: true })
    .click();
  await page.getByTitle("Pinball", { exact: true }).dblclick();
  await expect(desktop.window(APP)).toHaveCount(1);
  await expect(desktop.window(APP)).toBeVisible();
});
