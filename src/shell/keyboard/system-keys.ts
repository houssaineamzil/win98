import { isBrowserKey, letterOf } from "@/shared/browser-keys";
import {
  canBeFullScreen,
  toggleFullScreen,
  useFullScreen,
  watchFullScreen,
} from "@/system/full-screen";
import { activeWindowId, useWindows, windows } from "@/system/windows";
import { enterMenuBar } from "@/ui";
import { toggleStartMenu } from "../start-menu/use-start-menu";
import { watchFrames } from "./watch-frames";

const isMac = () => /Mac|iPhone|iPad/.test(navigator.userAgent);

/** Works for elements of an embedded page too, which has classes of its own. */
const isInText = (event: KeyboardEvent): boolean =>
  event
    .composedPath()
    .some(
      (target) =>
        "matches" in target &&
        typeof target.matches === "function" &&
        target.matches("input, textarea, [contenteditable]"),
    );

const isForBrowser = (event: KeyboardEvent): boolean =>
  event.type === "keydown" &&
  isBrowserKey(event, { isInText: isInText(event), isMac: isMac() });

/** The window that has the keyboard, unless a dialog is waiting. */
const freeWindow = () => {
  const state = useWindows.getState();
  const id = activeWindowId(state);
  const active = id && state.windows[id];
  return active && !active.dialogCount ? active : null;
};

const goToMenus = (letter: string | null): boolean => {
  if (!freeWindow()) return false;
  const frame = document.querySelector('[role="region"][data-active="true"]');
  return frame !== null && enterMenuBar(frame, letter);
};

const leaveMenus = (): boolean => {
  const { activeElement } = document;
  if (!activeElement?.closest('[role="menubar"]')) return false;
  activeElement.dispatchEvent(
    new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
  );
  return true;
};

/** Keys that belong to Windows, whatever program is open. */
const runSystemKey = (event: KeyboardEvent): boolean => {
  const { key, altKey, ctrlKey, metaKey, shiftKey } = event;
  if (metaKey || shiftKey) return false;
  if (ctrlKey) {
    if (key !== "Escape" || altKey) return false;
    toggleStartMenu();
    return true;
  }
  if (altKey) {
    if (key === "F4") {
      const active = freeWindow();
      if (active) void windows.requestClose(active.id);
      return true;
    }
    const letter = isMac() ? null : letterOf(event);
    return letter !== null && goToMenus(letter);
  }
  if (key === "F10") return leaveMenus() || goToMenus(null);
  if (key === "F11" && canBeFullScreen()) {
    void toggleFullScreen();
    return true;
  }
  return false;
};

/** A key like Alt that does something when it's pressed by itself. */
const createTap = (run: () => boolean) => {
  let isAlone = false;
  return {
    press: () => {
      isAlone = true;
    },
    cancel: () => {
      isAlone = false;
    },
    release: () => {
      const wasAlone = isAlone;
      isAlone = false;
      return wasAlone && run();
    },
  };
};

const listenToKeys = (): (() => void) => {
  const alt = createTap(() => leaveMenus() || goToMenus(null));
  const windowsKey = createTap(() => {
    if (!useFullScreen.getState().hasEveryKey) return false;
    toggleStartMenu();
    return true;
  });
  /** Of keys in other pages. They no longer tell where someone typed. */
  const copies = new WeakSet<Event>();
  const cancelTaps = () => {
    alt.cancel();
    windowsKey.cancel();
  };

  const handleDown = (event: KeyboardEvent) => {
    if (event.repeat && (event.key === "Alt" || event.key === "Meta")) return;
    cancelTaps();
    if (event.key === "Alt" && !isMac()) {
      if (!event.ctrlKey && !event.shiftKey) alt.press();
      return;
    }
    if (event.key === "Meta") {
      windowsKey.press();
      return;
    }
    if (event.defaultPrevented) return;
    if (runSystemKey(event) || (!copies.has(event) && isForBrowser(event))) {
      event.preventDefault();
    }
  };
  const handleUp = (event: KeyboardEvent) => {
    const tap =
      event.key === "Alt" ? alt : event.key === "Meta" ? windowsKey : null;
    if (tap?.release()) event.preventDefault();
  };

  /** Presses a key of another page again on its frame, for its window and us. */
  const pass = (frame: HTMLIFrameElement, event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    const copy = new KeyboardEvent(event.type, {
      key: event.key,
      code: event.code,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      repeat: event.repeat,
      bubbles: true,
      cancelable: true,
    });
    copies.add(copy);
    frame.dispatchEvent(copy);
    if (copy.defaultPrevented || isForBrowser(event)) event.preventDefault();
  };

  window.addEventListener("keydown", handleDown);
  window.addEventListener("keyup", handleUp);
  window.addEventListener("blur", cancelTaps);
  window.addEventListener("pointerdown", cancelTaps, true);
  const stopWatching = watchFrames((frame, page) => {
    const passOn = (event: KeyboardEvent) => pass(frame, event);
    page.addEventListener("keydown", passOn);
    page.addEventListener("keyup", passOn);
    page.addEventListener("pointerdown", cancelTaps, true);
  });
  return () => {
    window.removeEventListener("keydown", handleDown);
    window.removeEventListener("keyup", handleUp);
    window.removeEventListener("blur", cancelTaps);
    window.removeEventListener("pointerdown", cancelTaps, true);
    stopWatching();
  };
};

/** Keeps the shortcuts of the browser away from people using Windows. */
export const startSystemKeys = (): (() => void) => {
  const stopListening = listenToKeys();
  const stopWatching = watchFullScreen();
  return () => {
    stopListening();
    stopWatching();
  };
};
