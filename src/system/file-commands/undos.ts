import { create } from "zustand";
import type { Undo } from "./file-actions";

const MOST = 50;

/** Shared, as a file can go from one window to another. Newest last. */
export const useUndos = create<{ readonly undos: readonly Undo[] }>()(() => ({
  undos: [],
}));

export const rememberUndo = (undo: Undo): void =>
  useUndos.setState(({ undos }) => ({
    undos: [...undos, undo].slice(-MOST),
  }));

export const takeUndo = (undo: Undo): void =>
  useUndos.setState(({ undos }) => ({
    undos: undos.filter((other) => other !== undo),
  }));
