import { command, type Menu, separator } from "@/shared/menu";
import { showMessage } from "@/system/dialogs";
import { type WindowId, windows } from "@/system/windows";
import type { Rules, Speed } from "./game";

interface MenuState extends Rules {
  readonly hasSound: boolean;
  readonly isPaused: boolean;
}

interface MenuActions {
  readonly startNew: () => void;
  /** Left out while there is nothing to pause. */
  readonly togglePause: (() => void) | undefined;
  readonly chooseRules: (rules: Partial<Rules>) => void;
  readonly toggleSound: () => void;
}

const speeds: readonly (readonly [Speed, string])[] = [
  ["slow", "&Slow"],
  ["normal", "&Normal"],
  ["fast", "&Fast"],
];

const tell = (windowId: WindowId, title: string, message: string) => () =>
  void showMessage(windowId, {
    title,
    message,
    icon: "information",
    buttons: ["ok"],
    dismissButton: "ok",
  });

const HOW_TO_PLAY = [
  "Steer with the arrow keys, or W, A, S and D.",
  "Eat the apples. Each one makes you longer, and a little faster.",
  "Don't run into yourself or the walls.",
  "Press P to pause.",
].join("\n");

export const createSnakeMenus = (
  windowId: WindowId,
  { speed, hasWalls, hasSound, isPaused }: MenuState,
  actions: MenuActions,
): readonly Menu[] => [
  {
    label: "&Game",
    entries: [
      command("Ne&w", actions.startNew, { shortcut: "F2" }),
      command("&Pause", actions.togglePause, {
        shortcut: "F3",
        mark: isPaused ? "check" : undefined,
      }),
      separator,
      ...speeds.map(([name, label]) =>
        command(label, () => actions.chooseRules({ speed: name }), {
          mark: name === speed ? "bullet" : undefined,
        }),
      ),
      separator,
      command("Wa&lls", () => actions.chooseRules({ hasWalls: !hasWalls }), {
        mark: hasWalls ? "check" : undefined,
      }),
      command("S&ound", actions.toggleSound, {
        mark: hasSound ? "check" : undefined,
      }),
      separator,
      command("E&xit", () => void windows.requestClose(windowId)),
    ],
  },
  {
    label: "&Help",
    entries: [
      command("&How to Play", tell(windowId, "How to Play", HOW_TO_PLAY)),
      separator,
      command(
        "&About Snake",
        tell(windowId, "About Snake", "Snake\nfor Windows 98"),
      ),
    ],
  },
];
