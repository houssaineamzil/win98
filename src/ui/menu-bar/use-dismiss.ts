import { type RefObject, useEffect } from "react";

/** Closes a menu on Escape or when something else is clicked. */
export const useDismiss = (
  rootRef: RefObject<HTMLElement | null>,
  isOpen: boolean,
  close: () => void,
): void => {
  useEffect(() => {
    if (!isOpen) return;
    const closeFromOutside = (event: MouseEvent) => {
      const isInside =
        event.target instanceof Node && rootRef.current?.contains(event.target);
      if (!isInside) close();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    // Clicking into an embedded page only shows up as losing focus.
    window.addEventListener("blur", close);
    document.addEventListener("mousedown", closeFromOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("blur", close);
      document.removeEventListener("mousedown", closeFromOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [rootRef, isOpen, close]);
};
