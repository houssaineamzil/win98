import type { ShortcutTarget, StoredEntry } from "@/system/storage";
import { FileError } from "./errors";
import { extensionOf, isFilePath, nameOf, ROOT, resolvePath } from "./path";

export const SHORTCUT_ENDING = ".lnk";

const PROGRAM = /^program:([a-z0-9-]{1,64})$/;
/** Far more than the longest text a shortcut can have here. */
const MOST_BYTES = 8192;

export const isShortcutName = (name: string): boolean =>
  extensionOf(name) === "lnk";

/** What a shortcut has inside: `program:notepad`, a file, or a folder with a `\` at the end. */
export const shortcutText = (target: ShortcutTarget): string => {
  if (target.kind === "program") return `program:${target.id}`;
  return target.kind === "folder" && target.path !== ROOT
    ? `${target.path}\\`
    : target.path;
};

/** `undefined` for any other file. People and programs can write them too. */
export const readShortcut = (
  name: string,
  bytes: Uint8Array<ArrayBuffer>,
): ShortcutTarget | undefined => {
  if (!isShortcutName(name) || bytes.length > MOST_BYTES) return undefined;
  const text = new TextDecoder().decode(bytes).trim();
  const id = PROGRAM.exec(text)?.[1];
  if (id) return { kind: "program", id };
  if (!isFilePath(text)) return undefined;
  try {
    const path = resolvePath(text, ROOT);
    // A shortcut to a shortcut could go round in circles.
    if (isShortcutName(nameOf(path))) return undefined;
    return { kind: text.endsWith("\\") ? "folder" : "file", path };
  } catch (error) {
    if (error instanceof FileError) return undefined;
    throw error;
  }
};

/** The name people see: Windows never shows how a shortcut's name ends. */
export const titleOf = ({
  name,
  target,
}: Pick<StoredEntry, "name" | "target">): string =>
  target ? name.slice(0, -SHORTCUT_ENDING.length) : name;
