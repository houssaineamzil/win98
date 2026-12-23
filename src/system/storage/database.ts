import { type DBSchema, type IDBPDatabase, openDB } from "idb";
import { retryable } from "@/shared/retryable";
import { folderEntry, sampleFiles } from "./sample-files";

/** What a shortcut opens. */
export type ShortcutTarget =
  | { readonly kind: "file" | "folder"; readonly path: `C:\\${string}` }
  | { readonly kind: "program"; readonly id: string };

export interface StoredEntry {
  readonly key: string;
  readonly parentKey: string;
  readonly path: `C:\\${string}`;
  readonly name: string;
  readonly kind: "file" | "folder";
  readonly size: number;
  readonly modifiedAt: number;
  /** Only for shortcuts. The same as inside the file, to list it faster. */
  readonly target?: ShortcutTarget;
  /** Only in the Recycle Bin: where it was, and when it was deleted. */
  readonly deleted?: {
    readonly from: `C:\\${string}`;
    readonly at: number;
  };
}

export interface Settings {
  /** The address of an image, or the image itself as a `data:` address. */
  readonly wallpaper: string | null;
  /** Where the image came from, when that was a file on the disk. */
  readonly wallpaperFile: StoredEntry["path"] | null;
  readonly wallpaperStyle: "stretch" | "center" | "tile";
  readonly hour12: boolean;
  readonly locale: string;
  readonly timeZone: string;
}

/** What one program saved. Check each value: older versions wrote them too. */
export type RegistryValues = Readonly<
  Record<string, string | number | boolean>
>;

interface Schema extends DBSchema {
  entries: { key: string; value: StoredEntry; indexes: { parent: string } };
  /** Kept apart from `entries` so listing a folder doesn't read its files. */
  contents: { key: string; value: Uint8Array<ArrayBuffer> };
  settings: { key: "current"; value: Settings };
  registry: { key: string; value: RegistryValues };
}

export type Database = IDBPDatabase<Schema>;

const VERSION = 4;

const connect = (name: string): Promise<Database> =>
  openDB<Schema>(name, VERSION, {
    async upgrade(database, oldVersion, _newVersion, transaction) {
      if (oldVersion < 1) {
        database
          .createObjectStore("entries", { keyPath: "key" })
          .createIndex("parent", "parentKey");
        database.createObjectStore("contents");
        database.createObjectStore("settings");

        // Part of creating the disk, so deleted samples never come back.
        for (const { entry, bytes } of sampleFiles(Date.now())) {
          transaction.objectStore("entries").put(entry);
          if (bytes) transaction.objectStore("contents").put(bytes, entry.key);
        }
      }
      const addFolders = async (paths: readonly StoredEntry["path"][]) => {
        const entries = transaction.objectStore("entries");
        for (const path of paths) {
          const entry = folderEntry(path, Date.now());
          // Someone may already have made a folder with this name.
          if (!(await entries.get(entry.key))) await entries.put(entry);
        }
      };
      if (oldVersion < 2) {
        await addFolders([
          "C:\\My Pictures",
          "C:\\Network Neighborhood",
          "C:\\Recycled",
        ]);
      }
      if (oldVersion < 3) database.createObjectStore("registry");
      if (oldVersion < 4) {
        await addFolders(["C:\\Windows", "C:\\Windows\\Desktop"]);
      }
      await transaction.done;
    },
    blocking(_currentVersion, _blockedVersion, event) {
      if (event.target instanceof IDBDatabase) event.target.close();
    },
  });

/** Opens the database on first use and tries again if opening failed. */
export const createDatabase = (name: string): (() => Promise<Database>) => {
  let connection: Promise<Database> | null = null;
  return () => {
    connection ??= retryable(connect(name), () => {
      connection = null;
    });
    return connection;
  };
};

export const openDatabase = createDatabase("win98");
