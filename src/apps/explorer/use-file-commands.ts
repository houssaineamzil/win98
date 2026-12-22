import { useCallback, useMemo, useState } from "react";
import { openPath } from "@/system/apps";
import { showError, showMessage } from "@/system/dialogs";
import {
  type FileEntry,
  FileError,
  type FilePath,
  isSamePath,
  isSystemFolder,
  parentOf,
  RECYCLED,
} from "@/system/files";
import { useWindowId } from "@/system/windows";
import type { Selection } from "@/ui";
import { dateOf, sizeOf, typeOf } from "./arrange";
import { emptyClipboard, useClipboard } from "./clipboard";
import {
  createFolder,
  createTextDocument,
  deleteForever,
  paste,
  recycle,
  rename,
  type Undo,
  undoRename,
} from "./file-actions";

type Command = (() => void) | undefined;

/** A command is missing when it can't be used right now. */
export interface FileCommands {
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

interface FileCommandOptions {
  readonly folder: FilePath;
  readonly entries: readonly FileEntry[];
  readonly onOpenFolder: (folder: FilePath) => void;
}

const countOf = (entries: readonly FileEntry[]): string =>
  entries.length === 1
    ? `'${entries[0]?.name}'`
    : `these ${entries.length} items`;

/** Everything one can do with the files in a folder window. */
export const useFileCommands = ({
  folder,
  entries,
  onOpenFolder,
}: FileCommandOptions) => {
  const windowId = useWindowId();
  const clipboard = useClipboard();
  const [selection, setSelection] = useState<Selection>(new Set());
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [undos, setUndos] = useState<readonly Undo[]>([]);

  const selected = useMemo(
    () => entries.filter(({ path }) => selection.has(path)),
    [entries, selection],
  );

  const attempt = useCallback(
    async (title: string, work: () => Promise<void>) => {
      try {
        await work();
      } catch (error) {
        if (!(error instanceof FileError)) throw error;
        await showError(windowId, title, error.message);
      }
    },
    [windowId],
  );

  const commands = useMemo<FileCommands>(() => {
    const paths = selected.map(({ path }) => path);
    const isMovable = paths.length > 0 && !paths.some(isSystemFolder);
    const [first] = selected;
    const isInBin = isSamePath(folder, RECYCLED);

    const remember = (undo: Undo) => setUndos((all) => [...all, undo]);
    const createWith =
      (create: (folder: FilePath) => Promise<FilePath>) => () =>
        void attempt("New", async () => {
          const path = await create(folder);
          setSelection(new Set([path]));
          setRenamingId(path);
        });

    const remove = async () => {
      const answer = await showMessage(windowId, {
        title:
          selected.length === 1
            ? "Confirm File Delete"
            : "Confirm Multiple File Delete",
        message: isInBin
          ? `Are you sure you want to delete ${countOf(selected)}?`
          : `Are you sure you want to send ${countOf(selected)} to the Recycle Bin?`,
        icon: isInBin ? "warning" : "question",
        buttons: ["yes", "no"],
        dismissButton: "no",
      });
      if (answer === "no") return;
      if (isInBin) await deleteForever(paths);
      else remember(await recycle(paths));
    };

    const lastUndo = undos.at(-1);
    return {
      newFolder: createWith(createFolder),
      newTextDocument: createWith(createTextDocument),
      remove: isMovable
        ? () => void attempt("Error Deleting File", remove)
        : undefined,
      rename: isMovable && first ? () => setRenamingId(first.path) : undefined,
      showProperties: first
        ? () =>
            void showMessage(windowId, {
              title: `${first.name} Properties`,
              message: [
                first.name,
                "",
                `Type: ${typeOf(first)}`,
                `Location: ${parentOf(first.path) ?? first.path}`,
                ...(first.kind === "file" ? [`Size: ${sizeOf(first)}`] : []),
                `Modified: ${dateOf(first)}`,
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
      copy: first
        ? () => useClipboard.setState({ paths, isCut: false })
        : undefined,
      paste:
        clipboard.paths.length > 0
          ? () =>
              void attempt("Paste", async () => {
                // Cut files can only be pasted once.
                if (clipboard.isCut) useClipboard.setState(emptyClipboard);
                remember(await paste(clipboard, folder));
              })
          : undefined,
      selectAll: () => setSelection(new Set(entries.map(({ path }) => path))),
      invertSelection: () =>
        setSelection(
          new Set(
            entries
              .map(({ path }) => path)
              .filter((path) => !selection.has(path)),
          ),
        ),
    };
  }, [
    attempt,
    clipboard,
    entries,
    folder,
    selected,
    selection,
    undos,
    windowId,
  ]);

  const finishRename = (id: string, name: string | null) => {
    setRenamingId(null);
    const entry = entries.find(({ path }) => path === id);
    if (!entry || name === null) return;
    void attempt("Error Renaming File", async () => {
      const move = await rename(entry.path, name);
      setSelection(new Set([move.to]));
      setUndos((all) => [...all, undoRename(move)]);
    });
  };

  const open = (id: string) => {
    const entry = entries.find(({ path }) => path === id);
    if (!entry) return;
    if (entry.kind === "folder") onOpenFolder(entry.path);
    else if (!openPath(entry.path)) {
      void showError(
        windowId,
        entry.name,
        "There is no program on this computer that can open this file yet.",
      );
    }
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
