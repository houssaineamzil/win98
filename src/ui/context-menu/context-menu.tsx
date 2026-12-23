import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import type { Point } from "@/shared/geometry";
import type { MenuEntry } from "@/shared/menu";
import { MenuPopup } from "../menu-bar/menu-popup";
import { useDismiss } from "../menu-bar/use-dismiss";
import { useMenuKeyboard } from "../menu-bar/use-menu-keyboard";
import styles from "./context-menu.module.scss";

interface ContextMenuProps {
  readonly point: Point;
  readonly entries: readonly MenuEntry[];
  readonly onClose: () => void;
}

/** A menu at the mouse. Opens to the other side where there is no room. */
export const ContextMenu = ({
  point,
  entries,
  onClose: closeMenu,
}: ContextMenuProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const returnKeyboard = useMenuKeyboard(rootRef);
  const onClose = useCallback(() => {
    returnKeyboard();
    closeMenu();
  }, [returnKeyboard, closeMenu]);
  const [isLeft, setIsLeft] = useState(false);
  const [isUp, setIsUp] = useState(false);
  useDismiss(rootRef, true, onClose);

  useLayoutEffect(() => {
    const popup = rootRef.current?.firstElementChild;
    if (!popup) return;
    const { width, height } = popup.getBoundingClientRect();
    setIsLeft(point.x + width > window.innerWidth);
    setIsUp(point.y + height > window.innerHeight);
  }, [point]);

  useEffect(() => {
    // Escape is only for the menu, not for the program below it.
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      onClose();
    };
    window.addEventListener("keydown", closeOnEscape, true);
    return () => window.removeEventListener("keydown", closeOnEscape, true);
  }, [onClose]);

  return (
    <div
      ref={rootRef}
      role="presentation"
      className={styles.root}
      style={{ left: point.x, top: point.y }}
      data-up={isUp}
      // Leaves the keyboard, and any selected text, where it was.
      onMouseDown={(event) => event.preventDefault()}
    >
      <MenuPopup
        entries={entries}
        onDone={onClose}
        align={isLeft ? "right" : "left"}
      />
    </div>
  );
};
