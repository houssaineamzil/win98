export type FileErrorCode =
  | "not-found"
  | "already-exists"
  | "not-a-folder"
  | "not-a-file"
  | "invalid-name"
  | "invalid-move"
  | "storage-full"
  | "unavailable";

const messages: Record<FileErrorCode, string> = {
  "not-found": "Cannot find the file or folder.",
  "already-exists": "A file or folder with this name already exists.",
  "not-a-folder": "The path is not a folder.",
  "not-a-file": "The path is a folder, not a file.",
  "invalid-name":
    'A name cannot be empty, longer than 255 characters, or contain any of these characters: \\ / : * ? " < > |',
  "invalid-move": "A folder cannot be moved into itself.",
  "storage-full": "There is not enough free space on the disk.",
  unavailable:
    "The disk is not available. Your browser may be blocking storage for this site.",
};

export class FileError extends Error {
  override readonly name = "FileError";

  constructor(readonly code: FileErrorCode) {
    super(messages[code]);
  }
}

/** Runs storage work so that callers only ever see a `FileError`. */
export const withFileErrors = async <Result>(
  work: () => Promise<Result>,
): Promise<Result> => {
  try {
    return await work();
  } catch (error) {
    if (error instanceof FileError) throw error;
    const isFull =
      error instanceof DOMException && error.name === "QuotaExceededError";
    throw new FileError(isFull ? "storage-full" : "unavailable");
  }
};
