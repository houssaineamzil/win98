import {
  type FileEntry,
  type FilePath,
  type FileSystem,
  joinPath,
  parentOf,
  ROOT,
} from "@/system/files";
import {
  hasWildcards,
  joinShortName,
  matchesPattern,
  shortNames,
} from "./names";

/** Stops a command, with the message MS-DOS gives. */
export class CommandError extends Error {
  override readonly name = "CommandError";
}

const childNamed = (
  entries: readonly FileEntry[],
  name: string,
): FileEntry | undefined => {
  const wanted = name.toLowerCase();
  const byName = entries.find((entry) => entry.name.toLowerCase() === wanted);
  if (byName || !name.includes("~")) return byName;
  const short = shortNames(entries);
  return entries.find((entry) => {
    const names = short.get(entry.name);
    return names && joinShortName(names).toLowerCase() === wanted;
  });
};

const withoutQuotes = (text: string) => text.replaceAll('"', "").trim();

/** Finds what people write as `..\Notes`, `\` or `C:\MYDOCU~1\a.txt`. */
export const createPlaces = (disk: FileSystem) => {
  const locate = async (input: string, folder: FilePath): Promise<FilePath> => {
    const text = withoutQuotes(input).replaceAll("/", "\\");
    const [, drive, rest = ""] = /^(?:([a-z]):)?(.*)$/is.exec(text) ?? [];
    if (drive && drive.toLowerCase() !== "c") {
      throw new CommandError("Invalid drive specification");
    }
    let path = rest.startsWith("\\") ? ROOT : folder;
    for (const part of rest.split("\\")) {
      if (part === "" || part === ".") continue;
      if (/^\.{2,}$/.test(part)) {
        // Each dot after the first goes up one more folder.
        for (let up = 1; up < part.length; up += 1) {
          path = parentOf(path) ?? path;
        }
        continue;
      }
      const parent = await disk.find(path);
      const children = parent?.kind === "folder" ? await disk.list(path) : [];
      path = childNamed(children, part)?.path ?? joinPath(path, part);
    }
    return path;
  };

  /** Splits `Notes\*.txt` into the folder and what to look for in it. */
  const locatePattern = async (input: string, folder: FilePath) => {
    const text = withoutQuotes(input).replaceAll("/", "\\");
    const slash = Math.max(text.lastIndexOf("\\"), text.lastIndexOf(":"));
    const pattern = text.slice(slash + 1);
    if (hasWildcards(pattern)) {
      return {
        folder: await locate(text.slice(0, slash + 1) || ".", folder),
        pattern,
      };
    }
    const path = await locate(text, folder);
    const entry = await disk.find(path);
    if (entry?.kind === "folder") return { folder: path, pattern: "*" };
    return {
      folder: parentOf(path) ?? ROOT,
      pattern: path.slice(path.lastIndexOf("\\") + 1),
    };
  };

  const matching = async (
    input: string,
    folder: FilePath,
  ): Promise<{
    readonly folder: FilePath;
    readonly entries: readonly FileEntry[];
  }> => {
    const place = await locatePattern(input, folder);
    const parent = await disk.find(place.folder);
    if (parent?.kind !== "folder") throw new CommandError("Path not found");
    const all = await disk.list(place.folder);
    return {
      folder: parent.path,
      entries: all.filter(({ name }) => matchesPattern(name, place.pattern)),
    };
  };

  const isFolder = async (path: FilePath): Promise<boolean> =>
    (await disk.find(path))?.kind === "folder";

  return { locate, matching, isFolder };
};

export type Places = ReturnType<typeof createPlaces>;
