import { command, type Menu, separator, submenu } from "@/shared/menu";
import { showMessage } from "@/system/dialogs";
import { type WindowId, windows } from "@/system/windows";
import type { MenuPath, PinballGame, PinballKey } from "./page";
import type { PinballOptions } from "./settings";

/** Places in the game's own menus. */
const GAME = [26, 9] as const;
const OPTIONS = [80, 9] as const;
const places = {
  launch: [GAME, [60, 51]],
  highScores: [GAME, [60, 89]],
  demo: [GAME, [60, 106]],
} as const satisfies Readonly<Record<string, MenuPath>>;
const playersPlace = (count: number): MenuPath => [
  OPTIONS,
  [110, 34],
  [260, 17 + count * 17],
];

export const createPinballMenus = (
  windowId: WindowId,
  /** `null` until it has started. */
  game: PinballGame | null,
  options: PinballOptions,
): readonly Menu[] => {
  const key = (label: string, name: PinballKey, isOn = false) =>
    command(label, game === null ? undefined : () => void game.press(name), {
      shortcutLabel: name,
      mark: isOn ? "check" : undefined,
    });
  const choose = (path: MenuPath) =>
    game === null ? undefined : () => void game.choose(path);
  const { hasSounds, hasMusic, players } = options;

  return [
    {
      label: "&Game",
      entries: [
        key("&New Game", "F2"),
        command("&Launch Ball", choose(places.launch)),
        key("&Pause/Resume Game", "F3"),
        separator,
        command("&High Scores...", choose(places.highScores)),
        command("&Demo", choose(places.demo)),
        command("E&xit", () => void windows.requestClose(windowId)),
      ],
    },
    {
      label: "&Options",
      entries: [
        command("&Full Screen", undefined, { shortcutLabel: "F4" }),
        submenu(
          "&Select Players",
          [1, 2, 3, 4].map((count) =>
            command(
              `&${count} Player${count > 1 ? "s" : ""}`,
              choose(playersPlace(count)),
              { mark: count === players ? "bullet" : undefined },
            ),
          ),
        ),
        separator,
        key("S&ounds", "F5", hasSounds),
        key("&Music", "F6", hasMusic),
        separator,
        key("&Player Controls...", "F8"),
      ],
    },
    {
      label: "&Help",
      entries: [
        command("&Help Topics"),
        separator,
        command(
          "&About Pinball",
          () =>
            void showMessage(windowId, {
              title: "About Pinball",
              message:
                "3D Pinball for Windows - Space Cadet\nCreated for Microsoft by Maxis\nMade to run here by Andrey Muzychenko and Alula",
              icon: "information",
              buttons: ["ok"],
              dismissButton: "ok",
            }).then(() => game?.focus()),
        ),
      ],
    },
  ];
};
