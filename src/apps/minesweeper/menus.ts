import { command, type Menu, separator } from "@/shared/menu";
import { showMessage } from "@/system/dialogs";
import { type WindowId, windows } from "@/system/windows";
import type { LevelName } from "./levels";

interface MenuState {
  readonly levelName: LevelName;
  readonly hasQuestionMarks: boolean;
  readonly hasColor: boolean;
}

interface MenuActions {
  readonly startNew: () => void;
  readonly chooseLevel: (level: LevelName) => void;
  readonly toggleQuestionMarks: () => void;
  readonly toggleColor: () => void;
  readonly showBestTimes: () => void;
}

const levels: readonly (readonly [LevelName, string])[] = [
  ["beginner", "&Beginner"],
  ["intermediate", "&Intermediate"],
  ["expert", "&Expert"],
  ["custom", "&Custom..."],
];

const showAbout = (windowId: WindowId) =>
  void showMessage(windowId, {
    title: "About Minesweeper",
    message: "Minesweeper\nby Robert Donner and Curt Johnson",
    icon: "information",
    buttons: ["ok"],
    dismissButton: "ok",
  });

export const createMinesweeperMenus = (
  windowId: WindowId,
  { levelName, hasQuestionMarks, hasColor }: MenuState,
  actions: MenuActions,
): readonly Menu[] => [
  {
    label: "&Game",
    entries: [
      command("&New", actions.startNew, { shortcut: "F2" }),
      separator,
      ...levels.map(([level, label]) =>
        command(label, () => actions.chooseLevel(level), {
          mark: level === levelName ? "check" : undefined,
        }),
      ),
      separator,
      command("&Marks (?)", actions.toggleQuestionMarks, {
        mark: hasQuestionMarks ? "check" : undefined,
      }),
      command("Co&lor", actions.toggleColor, {
        mark: hasColor ? "check" : undefined,
      }),
      separator,
      command("Best &Times...", actions.showBestTimes),
      separator,
      command("E&xit", () => void windows.requestClose(windowId)),
    ],
  },
  {
    label: "&Help",
    entries: [
      command("&Help Topics"),
      separator,
      command("&About Minesweeper", () => showAbout(windowId)),
    ],
  },
];
