import { type ReactNode, useCallback, useRef, useState } from "react";
import type { MenuEntry } from "@/shared/menu";
import styles from "./menu-bar.module.scss";
import { MenuPopup } from "./menu-popup";
import { useDismiss } from "./use-dismiss";

interface MenuButtonProps {
  readonly title: string;
  readonly entries: readonly MenuEntry[];
  readonly className?: string | undefined;
  readonly align?: "left" | "right";
  readonly children?: ReactNode;
}

/** A button that opens a menu below it. Disabled while the menu is empty. */
export const MenuButton = ({
  title,
  entries,
  className,
  align = "left",
  children,
}: MenuButtonProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  useDismiss(rootRef, isOpen, close);

  return (
    <div ref={rootRef} className={styles.menuContainer}>
      <button
        type="button"
        title={title}
        className={className}
        disabled={entries.length === 0}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        {children}
      </button>
      {isOpen && <MenuPopup entries={entries} onDone={close} align={align} />}
    </div>
  );
};
