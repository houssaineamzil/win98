export type Shortcut = `Ctrl+${Uppercase<string>}` | `F${number}` | "Del";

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
  readonly disabled?: boolean;
}

export interface MenuSeparator {
  readonly kind: "separator";
}

export type MenuEntry = MenuCommand | MenuSeparator;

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

const matchesShortcut = (shortcut: Shortcut, press: KeyPress): boolean => {
  if (press.altKey || press.shiftKey) return false;
  const hasCtrl = press.ctrlKey || press.metaKey;
  const key = press.key === "Delete" ? "DEL" : press.key.toUpperCase();
  return shortcut.toUpperCase() === (hasCtrl ? `CTRL+${key}` : key);
};

export const findCommandByShortcut = (
  menus: readonly Menu[],
  press: KeyPress,
): MenuCommand | undefined =>
  menus
    .flatMap((menu) => menu.entries)
    .filter((entry) => entry.kind === "command")
    .find(
      (entry) =>
        entry.shortcut !== undefined &&
        !entry.isNativeShortcut &&
        isEnabled(entry) &&
        matchesShortcut(entry.shortcut, press),
    );
