import { create } from "zustand";
import type { Point } from "@/shared/geometry";
import type { FilePath } from "@/system/files";

interface Dropped {
  /** The files as they are named after the drop. */
  readonly places: ReadonlyMap<FilePath, Point>;
}

/** Where files were last let go on the screen, for whoever shows them there. */
export const useDropped = create<Dropped>()(() => ({ places: new Map() }));
