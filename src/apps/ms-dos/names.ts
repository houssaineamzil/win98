import type { FileEntry } from "@/system/files";

/** `*` is any text and `?` is any letter. Never slow, whatever the pattern. */
export const matchesPattern = (name: string, pattern: string): boolean => {
  const text = name.toLowerCase();
  const wanted = pattern.toLowerCase();
  // `*.*` always meant every file, also those without a dot.
  if (wanted === "*.*") return true;
  let at = 0;
  let place = 0;
  let star = -1;
  let retry = 0;
  while (at < text.length) {
    if (wanted[place] === "*") {
      star = place;
      place += 1;
      retry = at;
    } else if (wanted[place] === "?" || wanted[place] === text[at]) {
      at += 1;
      place += 1;
    } else if (star >= 0) {
      // Let the last star take one letter more.
      place = star + 1;
      retry += 1;
      at = retry;
    } else return false;
  }
  return /^\**$/.test(wanted.slice(place));
};

export const hasWildcards = (name: string): boolean => /[*?]/.test(name);

export interface ShortName {
  readonly name: string;
  readonly extension: string;
}

const simplified = (text: string) =>
  text
    .toUpperCase()
    .replace(/[ .]/g, "")
    .replace(/[^A-Z0-9_^$~!#%&{}()@'`-]/g, "_");

/** Names of 8 and 3 letters, as MS-DOS knows them: `MYDOCU~1`. */
export const shortNames = (
  entries: readonly Pick<FileEntry, "name">[],
): ReadonlyMap<string, ShortName> => {
  const taken = new Set<string>();
  const names = new Map<string, ShortName>();
  const parts = entries.map(({ name: long }) => {
    const dot = long.lastIndexOf(".");
    const base = dot > 0 ? long.slice(0, dot) : long;
    const extension = dot > 0 ? long.slice(dot + 1) : "";
    const name = simplified(base);
    const isShort =
      name === base.toUpperCase() &&
      name.length <= 8 &&
      extension.length <= 3 &&
      simplified(extension) === extension.toUpperCase();
    return {
      long,
      name,
      extension: simplified(extension).slice(0, 3),
      isShort,
    };
  });
  // Names that are short already keep theirs.
  for (const { long, name, extension } of parts.filter(
    (part) => part.isShort,
  )) {
    taken.add(`${name}.${extension}`);
    names.set(long, { name, extension });
  }
  for (const { long, name, extension } of parts.filter(
    (part) => !part.isShort,
  )) {
    let count = 1;
    let short = "";
    do {
      const ending = `~${count}`;
      short = `${name.slice(0, 8 - ending.length)}${ending}`;
      count += 1;
    } while (taken.has(`${short}.${extension}`));
    taken.add(`${short}.${extension}`);
    names.set(long, { name: short, extension });
  }
  return names;
};

export const joinShortName = ({ name, extension }: ShortName): string =>
  extension ? `${name}.${extension}` : name;
