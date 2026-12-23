import { files } from "./file-system";
import { extensionOf, type FilePath, joinPath } from "./path";

const MAX_TRIES = 1000;

/** The first name nothing in the folder has yet. */
export const freePath = async (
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
export const numbered = (name: string) => (attempt: number) => {
  if (attempt === 1) return name;
  const extension = extensionOf(name);
  const end = extension ? name.length - extension.length - 1 : name.length;
  return `${name.slice(0, end)} (${attempt})${name.slice(end)}`;
};
