import {
  extensionOf,
  type FilePath,
  files,
  isSamePath,
  joinPath,
  nameOf,
  parentOf,
  RECYCLED,
} from "@/system/files";
import type { Clipboard } from "./clipboard";

/** Puts everything back the way it was. */
export type Undo = () => Promise<void>;

const MAX_TRIES = 1000;

/** The first name nothing in the folder has yet. */
const freePath = async (
  folder: FilePath,
  nameFor: (attempt: number) => string,
): Promise<FilePath> => {
  const entries = await files.list(folder);
  const taken = new Set(entries.map(({ name }) => name.toLowerCase()));
  let attempt = 1;
  while (attempt < MAX_TRIES && taken.has(nameFor(attempt).toLowerCase())) {
    attempt += 1;
  }
  return joinPath(folder, nameFor(attempt));
};

/** `notes.txt` becomes `notes (2).txt`. */
const numbered = (name: string) => (attempt: number) => {
  if (attempt === 1) return name;
  const extension = extensionOf(name);
  const end = extension ? name.length - extension.length - 1 : name.length;
  return `${name.slice(0, end)} (${attempt})${name.slice(end)}`;
};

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

export const rename = async (path: FilePath, name: string): Promise<Move> => {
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

const isIn = (folder: FilePath, path: FilePath): boolean => {
  const parent = parentOf(path);
  return parent !== null && isSamePath(parent, folder);
};

export const paste = async (
  { paths, isCut }: Clipboard,
  folder: FilePath,
): Promise<Undo> => {
  if (isCut) {
    const moves: Move[] = [];
    for (const from of paths) {
      if (isIn(folder, from)) continue;
      const to = joinPath(folder, nameOf(from));
      await files.move(from, to);
      moves.push({ from, to });
    }
    return moveBack(moves);
  }

  const copies: FilePath[] = [];
  for (const from of paths) {
    const name = nameOf(from);
    const to = isIn(folder, from)
      ? await freePath(folder, copyName(name))
      : joinPath(folder, name);
    await files.copy(from, to);
    copies.push(to);
  }
  // A copy may have been edited since, so it isn't destroyed.
  return async () => void (await recycle(copies));
};
