import type { Locator, Page } from "@playwright/test";
import { type Desktop, expect, test } from "./desktop";

const RANKS = ["A", ..."23456789", "10", "J", "Q", "K"];
const card = (name: string) =>
  "CDHS".indexOf(name.slice(-1)) * 13 + RANKS.indexOf(name.slice(0, -1));

const FIRST_OF_COLUMN = [0, 1, 3, 6, 10, 15, 21];

/**
 * Deals these cards. `tops` are the open cards of the columns, `stock` the
 * first cards of the deck. The rest follows in order.
 */
const openWith = async (
  desktop: Desktop,
  tops: readonly string[],
  stock: readonly string[] = [],
) => {
  const wanted = new Map<number, number>();
  tops.forEach((name, column) => {
    wanted.set((FIRST_OF_COLUMN[column] ?? 0) + column, card(name));
  });
  stock.forEach((name, index) => {
    wanted.set(28 + index, card(name));
  });
  const rest = Array.from({ length: 52 }, (_, id) => id).filter(
    (id) => ![...wanted.values()].includes(id),
  );
  const deck = Array.from(
    { length: 52 },
    (_, place) => wanted.get(place) ?? rest.shift() ?? 0,
  );
  await openWithDeck(desktop, deck);
};

/** Loads the dice so that shuffling gives exactly this deck. */
const openWithDeck = async (desktop: Desktop, deck: readonly number[]) => {
  const left = Array.from({ length: 52 }, (_, id) => id);
  const dice = deck.map((id) => {
    const place = left.indexOf(id);
    const roll = (place + 0.5) / left.length;
    left.splice(place, 1);
    return roll;
  });
  await desktop.page.evaluate((rolls) => {
    let next = 0;
    Math.random = () => {
      next += 1;
      return rolls[(next - 1) % rolls.length] ?? 0;
    };
  }, dice);
  await desktop.open("Solitaire");
  await expect(desktop.page.locator("[data-card]")).toHaveCount(28);
};

const cardOn = (page: Page, name: string) =>
  page.locator(`[data-card="${name}"]`);
const pile = (page: Page, name: string) =>
  page.locator(`[data-pile="${name}"]`);
const deckOf = (page: Page) =>
  page.getByRole("button", { name: "Deck", exact: true });
const score = (page: Page) => page.getByRole("status", { name: "Score" });

const centerOf = async (locator: Locator) => {
  const box = await locator.boundingBox();
  if (!box) throw new Error("Not visible");
  return { x: box.x + box.width / 2, y: box.y + 10 };
};

const dragTo = async (desktop: Desktop, from: Locator, to: Locator) => {
  const start = await centerOf(from);
  const end = await centerOf(to);
  await desktop.drag(start, { x: end.x - start.x, y: end.y - start.y });
};

const chooseOption = async (desktop: Desktop, ...labels: string[]) => {
  await desktop.menu("Solitaire", "Game", "Options...");
  const dialog = desktop.dialog("Options");
  for (const label of labels) {
    await dialog.getByLabel(label, { exact: true }).click();
  }
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toHaveCount(0);
};

const EASY = ["9S", "10D", "AC", "KH", "8H", "5S", "2C"];

test("cards move together, only where they fit", async ({ desktop, page }) => {
  await openWith(desktop, EASY);
  await dragTo(desktop, cardOn(page, "9 of spades"), pile(page, "column-3"));
  await expect(pile(page, "column-0").locator("[data-card]")).toHaveCount(1);

  await dragTo(
    desktop,
    cardOn(page, "8 of hearts"),
    cardOn(page, "9 of spades"),
  );
  await dragTo(
    desktop,
    cardOn(page, "9 of spades"),
    cardOn(page, "10 of diamonds"),
  );
  await expect(pile(page, "column-0").locator("[data-card]")).toHaveCount(0);
  await expect(pile(page, "column-1").locator("[data-card]")).toHaveCount(4);

  // Only a king goes on an empty place.
  await dragTo(desktop, cardOn(page, "5 of spades"), pile(page, "column-0"));
  await expect(pile(page, "column-0").locator("[data-card]")).toHaveCount(0);
  await dragTo(desktop, cardOn(page, "king of hearts"), pile(page, "column-0"));
  await expect(pile(page, "column-0").locator("[data-card]")).toHaveCount(1);
});

test("double-click and right-click send cards home", async ({
  desktop,
  page,
}) => {
  await openWith(desktop, EASY);
  await cardOn(page, "ace of clubs").dblclick();
  await expect(
    pile(page, "foundation-0").locator('[data-card="ace of clubs"]'),
  ).toBeVisible();
  await expect(score(page)).toContainText("Score: 10");

  await desktop.menu("Solitaire", "Game", "Undo");
  await expect(
    pile(page, "column-2").locator('[data-card="ace of clubs"]'),
  ).toBeVisible();
  await expect(score(page)).toContainText("Score: 0");

  await pile(page, "column-0").click({ button: "right" });
  await expect(
    pile(page, "foundation-0").locator('[data-card="2 of clubs"]'),
  ).toBeVisible();
  await expect(score(page)).toContainText("Score: 20");

  // Turning a card over can't be undone.
  await pile(page, "column-2").locator("[data-card]").last().click();
  await expect(score(page)).toContainText("Score: 25");
  await page.getByRole("button", { name: "Game", exact: true }).click();
  await expect(page.getByRole("menuitem", { name: "Undo" })).toBeDisabled();
});

test("the deck gives three cards, and starts over", async ({
  desktop,
  page,
}) => {
  await openWith(desktop, EASY, ["3D", "4D", "4H"]);
  await deckOf(page).click();
  await expect(pile(page, "waste").locator("[data-card]")).toHaveCount(3);
  await dragTo(
    desktop,
    cardOn(page, "4 of hearts"),
    cardOn(page, "5 of spades"),
  );
  await expect(pile(page, "waste").locator("[data-card]")).toHaveCount(2);
  await expect(
    pile(page, "column-5").locator('[data-card="4 of hearts"]'),
  ).toBeVisible();
  for (let count = 0; count < 7; count += 1) await deckOf(page).click();
  await expect(deckOf(page)).toHaveAttribute("data-count", "0");
  await deckOf(page).click();
  await expect(deckOf(page)).toHaveAttribute("data-count", "23");
});

test("options and the card back are remembered", async ({ desktop, page }) => {
  await desktop.open("Solitaire");
  await chooseOption(desktop, "Vegas", "Draw One", "Outline dragging");
  await expect(score(page)).toContainText("Score: -$52");
  await desktop.menu("Solitaire", "Game", "Deck...");
  await desktop.dialog("Select Card Back").getByLabel("Robot").click();
  await page.keyboard.press("Enter");
  const back = page.locator('[data-card="face down"]').first();
  await expect(back).toHaveCSS("background-position", "-213px -384px");

  await page.reload();
  await desktop.open("Solitaire");
  await expect(score(page)).toContainText("Score: -$52");
  await expect(back).toHaveCSS("background-position", "-213px -384px");
  await deckOf(page).click();
  await expect(deckOf(page)).toHaveAttribute("data-count", "23");

  await chooseOption(desktop, "Keep score");
  await desktop.menu("Solitaire", "Game", "Deal");
  await expect(score(page)).toContainText("Score: -$104");

  await chooseOption(desktop, "Status bar");
  await expect(score(page)).toHaveCount(0);
});

test("outline dragging moves the cards when they are dropped", async ({
  desktop,
  page,
}) => {
  await openWith(desktop, EASY);
  await chooseOption(desktop, "Outline dragging");
  const start = await centerOf(cardOn(page, "9 of spades"));
  const end = await centerOf(cardOn(page, "10 of diamonds"));
  const before = await cardOn(page, "9 of spades").boundingBox();
  await page.mouse.move(start.x, start.y);
  await page.mouse.down();
  await page.mouse.move(end.x, end.y);
  expect(await cardOn(page, "9 of spades").boundingBox()).toEqual(before);
  await page.mouse.up();
  await expect(pile(page, "column-1").locator("[data-card]")).toHaveCount(3);
});

test("the clock starts with the first move", async ({ desktop, page }) => {
  await page.clock.install();
  await openWith(desktop, EASY);
  await page.clock.runFor(3000);
  await expect(score(page)).toContainText("Time: 0");
  await cardOn(page, "ace of clubs").dblclick();
  await page.clock.runFor(10_000);
  await expect(score(page)).toContainText("Time: 10");
  await expect(score(page)).toContainText("Score: 8");
});

test("winning ends with flying cards and a new game", async ({
  desktop,
  page,
}) => {
  await desktop.open("Solitaire");
  await chooseOption(desktop, "Draw One");
  await desktop
    .window("Solitaire")
    .getByRole("button", { name: "Close", exact: true })
    .click();

  // Low cards on top of the columns, layer by layer. High ones in the deck.
  const byRank = Array.from(
    { length: 52 },
    (_, place) => (place % 4) * 13 + Math.floor(place / 4),
  );
  const deck: number[] = [];
  let next = 0;
  for (let layer = 0; layer < 7; layer += 1) {
    for (let column = layer; column < 7; column += 1) {
      const place = (FIRST_OF_COLUMN[column] ?? 0) + column - layer;
      deck[place] = byRank[next] ?? 0;
      next += 1;
    }
  }
  await openWithDeck(desktop, [...deck, ...byRank.slice(28)]);

  const sendHome = () => pile(page, "foundation-3").click({ button: "right" });
  for (let layer = 0; layer < 7; layer += 1) {
    await sendHome();
    for (let column = layer + 1; column < 7; column += 1) {
      await pile(page, `column-${column}`)
        .locator("[data-card]")
        .last()
        .click();
    }
  }
  for (let count = 0; count < 23; count += 1) {
    await deckOf(page).click();
    await sendHome();
  }
  const canvas = page.getByLabel("You won");
  await expect(canvas).toHaveCount(0);
  await deckOf(page).click();
  await sendHome();
  await expect(canvas).toBeFocused();
  const isDrawn = () =>
    canvas.evaluate((element: HTMLCanvasElement) =>
      element
        .getContext("2d")
        ?.getImageData(0, 0, element.width, element.height)
        .data.some((value) => value > 0),
    );
  await expect.poll(isDrawn).toBe(true);

  await page.keyboard.press("Space");
  const question = desktop.dialog("Solitaire");
  await expect(question).toContainText("Do you want to deal again?");
  await question.getByRole("button", { name: "Yes" }).click();
  await expect(canvas).toHaveCount(0);
  await expect(deckOf(page)).toHaveAttribute("data-count", "24");
});
