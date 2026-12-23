import { useCallback, useMemo } from "react";
import { explorer } from "@/apps";
import {
  command,
  findCommandByShortcut,
  type Menu,
  type MenuEntry,
} from "@/shared/menu";
import { iconFor } from "@/system/apps";
import { contextMenu } from "@/system/context-menu";
import { useDialogs } from "@/system/dialogs";
import {
  arrange,
  type FileCommands,
  itemEntries,
  type Order,
  useFileCommands,
} from "@/system/file-commands";
import { DESKTOP, type FileEntry, useListing } from "@/system/files";
import { activeWindowId, useWindows, windows } from "@/system/windows";
import { IconView, type IconViewItem } from "@/ui";
import {
  desktopEntries,
  desktopIconEntries,
} from "../context-menu/desktop-entries";
import styles from "./desktop.module.scss";
import {
  type DesktopItem,
  desktopItemIds,
  useDesktopItems,
} from "./desktop-items";
import { useIconLayout } from "./use-icon-layout";

const NOTHING: readonly FileEntry[] = [];

/** What a shortcut would be as a file, to arrange it between the others. */
const shortcutEntry = ({ name }: DesktopItem): FileEntry => ({
  path: `C:\\Windows\\Desktop\\${name}.lnk`,
  name: `${name}.lnk`,
  kind: "file",
  size: 1024,
  modifiedAt: 0,
});

/** Windows' own icons stay in front, whatever the order. */
const arrangeIcons = (
  desktopItems: readonly DesktopItem[],
  files: ReadonlyMap<FileEntry, IconViewItem>,
  order: Order | null,
): readonly IconViewItem[] => {
  if (!order) return [...desktopItems, ...files.values()];
  const icons = new Map(files);
  for (const item of desktopItems) {
    if (item.isShortcut) icons.set(shortcutEntry(item), item);
  }
  const byName = [...icons.keys()].sort((a, b) => a.name.localeCompare(b.name));
  return [
    ...desktopItems.filter(({ isShortcut }) => !isShortcut),
    ...arrange(byName, order).flatMap((entry) => icons.get(entry) ?? []),
  ];
};

/** The desktop has no menu bar, but it has the keys of a folder's menus. */
const keyMenu = (commands: FileCommands, onRefresh: () => void): Menu => {
  const entries: readonly MenuEntry[] = [
    command("Undo", commands.undo, { shortcut: "Ctrl+Z" }),
    command("Cut", commands.cut, { shortcut: "Ctrl+X" }),
    command("Copy", commands.copy, { shortcut: "Ctrl+C" }),
    command("Paste", commands.paste, { shortcut: "Ctrl+V" }),
    command("Select All", commands.selectAll, { shortcut: "Ctrl+A" }),
    command("Delete", commands.remove, { shortcut: "Del" }),
    command("Rename", commands.rename, { shortcut: "F2" }),
    command("Refresh", onRefresh, { shortcut: "F5" }),
  ];
  return { label: "Desktop", entries };
};

/** Programs, Windows' own folders, and what people keep on the desktop. */
export const DesktopIcons = () => {
  const desktopItems = useDesktopItems();
  const listing = useListing(DESKTOP);
  const listed = listing.status === "ready" ? listing.entries : NOTHING;
  const entries = useMemo(() => arrange(listed, "name"), [listed]);
  const hasNoWindow = useWindows((state) => activeWindowId(state) === null);
  const hasNoDialog = useDialogs(({ dialogs }) =>
    dialogs.every(({ ownerId }) => ownerId),
  );
  const {
    clipboard,
    commands,
    drop,
    finishRename,
    open,
    renamingId,
    reset,
    selection,
    setSelection,
  } = useFileCommands({
    ownerId: null,
    folder: DESKTOP,
    entries,
    fixedIds: desktopItemIds,
    onOpenFolder: (folder) => explorer.launch({ address: folder }),
    onRenamed: (from, to) => layout.keepPlace(from, to),
  });

  const files = useMemo(
    () =>
      new Map(
        entries.map((entry) => [
          entry,
          {
            id: entry.path,
            name: entry.name,
            icon: iconFor(entry),
            ...(entry.kind === "folder" && { dropTarget: entry.path }),
            isPale: clipboard.isCut && clipboard.paths.includes(entry.path),
          },
        ]),
      ),
    [entries, clipboard],
  );
  const itemsBy = useCallback(
    (order: Order | null) => arrangeIcons(desktopItems, files, order),
    [desktopItems, files],
  );
  const layout = useIconLayout({
    itemsBy,
    isComplete: listing.status === "ready",
  });

  const openItem = (id: string) => {
    const item = desktopItems.find((other) => other.id === id);
    if (item) item.open();
    else open(id);
  };

  return (
    <div
      role="presentation"
      className={styles.icons}
      onMouseDown={windows.activateDesktop}
      onKeyDown={(event) => {
        const pressed = findCommandByShortcut(
          [keyMenu(commands, reset)],
          event,
        );
        if (!pressed) return;
        event.preventDefault();
        pressed.onSelect?.();
      }}
    >
      <IconView
        label="Desktop"
        mode="desktop"
        items={layout.items}
        places={layout.places}
        dropTarget={DESKTOP}
        onDrop={(dropped) => {
          if (dropped.target === DESKTOP && !dropped.isCopy) {
            layout.move(dropped);
          } else drop(dropped);
        }}
        selection={selection}
        onSelect={setSelection}
        onOpen={openItem}
        onMenu={(event, id) => {
          const item = desktopItems.find((other) => other.id === id);
          const showItem = () => id && openItem(id);
          contextMenu.open(
            event,
            item
              ? desktopIconEntries(item, showItem)
              : id
                ? itemEntries(commands, showItem)
                : desktopEntries({
                    commands,
                    layout,
                    onRefresh: reset,
                  }),
          );
        }}
        wantsFocus={hasNoWindow && hasNoDialog}
        renamingId={renamingId}
        onRename={finishRename}
      />
    </div>
  );
};
