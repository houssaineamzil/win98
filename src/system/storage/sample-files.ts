import type { StoredEntry } from "./database";

const folders = [
  "C:\\",
  "C:\\My Documents",
  "C:\\My Documents\\ASCII Art",
  "C:\\My Documents\\Lyrics",
] as const;

const files = [
  { path: "C:\\My Documents\\ASCII Art\\facepalm.txt", text: "*facepalm*" },
  {
    path: "C:\\My Documents\\ASCII Art\\squirtel.txt",
    text: "Squirtel squirt!",
  },
  {
    path: "C:\\My Documents\\Lyrics\\sunscreen.txt",
    text: "Wear sunscreen...",
  },
  {
    path: "C:\\My Documents\\Lyrics\\all star lyrics.txt",
    text: "Somebody once told me...",
  },
] as const;

interface SampleFile {
  readonly entry: StoredEntry;
  readonly bytes: Uint8Array<ArrayBuffer> | null;
}

const describe = (path: StoredEntry["path"]) => {
  const split = path.lastIndexOf("\\");
  const isRoot = path === "C:\\";
  const parent = path.slice(0, split);
  return {
    key: path.toLowerCase(),
    parentKey: isRoot ? "" : (parent === "C:" ? "C:\\" : parent).toLowerCase(),
    path,
    name: isRoot ? "C:" : path.slice(split + 1),
  };
};

export const folderEntry = (
  path: StoredEntry["path"],
  now: number,
): StoredEntry => ({
  ...describe(path),
  kind: "folder",
  size: 0,
  modifiedAt: now,
});

export const sampleFiles = (now: number): SampleFile[] => [
  ...folders.map((path) => ({ entry: folderEntry(path, now), bytes: null })),
  ...files.map(({ path, text }) => {
    const bytes = new TextEncoder().encode(text);
    return {
      entry: {
        ...describe(path),
        kind: "file" as const,
        size: bytes.length,
        modifiedAt: now,
      },
      bytes,
    };
  }),
];
