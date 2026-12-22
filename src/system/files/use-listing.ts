import { useEffect, useState } from "react";
import { FileError, type FileErrorCode } from "./errors";
import { type FileEntry, files } from "./file-system";
import type { FilePath } from "./path";

export type Listing =
  | { readonly status: "loading" }
  | {
      readonly status: "failed";
      readonly code: FileErrorCode;
      readonly message: string;
    }
  | { readonly status: "ready"; readonly entries: readonly FileEntry[] };

interface Result {
  readonly folder: FilePath;
  readonly listing: Listing;
}

const LOADING: Listing = { status: "loading" };

const readFolder = async (folder: FilePath): Promise<Listing> => {
  try {
    return { status: "ready", entries: await files.list(folder) };
  } catch (error) {
    if (!(error instanceof FileError)) throw error;
    return { status: "failed", code: error.code, message: error.message };
  }
};

/** What's in a folder, kept up to date while files change. */
export const useListing = (folder: FilePath): Listing => {
  const [result, setResult] = useState<Result>({ folder, listing: LOADING });

  useEffect(() => {
    let latest = 0;
    const load = async () => {
      latest += 1;
      const request = latest;
      const listing = await readFolder(folder);
      if (request === latest) setResult({ folder, listing });
    };
    void load();
    const stopWatching = files.onChange(() => void load());
    return () => {
      latest = -1;
      stopWatching();
    };
  }, [folder]);

  return result.folder === folder ? result.listing : LOADING;
};
