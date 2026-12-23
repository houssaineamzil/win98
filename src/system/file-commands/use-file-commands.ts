import { useCallback, useMemo, useState } from "react";
import { openFile, reportFileErrors, showMessage } from "@/system/dialogs";
import {
  type FileEntry,
  type FilePath,
  isSamePath,
  isSystemFolder,
  parentOf,
  RECYCLED,
  typeOf,
} from "@/system/files";
import type { WindowId } from "@/system/windows";
import { dateOf, deletionOf, sizeOf } from "./arrange";
import { emptyClipboard, useClipboard } from "./clipboard";
import { confirmDelete, emptyRecycleBin } from "./delete-forever";
import type { Undo } from "./file-actions";
import { loadActions } from "./load-actions";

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
  readonly remove: Command;
  readonly rename: Command;
  readonly showProperties: Command;
  readonly undo: Command;
  readonly cut: Command;
  readonly copy: Command;
  readonly paste: Command;
  readonly selectAll: Command;
  readonly invertSelection: Command;
}

type Selection = ReadonlySet<string>;

const nothing: Selection = new Set();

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
  const [undos, setUndos] = useState<readonly Undo[]>([]);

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

    const remember = (undo: Undo) => setUndos((all) => [...all, undo]);
    const createWith = (kind: "createFolder" | "createTextDocument") => () =>
      void attempt("New", async () => {
        const path = await (await loadActions())[kind](folder);
        setSelection(new Set([path]));
        setRenamingId(path);
      });

    const remove = async () => {
      if (!(await confirmDelete(ownerId, selected, isInBin))) return;
      const { deleteForever, recycle } = await loadActions();
      if (isInBin) await deleteForever(paths);
      else remember(await recycle(paths));
    };

    const restoring = (chosen: readonly FileEntry[]) =>
      isInBin && chosen.length > 0
        ? () =>
            void attempt("Restore", async () => {
              const { restore } = await loadActions();
              remember(await restore(chosen));
            })
        : undefined;

    const lastUndo = undos.at(-1);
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
              title: `${first.name} Properties`,
              message: [
                first.name,
                "",
                `Type: ${typeOf(first)}`,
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
            setUndos((all) => all.filter((undo) => undo !== lastUndo));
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
                remember(await paste(clipboard, folder));
              })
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
    undos,
    ownerId,
  ]);

  const finishRename = (id: string, name: string | null) => {
    setRenamingId(null);
    const entry = entries.find(({ path }) => path === id);
    if (!entry || name === null) return;
    void attempt("Error Renaming File", async () => {
      const { rename, undoRename } = await loadActions();
      const move = await rename(entry.path, name);
      onRenamed?.(move.from, move.to);
      setSelection(new Set([move.to]));
      setUndos((all) => [...all, undoRename(move)]);
    });
  };

  const open = (id: string) => {
    const entry = entries.find(({ path }) => path === id);
    if (!entry) return;
    // Deleted things have to be restored before they open.
    if (commands.isInBin) commands.showProperties?.();
    else if (entry.kind === "folder") onOpenFolder(entry.path);
    else openFile(ownerId, entry.path);
  };

  const reset = useCallback(() => {
    setSelection(new Set());
    setRenamingId(null);
  }, []);

  return {
    clipboard,
    commands,
    finishRename,
    open,
    renamingId,
    reset,
    selected,
    selection,
    setSelection,
  };
};
