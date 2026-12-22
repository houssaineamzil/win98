import { useEffect, useState } from "react";
import {
  extensionOf,
  type FileEntry,
  FileError,
  type FilePath,
  files,
  ROOT,
} from "@/system/files";

type Listing =
  | { readonly status: "loading" }
  | { readonly status: "failed"; readonly message: string }
  | { readonly status: "ready"; readonly entries: readonly FileEntry[] };

const LOADING: Listing = { status: "loading" };

const readFolder = async (folder: FilePath): Promise<Listing | "missing"> => {
  try {
    return { status: "ready", entries: await files.list(folder) };
  } catch (error) {
    if (!(error instanceof FileError)) throw error;
    if (error.code === "not-found" && folder !== ROOT) return "missing";
    return { status: "failed", message: error.message };
  }
};

/** Lists a folder, showing only files with one of the given extensions. */
export const useFolder = (
  initialFolder: FilePath,
  extensions: readonly string[],
) => {
  const [folder, setFolder] = useState(initialFolder);
  const [listing, setListing] = useState<Listing>(LOADING);

  useEffect(() => {
    let isCurrent = true;
    const load = async () => {
      setListing(LOADING);
      const next = await readFolder(folder);
      if (!isCurrent) return;
      // The folder may have been deleted since it was last used.
      if (next === "missing") setFolder(ROOT);
      else setListing(next);
    };
    void load();
    return () => {
      isCurrent = false;
    };
  }, [folder]);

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
