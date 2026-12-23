import { reportFileErrors, showMessage } from "@/system/dialogs";
import { type FileEntry, files, RECYCLED, titleOf } from "@/system/files";
import type { WindowId } from "@/system/windows";
import { loadActions } from "./load-actions";

/** Asks first. Files already in the Recycle Bin are gone for good. */
export const confirmDelete = async (
  ownerId: WindowId | null,
  entries: readonly FileEntry[],
  isForever: boolean,
): Promise<boolean> => {
  const [first] = entries;
  const isOne = entries.length === 1;
  const what = isOne
    ? `'${first && titleOf(first)}'`
    : `these ${entries.length} items`;
  const answer = await showMessage(ownerId, {
    title: isOne ? "Confirm File Delete" : "Confirm Multiple File Delete",
    message: isForever
      ? `Are you sure you want to delete ${what}?`
      : `Are you sure you want to send ${what} to the Recycle Bin?`,
    icon: isForever ? "warning" : "question",
    buttons: ["yes", "no"],
    dismissButton: "no",
  });
  return answer === "yes";
};

export const emptyRecycleBin = async (
  ownerId: WindowId | null,
): Promise<void> => {
  await reportFileErrors(ownerId, "Error Deleting File", async () => {
    const entries = await files.list(RECYCLED);
    if (entries.length === 0) return;
    if (!(await confirmDelete(ownerId, entries, true))) return;
    const { deleteForever } = await loadActions();
    await deleteForever(entries.map(({ path }) => path));
  });
};
