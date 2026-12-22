import { type ReactNode, useCallback, useRef, useState } from "react";
import { useDismiss } from "../menu-bar/use-dismiss";
import styles from "./toolbar.module.scss";

interface OverflowButtonProps {
  readonly children: (close: () => void) => ReactNode;
}

/** The `»` at the end of a bar that is too narrow. */
export const OverflowButton = ({ children }: OverflowButtonProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);
  useDismiss(rootRef, isOpen, close);

  return (
    <div ref={rootRef} className={styles.overflow}>
      <button
        type="button"
        title="More"
        className={styles.overflowButton}
        aria-haspopup="true"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
      >
        »
      </button>
      {isOpen && children(close)}
    </div>
  );
};
