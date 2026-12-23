import {
  type Database,
  openDatabase,
  type StoredEntry,
} from "@/system/storage";
import { FileError, withFileErrors } from "./errors";
import { type FilePath, keyOf, nameOf, parentOf, RECYCLED, ROOT } from "./path";
import { readShortcut } from "./shortcut";

export type FileEntry = Omit<StoredEntry, "key" | "parentKey">;

export interface FileSystem {
  /** Returns `null` when nothing exists at `path`. */
  find(path: FilePath): Promise<FileEntry | null>;
  /** Folders first, then files, each by name. */
  list(folder: FilePath): Promise<readonly FileEntry[]>;
  readBytes(path: FilePath): Promise<Uint8Array<ArrayBuffer>>;
  readText(path: FilePath): Promise<string>;
  /** Creates the file or replaces its contents. */
  writeBytes(
    path: FilePath,
    bytes: Uint8Array<ArrayBuffer>,
  ): Promise<FileEntry>;
  writeText(path: FilePath, text: string): Promise<FileEntry>;
  createFolder(path: FilePath): Promise<FileEntry>;
  /** Moves or renames. Never replaces something that already exists. */
  move(from: FilePath, to: FilePath): Promise<FileEntry>;
  /** Copies a file, or a folder with everything in it. */
  copy(from: FilePath, to: FilePath): Promise<void>;
  /** Deletes a file, or a folder with everything in it. */
  remove(path: FilePath): Promise<void>;
  /** Calls `listener` after anything on the disk changes. */
  onChange(listener: () => void): () => void;
}

const toEntry = ({
  path,
  name,
  kind,
  size,
  modifiedAt,
  target,
  deleted,
}: StoredEntry): FileEntry => ({
  path,
  name,
  kind,
  size,
  modifiedAt,
  ...(target && { target }),
  ...(deleted && { deleted }),
});

const createEntry = (
  path: FilePath,
  kind: StoredEntry["kind"],
  /** What's in the file. */
  bytes?: Uint8Array<ArrayBuffer>,
): StoredEntry => {
  const parent = parentOf(path);
  const name = nameOf(path);
  const target = bytes && readShortcut(name, bytes);
  return {
    key: keyOf(path),
    parentKey: parent ? keyOf(parent) : "",
    path,
    name,
    kind,
    size: bytes?.length ?? 0,
    modifiedAt: Date.now(),
    ...(target && { target }),
  };
};

const byKindThenName = (a: StoredEntry, b: StoredEntry): number =>
  a.kind === b.kind
    ? a.name.localeCompare(b.name, undefined, { numeric: true })
    : a.kind === "folder"
      ? -1
      : 1;

const everythingInside = (key: string) =>
  IDBKeyRange.bound(`${key}\\`, `${key}\\\uffff`);

const startWriting = (database: Database) => {
  const transaction = database.transaction(
    ["entries", "contents"],
    "readwrite",
  );
  // Failures are reported by the step that caused them.
  transaction.done.catch(() => {});
  return {
    entries: transaction.objectStore("entries"),
    contents: transaction.objectStore("contents"),
    done: transaction.done,
  };
};

type Stores = ReturnType<typeof startWriting>;

/** The parent as stored, so new paths keep the folder's own spelling. */
const requireParent = async ({ entries }: Stores, path: FilePath) => {
  const parentPath = parentOf(path);
  if (!parentPath) throw new FileError("already-exists");
  const parent = await entries.get(keyOf(parentPath));
  if (!parent) throw new FileError("not-found");
  if (parent.kind !== "folder") throw new FileError("not-a-folder");
  return parent;
};

const inside = (parent: StoredEntry, name: string): FilePath =>
  parent.path === "C:\\" ? `C:\\${name}` : `${parent.path}\\${name}`;

/** Whatever enters the Recycle Bin remembers its place, until it leaves. */
const deletionOf = (
  source: StoredEntry,
  parent: StoredEntry,
): Pick<StoredEntry, "deleted"> => {
  if (parent.key !== keyOf(RECYCLED)) return {};
  if (source.parentKey !== parent.key) {
    return { deleted: { from: source.path, at: Date.now() } };
  }
  return source.deleted ? { deleted: source.deleted } : {};
};

/** The path of something inside `from` after `from` moved to `to`. */
const rebase = (path: FilePath, from: FilePath, to: FilePath): FilePath =>
  `C:\\${(to + path.slice(from.length)).slice(ROOT.length)}`;

export const createFileSystem = (open: () => Promise<Database>): FileSystem => {
  const listeners = new Set<() => void>();
  const changing = async <Result>(
    work: () => Promise<Result>,
  ): Promise<Result> => {
    const result = await withFileErrors(work);
    for (const listener of listeners) listener();
    return result;
  };

  const find: FileSystem["find"] = (path) =>
    withFileErrors(async () => {
      const entry = await (await open()).get("entries", keyOf(path));
      return entry ? toEntry(entry) : null;
    });

  const list: FileSystem["list"] = (folder) =>
    withFileErrors(async () => {
      const database = await open();
      const entry = await database.get("entries", keyOf(folder));
      if (!entry) throw new FileError("not-found");
      if (entry.kind !== "folder") throw new FileError("not-a-folder");
      const children = await database.getAllFromIndex(
        "entries",
        "parent",
        entry.key,
      );
      return children.sort(byKindThenName).map(toEntry);
    });

  const readBytes: FileSystem["readBytes"] = (path) =>
    withFileErrors(async () => {
      const database = await open();
      const entry = await database.get("entries", keyOf(path));
      if (!entry) throw new FileError("not-found");
      if (entry.kind !== "file") throw new FileError("not-a-file");
      const bytes = await database.get("contents", entry.key);
      if (!bytes) throw new FileError("not-found");
      return bytes;
    });

  const writeBytes: FileSystem["writeBytes"] = (path, bytes) =>
    changing(async () => {
      const stores = startWriting(await open());
      const parent = await requireParent(stores, path);
      const existing = await stores.entries.get(keyOf(path));
      if (existing?.kind === "folder") throw new FileError("not-a-file");
      const entry = createEntry(
        existing?.path ?? inside(parent, nameOf(path)),
        "file",
        bytes,
      );
      await Promise.all([
        stores.entries.put(entry),
        stores.contents.put(bytes, entry.key),
        stores.done,
      ]);
      return toEntry(entry);
    });

  const createFolder: FileSystem["createFolder"] = (path) =>
    changing(async () => {
      const stores = startWriting(await open());
      const parent = await requireParent(stores, path);
      if (await stores.entries.get(keyOf(path))) {
        throw new FileError("already-exists");
      }
      const entry = createEntry(inside(parent, nameOf(path)), "folder");
      await Promise.all([stores.entries.put(entry), stores.done]);
      return toEntry(entry);
    });

  const move: FileSystem["move"] = (from, to) =>
    changing(async () => {
      const stores = startWriting(await open());
      const source = await stores.entries.get(keyOf(from));
      if (!source) throw new FileError("not-found");
      const parent = await requireParent(stores, to);
      const targetKey = keyOf(to);
      if (source.parentKey === "" || targetKey.startsWith(`${source.key}\\`)) {
        throw new FileError("invalid-move");
      }
      if (targetKey !== source.key && (await stores.entries.get(targetKey))) {
        throw new FileError("already-exists");
      }

      const targetPath = inside(parent, nameOf(to));
      const moved: StoredEntry = {
        ...createEntry(
          targetPath,
          source.kind,
          await stores.contents.get(source.key),
        ),
        modifiedAt: source.modifiedAt,
        ...deletionOf(source, parent),
      };
      const descendants = await stores.entries.getAll(
        everythingInside(source.key),
      );
      for (const entry of [source, ...descendants]) {
        const path = rebase(entry.path, source.path, targetPath);
        const bytes = await stores.contents.get(entry.key);
        await stores.entries.delete(entry.key);
        await stores.contents.delete(entry.key);
        await stores.entries.put({
          ...createEntry(path, entry.kind, bytes),
          modifiedAt: entry.modifiedAt,
        });
        if (bytes) await stores.contents.put(bytes, keyOf(path));
      }
      await stores.entries.put(moved);
      await stores.done;
      return toEntry(moved);
    });

  const remove: FileSystem["remove"] = (path) =>
    changing(async () => {
      const stores = startWriting(await open());
      const entry = await stores.entries.get(keyOf(path));
      if (!entry) throw new FileError("not-found");
      if (entry.parentKey === "") throw new FileError("invalid-move");
      await Promise.all([
        stores.entries.delete(entry.key),
        stores.contents.delete(entry.key),
        stores.entries.delete(everythingInside(entry.key)),
        stores.contents.delete(everythingInside(entry.key)),
        stores.done,
      ]);
    });

  const copy: FileSystem["copy"] = (from, to) =>
    changing(async () => {
      const stores = startWriting(await open());
      const source = await stores.entries.get(keyOf(from));
      if (!source) throw new FileError("not-found");
      const parent = await requireParent(stores, to);
      const targetKey = keyOf(to);
      if (source.parentKey === "" || targetKey.startsWith(`${source.key}\\`)) {
        throw new FileError("invalid-move");
      }
      if (await stores.entries.get(targetKey)) {
        throw new FileError("already-exists");
      }
      const targetPath = inside(parent, nameOf(to));
      const descendants = await stores.entries.getAll(
        everythingInside(source.key),
      );
      for (const entry of [source, ...descendants]) {
        const path = rebase(entry.path, source.path, targetPath);
        const bytes = await stores.contents.get(entry.key);
        await stores.entries.put({
          ...createEntry(path, entry.kind, bytes),
          modifiedAt: entry.modifiedAt,
        });
        if (bytes) await stores.contents.put(bytes, keyOf(path));
      }
      await stores.done;
    });

  return {
    find,
    list,
    readBytes,
    readText: async (path) => new TextDecoder().decode(await readBytes(path)),
    writeBytes,
    writeText: (path, text) => writeBytes(path, new TextEncoder().encode(text)),
    createFolder,
    move,
    copy,
    remove,
    onChange: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
};

export const files = createFileSystem(openDatabase);
