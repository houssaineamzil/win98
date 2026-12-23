import {
  calculator,
  explorer,
  flowerBox,
  internetExplorer,
  minesweeper,
  msDosPrompt,
  notepad,
  pacman,
  paint,
  pinball,
  pipes,
  skiFree,
  snake,
  solitaire,
  soundRecorder,
  winamp,
} from "@/apps";
import { folderIcon, type InstalledApp } from "@/system/apps";
import { programTarget } from "@/system/file-commands";
import {
  DOCUMENTS,
  type FilePath,
  folderTitle,
  NETWORK,
  PICTURES,
  RECYCLED,
  type ShortcutTarget,
  useListing,
} from "@/system/files";
import type { WindowId } from "@/system/windows";
import type { IconViewItem } from "@/ui";

export interface DesktopItem extends IconViewItem {
  readonly open: () => WindowId | null;
  /** What a shortcut to it opens. */
  readonly target: ShortcutTarget;
}

const app = (
  { id, name, icon, open, documentTypes }: InstalledApp,
  options: Pick<IconViewItem, "isShortcut"> = {},
): DesktopItem => ({
  id,
  name,
  icon,
  open,
  target: { kind: "program", id },
  isFixed: true,
  ...(documentTypes.length > 0 && { dropTarget: programTarget(id) }),
  ...options,
});

const folder = (path: FilePath, isFull = false): DesktopItem => {
  const name = folderTitle(path);
  const icon = folderIcon(path, isFull);
  return {
    id: path,
    isFixed: true,
    dropTarget: path,
    target: { kind: "folder", path },
    name,
    icon,
    open: () => explorer.launch({ address: path }, { title: name, icon }),
  };
};

/** In the order of the reference. Programs join as they are built. */
const desktopItems: readonly DesktopItem[] = [
  app(explorer),
  folder(DOCUMENTS),
  folder(NETWORK),
  folder(RECYCLED),
  folder(PICTURES),
  app(internetExplorer),
  app(paint, { isShortcut: true }),
  app(minesweeper, { isShortcut: true }),
  app(soundRecorder, { isShortcut: true }),
  app(solitaire, { isShortcut: true }),
  app(notepad, { isShortcut: true }),
  app(winamp, { isShortcut: true }),
  app(pipes, { isShortcut: true }),
  app(flowerBox, { isShortcut: true }),
  app(msDosPrompt, { isShortcut: true }),
  app(calculator, { isShortcut: true }),
  app(pinball, { isShortcut: true }),
  app(pacman, { isShortcut: true }),
  app(snake, { isShortcut: true }),
  app(skiFree, { isShortcut: true }),
];

export const desktopItemIds: ReadonlySet<string> = new Set(
  desktopItems.map(({ id }) => id),
);

const itemsWithFullBin = desktopItems.map((item) =>
  item.id === RECYCLED ? folder(RECYCLED, true) : item,
);

/** What is always on the desktop. The Recycle Bin shows if it's empty. */
export const useDesktopItems = (): readonly DesktopItem[] => {
  const bin = useListing(RECYCLED);
  return bin.status === "ready" && bin.entries.length > 0
    ? itemsWithFullBin
    : desktopItems;
};
