import type { ReactNode } from "react";
import styles from "./window.module.scss";

interface FramelessWindowProps {
  readonly title: string;
  readonly zIndex: number;
  readonly isHidden: boolean;
  readonly isBlocked: boolean;
  readonly onFocus: () => void;
  /** What this window stands for when something is dropped on it. */
  readonly dropTarget?: string | undefined;
  readonly children: ReactNode;
}

/** For programs that draw their own windows. Clicks beside those go through. */
export const FramelessWindow = ({
  title,
  zIndex,
  isHidden,
  isBlocked,
  onFocus,
  dropTarget,
  children,
}: FramelessWindowProps) => (
  <div
    className={styles.frameless}
    style={{ zIndex, display: isHidden ? "none" : undefined }}
    role="region"
    aria-label={title}
    inert={isBlocked}
    data-drop-target={dropTarget}
    onPointerDownCapture={onFocus}
  >
    {children}
  </div>
);
