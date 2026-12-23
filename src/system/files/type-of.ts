import type { FileEntry } from "./file-system";
import { extensionOf } from "./path";

/** What Windows calls this kind of file. */
export const typeOf = ({
  kind,
  name,
}: Pick<FileEntry, "kind" | "name">): string => {
  if (kind === "folder") return "File Folder";
  const extension = extensionOf(name).toUpperCase();
  if (extension === "TXT") return "Text Document";
  if (extension === "LNK") return "Shortcut";
  return extension ? `${extension} File` : "File";
};
