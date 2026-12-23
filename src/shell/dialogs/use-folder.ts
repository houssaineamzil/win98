import { useEffect, useState } from "react";
import {
  extensionOf,
  type FileEntry,
  type FilePath,
  nameOf,
  ROOT,
  useListing,
} from "@/system/files";

/** A shortcut counts as what it opens. */
const isOfType = (
  { kind, name, target }: FileEntry,
  extensions: readonly string[],
): boolean => {
  if (kind === "folder" || extensions.length === 0) return true;
  if (target?.kind === "program") return false;
  return (
    target?.kind === "folder" ||
    extensions.includes(extensionOf(target ? nameOf(target.path) : name))
  );
};

/** Lists a folder, showing only files with one of the given extensions. */
export const useFolder = (
  initialFolder: FilePath,
  extensions: readonly string[],
) => {
  const [folder, setFolder] = useState(initialFolder);
  const listing = useListing(folder);

  // The folder may have been deleted since it was last used.
  const isMissing = listing.status === "failed" && listing.code === "not-found";
  useEffect(() => {
    if (isMissing) setFolder(ROOT);
  }, [isMissing]);

  const entries =
    listing.status === "ready"
      ? listing.entries.filter((entry) => isOfType(entry, extensions))
      : [];
  return { folder, setFolder, listing, entries };
};
