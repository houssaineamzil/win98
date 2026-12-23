import { FileError } from "@/system/files";
import type { WindowId } from "@/system/windows";
import { showError } from "./store";

/**
 * Does something with files, and shows what went wrong instead of losing it.
 * Resolves to `null` after a problem.
 */
export const reportFileErrors = async <Result>(
  ownerId: WindowId | null,
  title: string,
  work: () => Promise<Result>,
): Promise<Result | null> => {
  try {
    return await work();
  } catch (error) {
    if (!(error instanceof FileError)) throw error;
    await showError(ownerId, title, error.message);
    return null;
  }
};
