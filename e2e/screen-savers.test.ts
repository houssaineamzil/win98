import { expect, test } from "./desktop";

for (const name of ["3D Pipes", "3D Flower Box"]) {
  test(`${name} fills the screen until someone is back`, async ({
    desktop,
    page,
  }) => {
    await desktop.open("Notepad");
    await desktop.text.fill("draft");
    const icon = page.getByTitle(name, { exact: true });
    const screen = page.getByRole("application", { name: "Screen saver" });

    await icon.dblclick();
    await expect(screen).toBeVisible();
    await expect(
      page.getByTitle("3D Pipes").or(page.getByLabel("3D Flower Box")).last(),
    ).toBeVisible();
    // The key only ends it, and doesn't reach a program.
    await page.keyboard.press("a");
    await expect(screen).toHaveCount(0);
    await expect(desktop.text).toHaveValue("draft");

    await icon.dblclick();
    await expect(screen).toBeVisible();
    await page.mouse.move(400, 400);
    await page.mouse.move(405, 400);
    await expect(screen).toBeVisible();
    await page.mouse.move(500, 400);
    await expect(screen).toHaveCount(0);
  });
}
