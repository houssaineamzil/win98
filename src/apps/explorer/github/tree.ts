import type { TreeEntry } from "./api";

export interface Place {
  /** A branch, a tag or a commit. */
  readonly ref: string;
  readonly path: string;
}

/**
 * Splits `release/1.0/src/main.c`. Branches may have slashes in their name, so
 * only the list of branches tells where the path begins.
 */
export const splitPlace = (
  text: string,
  branches: readonly string[],
  defaultBranch: string,
): Place => {
  const parts = text.split("/").filter(Boolean);
  const whole = parts.join("/");
  const [branch] = branches
    .filter((name) => whole === name || whole.startsWith(`${name}/`))
    .sort((a, b) => b.length - a.length);
  if (branch) return { ref: branch, path: whole.slice(branch.length + 1) };
  const [first = "HEAD", ...rest] = parts;
  return {
    ref: first === "HEAD" ? defaultBranch : first,
    path: rest.join("/"),
  };
};

/** What is directly in a folder: folders first, then files. */
export const entriesIn = (
  tree: readonly TreeEntry[],
  folder: string,
): readonly TreeEntry[] => {
  const start = folder ? `${folder}/` : "";
  const inside = tree.filter(
    ({ path }) =>
      path.startsWith(start) &&
      path.length > start.length &&
      !path.includes("/", start.length),
  );
  const isFile = ({ type }: TreeEntry) => (type === "blob" ? 1 : 0);
  return inside.toSorted(
    (a, b) => isFile(a) - isFile(b) || a.path.localeCompare(b.path),
  );
};

const RAW = "https://raw.githubusercontent.com";

/** Pictures of a readme that are files of the project itself. */
export const withPictures = (
  markup: string,
  project: string,
  { ref, path }: Place,
): string => {
  const root = `${RAW}/${project}/${encodeURIComponent(ref)}/`;
  const folder = path.includes("/")
    ? root + path.slice(0, path.lastIndexOf("/") + 1)
    : root;
  return markup.replace(
    /(<img[^>]{0,2000}? src=")(?!https?:|data:|\/\/)(\/?)([^"]*)/g,
    (_, start: string, slash: string, file: string) =>
      start + (slash ? root + file : new URL(file, folder).href),
  );
};
