import { useCallback, useMemo, useState } from "react";
import type { Point } from "@/shared/geometry";
import { findApp, openApp } from "@/system/apps";
import {
  openFile,
  openShortcut,
  reportFileErrors,
  showMessage,
} from "@/system/dialogs";
import {
  DESKTOP,
  DOCUMENTS,
  type FileEntry,
  type FilePath,
  isFilePath,
  isSamePath,
  isSystemFolder,
  joinPath,
  nameOf,
  parentOf,
  RECYCLED,
  type ShortcutTarget,
  titleOf,
  typeOf,
} from "@/system/files";
import type { WindowId } from "@/system/windows";
import { dateOf, deletionOf, sizeOf } from "./arrange";
import { emptyClipboard, useClipboard } from "./clipboard";
import { confirmDelete, emptyRecycleBin } from "./delete-forever";
import { filesIn, openDropped } from "./drop-target";
import { useDropped } from "./dropped";
import { loadActions, loadShortcuts } from "./load-actions";
import type { NewShortcut } from "./shortcuts";
import { rememberUndo, takeUndo, useUndos } from "./undos";

type Command = (() => void) | undefined;

/** A command is missing when it can't be used right now. */
export interface FileCommands {
  /** The Recycle Bin has other commands than a folder. */
  readonly isInBin: boolean;
  /** Puts what is selected back where it was. */
  readonly restore: Command;
  readonly restoreAll: Command;
  readonly emptyBin: Command;
  readonly newFolder: Command;
  readonly newTextDocument: Command;
  readonly newShortcut: Command;
  /** Next to what is selected. */
  readonly createShortcut: Command;
  readonly sendToDesktop: Command;
  readonly sendToDocuments: Command;
  readonly remove: Command;
  readonly rename: Command;
  readonly showProperties: Command;
  readonly undo: Command;
  readonly cut: Command;
  readonly copy: Command;
  readonly paste: Command;
  readonly pasteShortcut: Command;
  readonly selectAll: Command;
  readonly invertSelection: Command;
}

export interface FileDrop {
  readonly ids: readonly string[];
  readonly target: string;
  readonly isCopy: boolean;
  readonly places: ReadonlyMap<string, Point>;
}

type Selection = ReadonlySet<string>;

const nothing: Selection = new Set();

const targetName = (target: ShortcutTarget): string =>
  target.kind === "program"
    ? (findApp(target.id)?.name ?? target.id)
    : target.path;

interface FileCommandOptions {
  /** The window that shows the files, or `null` for the desktop. */
  readonly ownerId: WindowId | null;
  readonly folder: FilePath;
  readonly entries: readonly FileEntry[];
  /** Shown between the files, but always there. They can only be opened. */
  readonly fixedIds?: Selection;
  readonly onOpenFolder: (folder: FilePath) => void;
  readonly onRenamed?: (from: FilePath, to: FilePath) => void;
}

/** Everything one can do with the files in a folder. */
export const useFileCommands = ({
  ownerId,
  folder,
  entries,
  fixedIds = nothing,
  onOpenFolder,
  onRenamed,
}: FileCommandOptions) => {
  const clipboard = useClipboard();
  const [selection, setSelection] = useState<Selection>(new Set());
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const lastUndo = useUndos(({ undos }) => undos.at(-1));

  const selected = useMemo(
    () =>
      // Doing something with only a part of the selection would surprise.
      [...selection].some((id) => fixedIds.has(id))
        ? []
        : entries.filter(({ path }) => selection.has(path)),
    [entries, fixedIds, selection],
  );

  const attempt = useCallback(
    async (title: string, work: () => Promise<void>) => {
      await reportFileErrors(ownerId, title, work);
    },
    [ownerId],
  );

  const commands = useMemo<FileCommands>(() => {
    const paths = selected.map(({ path }) => path);
    const isMovable = paths.length > 0 && !paths.some(isSystemFolder);
    const [first] = selected;
    const isInBin = isSamePath(folder, RECYCLED);

    const createWith = (kind: "createFolder" | "createTextDocument") => () =>
      void attempt("New", async () => {
        const path = await (await loadActions())[kind](folder);
        setSelection(new Set([path]));
        setRenamingId(path);
      });

    /** Shows them selected, when they are made here. */
    const makeShortcuts = (
      make: () => ReturnType<typeof createAll>,
      place: FilePath,
    ) =>
      void attempt("Create Shortcut", async () => {
        const { paths: created, undo } = await make();
        rememberUndo(undo);
        if (place === folder) setSelection(new Set(created));
      });
    const createAll = async (place: FilePath) => {
      const { createShortcuts, shortcutTo } = await loadShortcuts();
      return createShortcuts(selected.map(shortcutTo), place);
    };
    const createIn = (place: FilePath): Command =>
      first && !isInBin
        ? () => makeShortcuts(() => createAll(place), place)
        : undefined;

    const remove = async () => {
      if (!(await confirmDelete(ownerId, selected, isInBin))) return;
      const { deleteForever, recycle } = await loadActions();
      if (isInBin) await deleteForever(paths);
      else rememberUndo(await recycle(paths));
    };

    const restoring = (chosen: readonly FileEntry[]) =>
      isInBin && chosen.length > 0
        ? () =>
            void attempt("Restore", async () => {
              const { restore } = await loadActions();
              rememberUndo(await restore(chosen));
            })
        : undefined;

    return {
      isInBin,
      restore: restoring(selected),
      restoreAll: restoring(entries),
      emptyBin:
        isInBin && entries.length > 0
          ? () => void emptyRecycleBin(ownerId)
          : undefined,
      newFolder: isInBin ? undefined : createWith("createFolder"),
      newTextDocument: isInBin ? undefined : createWith("createTextDocument"),
      newShortcut: isInBin
        ? undefined
        : () => void openApp("create-shortcut", folder),
      createShortcut: createIn(folder),
      sendToDesktop: createIn(DESKTOP),
      sendToDocuments:
        isMovable && !isInBin && !isSamePath(folder, DOCUMENTS)
          ? () =>
              void attempt("Error Moving File", async () => {
                const { paste } = await loadActions();
                rememberUndo(await paste({ paths, isCut: true }, DOCUMENTS));
              })
          : undefined,
      remove: isMovable
        ? () => void attempt("Error Deleting File", remove)
        : undefined,
      rename:
        isMovable && first && !isInBin
          ? () => setRenamingId(first.path)
          : undefined,
      showProperties: first
        ? () =>
            void showMessage(ownerId, {
              title: `${titleOf(first)} Properties`,
              message: [
                titleOf(first),
                "",
                `Type: ${typeOf(first)}`,
                ...(first.target
                  ? [`Target: ${targetName(first.target)}`]
                  : []),
                `Location: ${parentOf(first.path) ?? first.path}`,
                ...(first.kind === "file" ? [`Size: ${sizeOf(first)}`] : []),
                `Modified: ${dateOf(first)}`,
                ...(first.deleted
                  ? [
                      `Origin: ${deletionOf(first).from}`,
                      `Deleted: ${deletionOf(first).date}`,
                    ]
                  : []),
              ].join("\n"),
              icon: "information",
              buttons: ["ok"],
              dismissButton: "ok",
            })
        : undefined,
      undo: lastUndo
        ? () => {
            takeUndo(lastUndo);
            void attempt("Undo", lastUndo);
          }
        : undefined,
      cut: isMovable
        ? () => useClipboard.setState({ paths, isCut: true })
        : undefined,
      copy:
        first && !isInBin
          ? () => useClipboard.setState({ paths, isCut: false })
          : undefined,
      paste:
        clipboard.paths.length > 0 && (clipboard.isCut || !isInBin)
          ? () =>
              void attempt("Paste", async () => {
                const { paste } = await loadActions();
                // Cut files can only be pasted once.
                if (clipboard.isCut) useClipboard.setState(emptyClipboard);
                rememberUndo(await paste(clipboard, folder));
              })
          : undefined,
      pasteShortcut:
        clipboard.paths.length > 0 && !isInBin
          ? () =>
              makeShortcuts(async () => {
                const { pasteShortcuts } = await loadShortcuts();
                return pasteShortcuts(clipboard.paths, folder);
              }, folder)
          : undefined,
      selectAll: () =>
        setSelection(
          new Set([...fixedIds, ...entries.map(({ path }) => path)]),
        ),
      invertSelection: () =>
        setSelection(
          new Set(
            [...fixedIds, ...entries.map(({ path }) => path)].filter(
              (id) => !selection.has(id),
            ),
          ),
        ),
    };
  }, [
    attempt,
    clipboard,
    entries,
    fixedIds,
    folder,
    selected,
    selection,
    lastUndo,
    ownerId,
  ]);

  const finishRename = (id: string, name: string | null) => {
    setRenamingId(null);
    const entry = entries.find(({ path }) => path === id);
    if (!entry || name === null) return;
    void attempt("Error Renaming File", async () => {
      const { rename, undoRename } = await loadActions();
      const move = await rename(entry, name);
      onRenamed?.(move.from, move.to);
      setSelection(new Set([move.to]));
      rememberUndo(undoRename(move));
    });
  };

  const entriesOf = (ids: Selection) =>
    entries.filter(({ path }) => ids.has(path));

  /** Programs only open files, and nothing from the Recycle Bin. */
  const canDrop = (ids: Selection, target: string): boolean =>
    isFilePath(target) ||
    (!commands.isInBin && filesIn(entriesOf(ids)).length > 0);

  /** Moves or copies dragged files into a folder, or opens them. */
  const drop = ({ ids, target, isCopy, places }: FileDrop) => {
    const chosen = new Set(ids);
    if (!canDrop(chosen, target)) return;
    const dropped = entriesOf(chosen);
    if (!isFilePath(target)) {
      openDropped(target, filesIn(dropped));
      return;
    }
    const paths = dropped.map(({ path }) => path);
    const isElsewhere = !isSamePath(target, folder);
    // Nothing is copied out of the Recycle Bin, or into it.
    const isCut = !isCopy || commands.isInBin || isSamePath(target, RECYCLED);
    if (paths.length === 0 || (isCut && !isElsewhere)) return;
    if (paths.some(isSystemFolder)) return;
    void attempt(
      isCut ? "Error Moving File" : "Error Copying File",
      async () => {
        const { paste } = await loadActions();
        if (isElsewhere) {
          useDropped.setState({
            places: new Map(
              paths.flatMap((path) => {
                const at = places.get(path);
                return at
                  ? [[joinPath(target, nameOf(path)), at] as const]
                  : [];
              }),
            ),
          });
        }
        rememberUndo(await paste({ paths, isCut }, target));
      },
    );
  };

  const open = (id: string) => {
    const entry = entries.find(({ path }) => path === id);
    if (!entry) return;
    // Deleted things have to be restored before they open.
    if (commands.isInBin) commands.showProperties?.();
    else if (entry.kind === "folder") onOpenFolder(entry.path);
    else if (entry.target) {
      void openShortcut(ownerId, entry.target, onOpenFolder);
    } else openFile(ownerId, entry.path);
  };

  /** For what is on the desktop without being a file. */
  const createShortcutTo = (shortcut: NewShortcut) =>
    void attempt("Create Shortcut", async () => {
      const { createShortcuts } = await loadShortcuts();
      const { paths, undo } = await createShortcuts([shortcut], folder);
      rememberUndo(undo);
      setSelection(new Set(paths));
    });

  const reset = useCallback(() => {
    setSelection(new Set());
    setRenamingId(null);
  }, []);

  return {
    clipboard,
    canDrop,
    commands,
    createShortcutTo,
    drop,
    finishRename,
    open,
    renamingId,
    reset,
    selected,
    selection,
    setSelection,
  };
};
