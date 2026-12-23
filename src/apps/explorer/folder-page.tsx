import { useEffect, useMemo } from "react";
import { iconFor } from "@/system/apps";
import { contextMenu } from "@/system/context-menu";
import {
  arrange,
  dateOf,
  deletionOf,
  type FileCommands,
  itemEntries,
  sizeOf,
  useFileCommands,
} from "@/system/file-commands";
import {
  type FileEntry,
  type FilePath,
  folderTitle,
  isSamePath,
  isSystemFolder,
  NETWORK,
  parentOf,
  RECYCLED,
  typeOf,
  useListing,
} from "@/system/files";
import { useIsActiveWindow, useWindowId } from "@/system/windows";
import {
  Icon,
  IconView,
  type IconViewItem,
  type ToolbarItem,
  Viewport,
} from "@/ui";
import styles from "./explorer.module.scss";
import { ExplorerFrame } from "./explorer-frame";
import { FolderPanel } from "./folder-panel";
import { folderEntries, folderViewEntries, nextViewMode } from "./menus";
import { historyTools } from "./tools";
import type { Browser } from "./use-browser";

const COLUMNS = ["Size", "Type", "Modified"];
const BIN_COLUMNS = ["Original Location", "Date Deleted", "Type", "Size"];

const binDetails = (entry: FileEntry): readonly string[] => {
  const { from, date } = deletionOf(entry);
  return [from, date, typeOf(entry), sizeOf(entry)];
};
const NOTHING: readonly FileEntry[] = [];

const createTools = (
  browser: Browser,
  parent: FilePath | null,
  commands: FileCommands,
): readonly ToolbarItem[] => [
  ...historyTools(browser),
  {
    label: "Up",
    picture: "up",
    onSelect: parent ? () => browser.visit(parent) : undefined,
  },
  "divider",
  { label: "Cut", picture: "cut", onSelect: commands.cut },
  { label: "Copy", picture: "copy", onSelect: commands.copy },
  { label: "Paste", picture: "paste", onSelect: commands.paste },
  "divider",
  { label: "Undo", picture: "undo", onSelect: commands.undo },
  "divider",
  { label: "Delete", picture: "delete", onSelect: commands.remove },
  {
    label: "Properties",
    picture: "properties",
    onSelect: commands.showProperties,
  },
  "divider",
  {
    label: "Views",
    picture: "views",
    onSelect: () =>
      browser.changeView({ mode: nextViewMode(browser.view.mode) }),
    arrow: { title: "Choose a view", entries: folderViewEntries(browser) },
  },
];

interface FolderPageProps {
  readonly browser: Browser;
  readonly folder: FilePath;
}

export const FolderPage = ({ browser, folder }: FolderPageProps) => {
  const windowId = useWindowId();
  const isActive = useIsActiveWindow(windowId);
  const { history, view, visit } = browser;
  const parent = parentOf(folder);
  const listing = useListing(folder);
  const listed = listing.status === "ready" ? listing.entries : NOTHING;
  const entries = useMemo(
    () => arrange(listed, view.order),
    [listed, view.order],
  );
  const {
    clipboard,
    commands,
    drop,
    finishRename,
    open,
    renamingId,
    reset,
    selected,
    selection,
    setSelection,
  } = useFileCommands({
    ownerId: windowId,
    folder,
    entries,
    onOpenFolder: visit,
  });

  // biome-ignore lint/correctness/useExhaustiveDependencies: starts over on every visit, even to the same folder.
  useEffect(reset, [reset, history.visit]);

  const items = useMemo<readonly IconViewItem[]>(
    () =>
      entries.map((entry) => ({
        id: entry.path,
        name: entry.name,
        icon: iconFor(entry),
        isFixed: isSystemFolder(entry.path),
        ...(entry.kind === "folder" &&
          !commands.isInBin && { dropTarget: entry.path }),
        isPale: clipboard.isCut && clipboard.paths.includes(entry.path),
        details: commands.isInBin
          ? binDetails(entry)
          : [sizeOf(entry), typeOf(entry), dateOf(entry)],
      })),
    [entries, clipboard, commands.isInBin],
  );
  const isOnThisComputer = ![NETWORK, RECYCLED].some((other) =>
    isSamePath(folder, other),
  );

  return (
    <ExplorerFrame
      browser={browser}
      tools={createTools(browser, parent, commands)}
      commands={commands}
      statusLeft={
        listing.status === "ready" &&
        (selected.length > 0
          ? `${selected.length} object(s) selected`
          : `${entries.length} object(s)`)
      }
      statusRight={
        isOnThisComputer && (
          <>
            <Icon size={16} name="computer_explorer-1" />
            My Computer
          </>
        )
      }
    >
      <Viewport
        className={styles.folder}
        onKeyDown={(event) => {
          if (event.key === "F2") commands.rename?.();
          if (event.key === "Backspace" && parent) visit(parent);
        }}
      >
        {view.webPage && (
          <FolderPanel
            folder={folder}
            selected={selected}
            commands={commands}
          />
        )}
        {listing.status === "failed" ? (
          <p className={styles.message}>{listing.message}</p>
        ) : (
          <IconView
            key={history.visit}
            label={folderTitle(folder)}
            mode={view.mode}
            items={items}
            columns={commands.isInBin ? BIN_COLUMNS : COLUMNS}
            selection={selection}
            onSelect={setSelection}
            onOpen={open}
            dropTarget={folder}
            onDrop={drop}
            onMenu={(event, id) =>
              contextMenu.open(
                event,
                id
                  ? itemEntries(commands, () => open(id))
                  : folderEntries(browser, commands),
              )
            }
            wantsFocus={isActive}
            renamingId={renamingId}
            onRename={finishRename}
          />
        )}
      </Viewport>
    </ExplorerFrame>
  );
};
