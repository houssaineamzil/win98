import type { IconName } from "@/shared/icon-name";
import {
  DESKTOP,
  DOCUMENTS,
  extensionOf,
  type FileEntry,
  type FilePath,
  isSamePath,
  NETWORK,
  nameOf,
  RECYCLED,
  ROOT,
} from "@/system/files";
import type { WindowId } from "@/system/windows";
import type { InstalledApp } from "./define-app";

const appsById = new Map<string, InstalledApp>();
const appsByCommand = new Map<string, InstalledApp>();
const documentsByExtension = new Map<
  string,
  { readonly app: InstalledApp; readonly icon: IconName }
>();

/** Tells the system which app opens which kind of file. */
export const installApps = (apps: readonly InstalledApp[]): void => {
  for (const app of apps) {
    appsById.set(app.id, app);
    for (const command of app.commands) appsByCommand.set(command, app);
    for (const { extensions, icon } of app.documentTypes) {
      for (const extension of extensions) {
        documentsByExtension.set(extension, { app, icon });
      }
    }
  }
};

/** Every installed screen saver, by name. */
export const listScreenSavers = (): readonly InstalledApp[] =>
  [...appsById.values()]
    .filter(({ renderScreenSaver }) => renderScreenSaver)
    .sort((a, b) => a.name.localeCompare(b.name));

/** Lets one app start another without knowing its code. */
export const openApp = (id: string): WindowId | null =>
  appsById.get(id)?.open() ?? null;

/** Starts a program by its command. Returns `false` when there is none. */
export const runCommand = (command: string, path: FilePath | null): boolean => {
  const app = appsByCommand.get(command.toLowerCase());
  if (!app) return false;
  if (path) app.openDocument(path);
  else app.open();
  return true;
};

/** Opens a file with its app. Returns `null` when no app can open it. */
export const openPath = (path: FilePath): WindowId | null =>
  documentsByExtension.get(extensionOf(nameOf(path)))?.app.openDocument(path) ??
  null;

const folderIcons: readonly (readonly [FilePath, IconName])[] = [
  [ROOT, "hard_disk_drive-1"],
  [DOCUMENTS, "directory_open_file_mydocs-3"],
  [NETWORK, "network_normal_two_pcs-3"],
  [RECYCLED, "recycle_bin_empty-3"],
  [DESKTOP, "desktop_old-4"],
];

/** `isFull` only matters for the Recycle Bin. */
export const folderIcon = (path: FilePath, isFull = false): IconName =>
  isFull && isSamePath(path, RECYCLED)
    ? "recycle_bin_full-5"
    : (folderIcons.find(([folder]) => isSamePath(folder, path))?.[1] ??
      "directory_closed-1");

export const iconFor = ({
  kind,
  name,
  path,
}: Pick<FileEntry, "kind" | "name" | "path">): IconName =>
  kind === "folder"
    ? folderIcon(path)
    : (documentsByExtension.get(extensionOf(name))?.icon ?? "file_windows-1");
