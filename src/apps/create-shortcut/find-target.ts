import { findProgram } from "@/system/apps";
import {
  FileError,
  files,
  isSamePath,
  ROOT,
  resolvePath,
  type ShortcutTarget,
  titleOf,
} from "@/system/files";

interface Found {
  readonly target: ShortcutTarget;
  /** What the shortcut is called, unless someone changes it. */
  readonly title: string;
}

/** Reads a command line: a program such as `notepad`, or a file or folder. */
export const findTarget = async (typed: string): Promise<Found> => {
  const text = typed.trim().replace(/^"(.*)"$/, "$1");
  const program = findProgram(text);
  if (program) {
    return {
      target: { kind: "program", id: program.id },
      title: program.name,
    };
  }
  const entry = await files.find(resolvePath(text, ROOT));
  if (!entry) throw new FileError("not-found");
  return {
    target: entry.target ?? { kind: entry.kind, path: entry.path },
    // The name of the disk has a colon, which files can't have.
    title: isSamePath(entry.path, ROOT) ? "(C)" : titleOf(entry),
  };
};
