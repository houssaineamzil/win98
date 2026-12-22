import type { IconName } from "@/shared/icon-name";
import {
  extensionOf,
  type FileEntry,
  type FilePath,
  nameOf,
} from "@/system/files";
import type { WindowId } from "@/system/windows";
import type { InstalledApp } from "./define-app";

const appsByExtension = new Map<string, InstalledApp>();

/** Tells the system which app opens which kind of file. */
export const installApps = (apps: readonly InstalledApp[]): void => {
  for (const app of apps) {
    for (const extension of app.documentExtensions) {
      appsByExtension.set(extension, app);
    }
  }
};

/** Opens a file with its app. Returns `null` when no app can open it. */
export const openPath = (path: FilePath): WindowId | null =>
  appsByExtension.get(extensionOf(nameOf(path)))?.openDocument(path) ?? null;

export const iconFor = ({ kind, name }: FileEntry): IconName =>
  kind === "folder"
    ? "directory_closed-1"
    : (appsByExtension.get(extensionOf(name))?.documentIcon ?? "file_lines-1");
