import {
  cleanName,
  DESKTOP,
  type FileEntry,
  FileError,
  type FilePath,
  files,
  freePath,
  isSamePath,
  joinPath,
  nameOf,
  numbered,
  parentOf,
  RECYCLED,
  SHORTCUT_ENDING,
} from "@/system/files";
import type { Clipboard } from "./clipboard";

/** Puts everything back the way it was. */
export type Undo = () => Promise<void>;

const copyName = (name: string) => (attempt: number) =>
  attempt === 1 ? `Copy of ${name}` : `Copy (${attempt}) of ${name}`;

interface Move {
  readonly from: FilePath;
  readonly to: FilePath;
}

const moveBack =
  (moves: readonly Move[]): Undo =>
  async () => {
    for (const { from, to } of moves.toReversed()) await files.move(to, from);
  };

export const createFolder = async (folder: FilePath): Promise<FilePath> => {
  const path = await freePath(folder, numbered("New Folder"));
  return (await files.createFolder(path)).path;
};

export const createTextDocument = async (
  folder: FilePath,
): Promise<FilePath> => {
  const path = await freePath(folder, numbered("New Text Document.txt"));
  return (await files.writeText(path, "")).path;
};

/** `title` is the name as people see it. */
export const rename = async (
  { path, target }: FileEntry,
  title: string,
): Promise<Move> => {
  const name = target ? `${cleanName(title)}${SHORTCUT_ENDING}` : title;
  const { path: to } = await files.move(
    path,
    joinPath(parentOf(path) ?? path, name),
  );
  return { from: path, to };
};

export const undoRename = (move: Move): Undo => moveBack([move]);

/** Moves files to the Recycle Bin. */
export const recycle = async (paths: readonly FilePath[]): Promise<Undo> => {
  const moves: Move[] = [];
  for (const from of paths) {
    const to = await freePath(RECYCLED, numbered(nameOf(from)));
    await files.move(from, to);
    moves.push({ from, to });
  }
  return moveBack(moves);
};

export const deleteForever = async (
  paths: readonly FilePath[],
): Promise<void> => {
  for (const path of paths) await files.remove(path);
};

/** Makes a folder that is gone again, with the ones around it. */
const ensureFolder = async (folder: FilePath): Promise<void> => {
  const entry = await files.find(folder);
  if (entry?.kind === "folder") return;
  if (entry) throw new FileError("not-a-folder");
  const parent = parentOf(folder);
  if (parent) await ensureFolder(parent);
  await files.createFolder(folder);
};

/**
 * Puts deleted files back where they were. Next to what has their name by now,
 * and on the desktop if nobody knows where they came from.
 */
export const restore = async (entries: readonly FileEntry[]): Promise<Undo> => {
  const restored: FilePath[] = [];
  for (const { path, name, deleted } of entries) {
    const from = deleted?.from ?? joinPath(DESKTOP, name);
    const folder = parentOf(from) ?? DESKTOP;
    await ensureFolder(folder);
    const to = await freePath(folder, numbered(nameOf(from)));
    await files.move(path, to);
    restored.push(to);
  }
  return async () => void (await recycle(restored));
};

const isIn = (folder: FilePath, path: FilePath): boolean => {
  const parent = parentOf(path);
  return parent !== null && isSamePath(parent, folder);
};

export const paste = async (
  { paths, isCut }: Clipboard,
  folder: FilePath,
): Promise<Undo> => {
  if (isCut && isSamePath(folder, RECYCLED)) {
    return recycle(paths.filter((path) => !isIn(folder, path)));
  }
  const targets: Move[] = [];
  for (const from of paths) {
    const name = nameOf(from);
    if (!isIn(folder, from)) {
      const to = joinPath(folder, name);
      // Before anything changes, so it's all of them or none.
      if (await files.find(to)) throw new FileError("already-exists");
      targets.push({ from, to });
    } else if (!isCut) {
      targets.push({ from, to: await freePath(folder, copyName(name)) });
    }
  }
  if (isCut) {
    for (const { from, to } of targets) await files.move(from, to);
    return moveBack(targets);
  }
  for (const { from, to } of targets) await files.copy(from, to);
  // A copy may have been edited since, so it isn't destroyed.
  return async () => void (await recycle(targets.map(({ to }) => to)));
};
