import type { IconName } from "./icon-name";

export type Shortcut =
  | `Ctrl+${Uppercase<string>}`
  | `Alt+${"Left Arrow" | "Right Arrow" | "Up Arrow" | "Home"}`
  | `F${number}`
  | "Del";

export interface MenuCommand {
  readonly kind: "command";
  /** Put `&` before the letter to underline: `"Save &As..."`. */
  readonly label: string;
  /** Without an action the entry is shown disabled. */
  readonly onSelect?: () => void;
  /** Shown beside the label, and works while the window has focus. */
  readonly shortcut?: Shortcut;
  /** The browser already handles this shortcut (copy, paste...): only show it. */
  readonly isNativeShortcut?: boolean;
  /** Only shown: the program itself listens for it. */
  readonly shortcutLabel?: string;
  readonly disabled?: boolean;
  /** Draws a checkmark, or a bullet for one choice out of several. */
  readonly mark?: "check" | "bullet" | undefined;
  /** A small picture on the left. */
  readonly icon?: IconName;
  /** What a double-click does, drawn bold in right-click menus. */
  readonly isDefault?: boolean;
  /** Shown in the status bar while the mouse is on the entry. */
  readonly description?: string;
}

export interface MenuSeparator {
  readonly kind: "separator";
}

export interface Submenu {
  readonly kind: "submenu";
  readonly label: string;
  readonly entries: readonly MenuEntry[];
  readonly description?: string;
}

export type MenuEntry = MenuCommand | MenuSeparator | Submenu;

export interface Menu {
  readonly label: string;
  readonly entries: readonly MenuEntry[];
}

export const separator: MenuSeparator = { kind: "separator" };

export const command = (
  label: string,
  onSelect?: () => void,
  options: Omit<MenuCommand, "kind" | "label" | "onSelect"> = {},
): MenuCommand => ({
  kind: "command",
  label,
  ...options,
  ...(onSelect && { onSelect }),
});

export const submenu = (
  label: string,
  entries: readonly MenuEntry[],
  options: Pick<Submenu, "description"> = {},
): Submenu => ({ kind: "submenu", label, entries, ...options });

export const isEnabled = (entry: MenuCommand): boolean =>
  entry.onSelect !== undefined && !entry.disabled;

export interface LabelParts {
  readonly before: string;
  readonly accessKey: string;
  readonly after: string;
}

export const splitLabel = (label: string): LabelParts => {
  const marker = label.indexOf("&");
  if (marker < 0) return { before: label, accessKey: "", after: "" };
  return {
    before: label.slice(0, marker),
    accessKey: label.slice(marker + 1, marker + 2),
    after: label.slice(marker + 2),
  };
};

type KeyPress = Pick<
  KeyboardEvent,
  "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey"
>;

/** How the browser names a key, and how menus write it. */
const keyNames = new Map([
  ["Delete", "DEL"],
  ["ArrowLeft", "LEFT ARROW"],
  ["ArrowRight", "RIGHT ARROW"],
  ["ArrowUp", "UP ARROW"],
]);

const matchesShortcut = (shortcut: Shortcut, press: KeyPress): boolean => {
  if (press.shiftKey) return false;
  const modifiers = [
    (press.ctrlKey || press.metaKey) && "CTRL+",
    press.altKey && "ALT+",
  ].filter(Boolean);
  const key = keyNames.get(press.key) ?? press.key.toUpperCase();
  return shortcut.toUpperCase() === modifiers.join("") + key;
};

/** Every command, including the ones inside submenus. */
const commandsIn = (entries: readonly MenuEntry[]): readonly MenuCommand[] =>
  entries.flatMap((entry) => {
    if (entry.kind === "submenu") return commandsIn(entry.entries);
    return entry.kind === "command" ? [entry] : [];
  });

export const findCommandByShortcut = (
  menus: readonly Menu[],
  press: KeyPress,
): MenuCommand | undefined =>
  menus
    .flatMap((menu) => commandsIn(menu.entries))
    .find(
      (entry) =>
        entry.shortcut !== undefined &&
        !entry.isNativeShortcut &&
        isEnabled(entry) &&
        matchesShortcut(entry.shortcut, press),
    );
