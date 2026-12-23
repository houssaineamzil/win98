import type { ReactNode } from "react";
import { create } from "zustand";

interface ScreenSaverState {
  /** What fills the screen, or `null` while nothing runs. */
  readonly content: ReactNode | null;
}

export const useScreenSaver = create<ScreenSaverState>()(() => ({
  content: null,
}));

export const screenSaver = {
  start: (content: ReactNode): void => useScreenSaver.setState({ content }),
  stop: (): void => useScreenSaver.setState({ content: null }),
};
