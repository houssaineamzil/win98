import { useEffect, useState } from "react";
import { extensionOf, type FilePath, ROOT, useListing } from "@/system/files";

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
      ? listing.entries.filter(
          ({ kind, name }) =>
            kind === "folder" ||
            extensions.length === 0 ||
            extensions.includes(extensionOf(name)),
        )
      : [];
  return { folder, setFolder, listing, entries };
};
