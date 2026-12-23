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
import { programDrop } from "./drop-target";

/** Where something goes that is dropped on this. */
const dropOf = ({
  kind,
  path,
  target,
}: FileEntry): { readonly dropTarget?: string } => {
  const parent = parentOf(path);
  if (parent && isSamePath(parent, RECYCLED)) return {};
  if (target?.kind === "program") return programDrop(target.id);
  if (target?.kind === "folder") return { dropTarget: target.path };
  return kind === "folder" ? { dropTarget: path } : {};
};

/** How a file looks between other icons. */
export const iconOf = (entry: FileEntry, clipboard: Clipboard) => ({
  id: entry.path,
  name: titleOf(entry),
  icon: iconFor(entry),
  isShortcut: entry.target !== undefined,
  isFixed: isSystemFolder(entry.path),
  isPale: clipboard.isCut && clipboard.paths.includes(entry.path),
  ...dropOf(entry),
});
