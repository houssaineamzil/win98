import { FileError } from "./errors";

/** An absolute path such as `C:\My Documents\notes.txt`. */
export type FilePath = `C:\\${string}`;

export const ROOT: FilePath = "C:\\";
export const DOCUMENTS: FilePath = "C:\\My Documents";
export const PICTURES: FilePath = "C:\\My Pictures";
export const NETWORK: FilePath = "C:\\Network Neighborhood";
const WINDOWS: FilePath = "C:\\Windows";
/** What people put on the desktop. */
export const DESKTOP: FilePath = "C:\\Windows\\Desktop";
/** Where deleted files wait. */
export const RECYCLED: FilePath = "C:\\Recycled";

const MAX_NAME_LENGTH = 255;
// Reserved by Windows, plus control, invisible and text-direction characters.
const FORBIDDEN = /[\\/:*?"<>|\p{Cc}\p{Cf}]/u;

export const cleanName = (input: string): string => {
  if (input.length > MAX_NAME_LENGTH * 4) throw new FileError("invalid-name");
  const name = input.normalize("NFC").trim().replace(/\.$/, "");
  if (
    name === "" ||
    name.length > MAX_NAME_LENGTH ||
    name.startsWith("..") ||
    name === "." ||
    FORBIDDEN.test(name)
  ) {
    throw new FileError("invalid-name");
  }
  return name;
};

const segments = (path: FilePath): string[] =>
  path.slice(ROOT.length).split("\\").filter(Boolean);

const fromSegments = (names: readonly string[]): FilePath =>
  `C:\\${names.join("\\")}`;

export const joinPath = (folder: FilePath, name: string): FilePath =>
  fromSegments([...segments(folder), cleanName(name)]);

export const parentOf = (path: FilePath): FilePath | null => {
  const names = segments(path);
  return names.length === 0 ? null : fromSegments(names.slice(0, -1));
};

export const nameOf = (path: FilePath): string => segments(path).at(-1) ?? "C:";

export const extensionOf = (name: string): string => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : "";
};

/** Folders Windows itself needs: they can't be moved, renamed or deleted. */
export const isSystemFolder = (path: FilePath): boolean =>
  [ROOT, DOCUMENTS, PICTURES, NETWORK, WINDOWS, DESKTOP, RECYCLED].some(
    (folder) => isSamePath(folder, path),
  );

/** How Windows shows a folder's name. */
export const folderTitle = (path: FilePath): string => {
  if (isSamePath(path, ROOT)) return "(C:)";
  return isSamePath(path, RECYCLED) ? "Recycle Bin" : nameOf(path);
};

export const isFilePath = (text: string): text is FilePath =>
  text.startsWith(ROOT);

/** The same file, whatever the letter case. */
export const isSamePath = (a: FilePath, b: FilePath): boolean =>
  keyOf(a) === keyOf(b);

/** Windows names ignore case, so storage looks files up by this key. */
export const keyOf = (path: FilePath): string =>
  fromSegments(segments(path)).toLowerCase();

/** Reads what a person typed: an absolute path, or a name inside `folder`. */
export const resolvePath = (input: string, folder: FilePath): FilePath => {
  const text = input.trim();
  if (!/^c:[\\/]/i.test(text)) return joinPath(folder, text);
  return text
    .slice(ROOT.length)
    .split(/[\\/]/)
    .filter(Boolean)
    .reduce<FilePath>(joinPath, ROOT);
};
