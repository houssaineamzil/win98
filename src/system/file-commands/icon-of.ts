import { iconFor } from "@/system/apps";
import {
  type FileEntry,
  isSamePath,
  isSystemFolder,
  parentOf,
  RECYCLED,
  titleOf,
} from "@/system/files";
import type { Clipboard } from "./clipboard";

/** Where something goes that is dropped on this. */
const dropTargetOf = ({ kind, path, target }: FileEntry) => {
  const parent = parentOf(path);
  if (parent && isSamePath(parent, RECYCLED)) return undefined;
  if (target?.kind === "folder") return target.path;
  return kind === "folder" ? path : undefined;
};

/** How a file looks between other icons. */
export const iconOf = (entry: FileEntry, clipboard: Clipboard) => {
  const dropTarget = dropTargetOf(entry);
  return {
    id: entry.path,
    name: titleOf(entry),
    icon: iconFor(entry),
    isShortcut: entry.target !== undefined,
    isFixed: isSystemFolder(entry.path),
    isPale: clipboard.isCut && clipboard.paths.includes(entry.path),
    ...(dropTarget && { dropTarget }),
  };
};
