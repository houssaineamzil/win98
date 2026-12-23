import { create } from "zustand";

declare global {
  interface Navigator {
    /** Only in browsers made from Chromium. */
    readonly keyboard?: {
      readonly lock?: () => Promise<void>;
      readonly unlock?: () => void;
    };
  }
}

interface FullScreen {
  readonly isOn: boolean;
  /** Keys like Ctrl+W, Alt+Tab and the Windows key come here too. */
  readonly hasEveryKey: boolean;
}

const off: FullScreen = { isOn: false, hasEveryKey: false };

export const useFullScreen = create<FullScreen>()(() => off);

/** Phones can't, and neither can a page inside some other pages. */
export const canBeFullScreen = (): boolean => document.fullscreenEnabled;

/** The browser may refuse, or ask the person. Then keys work as in a tab. */
const lockKeys = async (): Promise<boolean> => {
  try {
    if (!navigator.keyboard?.lock) return false;
    await navigator.keyboard.lock();
    return true;
  } catch {
    return false;
  }
};

/** Only works right after a click or a key. */
export const toggleFullScreen = async (): Promise<void> => {
  if (document.fullscreenElement) {
    await document.exitFullscreen();
    return;
  }
  // Both at once: a click allows this only for a moment.
  const locking = lockKeys();
  try {
    await document.documentElement.requestFullscreen();
  } catch {
    navigator.keyboard?.unlock?.();
    return;
  }
  const hasEveryKey = await locking;
  if (document.fullscreenElement) useFullScreen.setState({ hasEveryKey });
};

/** People can also leave with Escape, without asking us. */
export const watchFullScreen = (): (() => void) => {
  const update = () => {
    if (document.fullscreenElement) {
      useFullScreen.setState({ isOn: true });
      return;
    }
    navigator.keyboard?.unlock?.();
    useFullScreen.setState(off);
  };
  document.addEventListener("fullscreenchange", update);
  return () => document.removeEventListener("fullscreenchange", update);
};
