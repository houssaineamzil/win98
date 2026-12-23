import {
  cleanName,
  type FileEntry,
  FileError,
  type FilePath,
  files,
  freePath,
  joinPath,
  SHORTCUT_ENDING,
  type ShortcutTarget,
  shortcutText,
  titleOf,
} from "@/system/files";
import { recycle, type Undo } from "./file-actions";

/** Leaves room for the words around it. */
const LONGEST_TITLE = 200;

export interface NewShortcut {
  readonly target: ShortcutTarget;
  /** The name of what it opens. */
  readonly title: string;
}

/** A shortcut to a shortcut goes straight to what that one opens. */
export const shortcutTo = (entry: FileEntry): NewShortcut => ({
  target: entry.target ?? { kind: entry.kind, path: entry.path },
  title: entry.target
    ? titleOf(entry).replace(/^Shortcut (?:\(\d+\) )?to /, "")
    : entry.name,
});

const shortcutName = (title: string) => (attempt: number) =>
  `Shortcut ${attempt === 1 ? "" : `(${attempt}) `}to ${title}${SHORTCUT_ENDING}`;

const undoCreating =
  (paths: readonly FilePath[]): Undo =>
  async () =>
    void (await recycle(paths));

/** Makes each shortcut with a name that is still free. */
export const createShortcuts = async (
  shortcuts: readonly NewShortcut[],
  folder: FilePath,
) => {
  const paths: FilePath[] = [];
  for (const { target, title } of shortcuts) {
    const name = title.slice(0, LONGEST_TITLE).trim();
    const path = await freePath(folder, shortcutName(name));
    await files.writeText(path, shortcutText(target));
    paths.push(path);
  }
  return { paths, undo: undoCreating(paths) };
};

export const pasteShortcuts = async (
  sources: readonly FilePath[],
  folder: FilePath,
) => {
  const entries: FileEntry[] = [];
  for (const path of sources) {
    const entry = await files.find(path);
    if (!entry) throw new FileError("not-found");
    entries.push(entry);
  }
  return createShortcuts(entries.map(shortcutTo), folder);
};

/** With exactly this name, or not at all. */
export const createNamedShortcut = async (
  target: ShortcutTarget,
  name: string,
  folder: FilePath,
): Promise<Undo> => {
  const path = joinPath(folder, `${cleanName(name)}${SHORTCUT_ENDING}`);
  if (await files.find(path)) throw new FileError("already-exists");
  await files.writeText(path, shortcutText(target));
  return undoCreating([path]);
};
