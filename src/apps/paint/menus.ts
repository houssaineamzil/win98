import {
  command,
  type Menu,
  type MenuEntry,
  separator,
  submenu,
} from "@/shared/menu";
import type { PaintMenuEntry, PaintMenuItem, PaintMenus } from "./jspaint";

/** JS Paint's own additions, which Windows 98 didn't have. */
const additions = new Set([
  "Extras",
  "Fullscreen",
  "History",
  "Load From URL",
  "Manage Storage",
  "Upload To Imgur",
]);

const nameOf = (label: string): string => label.replace("&", "");

const isPartOfWindows = (entry: PaintMenuEntry): boolean =>
  entry === "MENU_DIVIDER" || !additions.has(nameOf(entry.label));

/** Lines only make sense between two entries. */
const withoutLooseLines = (
  entries: readonly PaintMenuEntry[],
): readonly PaintMenuEntry[] =>
  entries.filter((entry, index) => {
    if (entry !== "MENU_DIVIDER") return true;
    const next = entries[index + 1];
    return index > 0 && next !== undefined && next !== "MENU_DIVIDER";
  });

interface MenuOptions {
  /** Entries Windows handles itself, by name. `null` turns one off. */
  readonly replacements: ReadonlyMap<string, (() => void) | null>;
  /** Called before a command, so what it opens gets the keyboard. */
  readonly focusPage: () => void;
}

const isOn = ({ enabled = true }: PaintMenuItem): boolean =>
  typeof enabled === "function" ? enabled() : enabled;

const toEntry = (entry: PaintMenuEntry, options: MenuOptions): MenuEntry => {
  if (entry === "MENU_DIVIDER") return separator;
  const { label, description = "", checkbox } = entry;
  if (entry.submenu) {
    return submenu(label, toEntries(entry.submenu, options), { description });
  }
  const replacement = options.replacements.get(nameOf(label));
  const run =
    replacement === undefined
      ? (checkbox?.toggle ?? entry.action)
      : (replacement ?? undefined);
  return command(
    label,
    run &&
      (() => {
        options.focusPage();
        run();
      }),
    {
      description,
      disabled: !isOn(entry),
      mark: checkbox?.check?.() ? "check" : undefined,
      ...(entry.shortcutLabel && { shortcutLabel: entry.shortcutLabel }),
    },
  );
};

const toEntries = (
  entries: readonly PaintMenuEntry[],
  options: MenuOptions,
): readonly MenuEntry[] =>
  withoutLooseLines(entries.filter(isPartOfWindows)).map((entry) =>
    toEntry(entry, options),
  );

/** JS Paint's menus as they are right now, for Windows to draw. */
export const createPaintMenus = (
  menus: PaintMenus,
  options: MenuOptions,
): readonly Menu[] =>
  Object.entries(menus)
    .filter(([label]) => !additions.has(nameOf(label)))
    .map(([label, entries]) => ({
      label,
      entries: toEntries(entries, options),
    }));
