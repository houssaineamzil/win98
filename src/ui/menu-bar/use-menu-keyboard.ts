import { type RefObject, useCallback, useEffect, useRef } from "react";
import { pressMenuKey } from "./menu-keys";

/**
 * Gives an open menu the arrows, Enter and letters, whatever has the keyboard.
 * Returns what gives the keyboard back, for when the menu closes.
 */
export const useMenuKeyboard = (
  rootRef: RefObject<HTMLElement | null>,
): (() => void) => {
  const returnTo = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const listen = (event: KeyboardEvent) => {
      const root = rootRef.current;
      if (!root) return;
      const { activeElement } = document;
      if (
        activeElement instanceof HTMLElement &&
        !root.contains(activeElement)
      ) {
        returnTo.current = activeElement;
      }
      if (!pressMenuKey(root, event)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    // Before the program that still has the keyboard.
    window.addEventListener("keydown", listen, true);
    return () => window.removeEventListener("keydown", listen, true);
  }, [rootRef]);

  return useCallback(() => {
    // Something else may have taken it already.
    if (rootRef.current?.contains(document.activeElement)) {
      returnTo.current?.focus();
    }
  }, [rootRef]);
};
