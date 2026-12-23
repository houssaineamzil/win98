import type { IconName } from "@/shared/icon-name";
import { folderIcon } from "@/system/apps";
import {
  DESKTOP,
  DOCUMENTS,
  extensionOf,
  FileError,
  type FilePath,
  files,
  folderTitle,
  joinPath,
  NETWORK,
  PICTURES,
  parentOf,
  RECYCLED,
  ROOT,
  resolvePath,
} from "@/system/files";
import {
  pageExtensions,
  pagePath,
  parentAddress,
  toAddress,
  toPageAddress,
} from "./web-address";

/** The folders people go to by name. */
export const places: readonly FilePath[] = [
  ROOT,
  DOCUMENTS,
  PICTURES,
  NETWORK,
  RECYCLED,
];

export const isFolder = (address: string): address is FilePath =>
  /^C:\\/.test(address);

export const titleOf = (address: string): string =>
  isFolder(address) ? folderTitle(address) : (pagePath(address) ?? address);

export const iconOf = (address: string, isFull = false): IconName =>
  isFolder(address) ? folderIcon(address, isFull) : "html-4";

/** One level up. A website is, like everything, somewhere below the disk. */
export const parentLocation = (address: string): string | null => {
  const path = isFolder(address) ? address : pagePath(address);
  return path ? parentOf(path) : (parentAddress(address) ?? ROOT);
};

export type Destination =
  | { readonly kind: "location"; readonly address: string }
  | { readonly kind: "file"; readonly path: FilePath }
  | { readonly kind: "problem"; readonly message: string };

const problem = (message: string): Destination => ({
  kind: "problem",
  message,
});

const onDisk = async (path: FilePath): Promise<Destination | null> => {
  const entry = await files.find(path);
  if (!entry) return null;
  if (entry.kind === "folder") return { kind: "location", address: entry.path };
  return pageExtensions.includes(extensionOf(entry.name))
    ? { kind: "location", address: toPageAddress(entry.path) }
    : { kind: "file", path: entry.path };
};

/** Something in the folder being shown, unless the text can't be a name. */
const inFolder = async (
  text: string,
  folder: FilePath,
): Promise<Destination | null> => {
  try {
    return await onDisk(joinPath(folder, text));
  } catch (error) {
    if (error instanceof FileError && error.code === "invalid-name") {
      return null;
    }
    throw error;
  }
};

/** Works out what someone typed in the address bar: a folder or a website. */
export const findDestination = async (
  typed: string,
  current: string,
): Promise<Destination> => {
  const text = typed.trim();
  const drive = /^\(?([a-z]):\)?(?:$|[\\/])/i.exec(text)?.[1]?.toUpperCase();
  const place = [...places, DESKTOP].find(
    (folder) => folderTitle(folder).toLowerCase() === text.toLowerCase(),
  );
  try {
    if (place) return { kind: "location", address: place };
    if (drive && drive !== "C") return problem("Drive not found.");
    if (drive) {
      const path = /^c:$/i.test(text) ? ROOT : resolvePath(text, ROOT);
      return (
        (await onDisk(path)) ?? problem(new FileError("not-found").message)
      );
    }
    const nearby = isFolder(current) ? await inFolder(text, current) : null;
    if (nearby) return nearby;
  } catch (error) {
    if (error instanceof FileError) return problem(error.message);
    throw error;
  }
  const address = toAddress(text);
  return address
    ? { kind: "location", address }
    : problem("The address is not valid.");
};
