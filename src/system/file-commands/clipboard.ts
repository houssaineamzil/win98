import { create } from "zustand";
import type { FilePath } from "@/system/files";

export interface Clipboard {
  readonly paths: readonly FilePath[];
  /** Cut files move when pasted. Copied files stay where they are. */
  readonly isCut: boolean;
}

export const emptyClipboard: Clipboard = { paths: [], isCut: false };

/** Shared by every folder window and the desktop. */
export const useClipboard = create<Clipboard>()(() => emptyClipboard);
