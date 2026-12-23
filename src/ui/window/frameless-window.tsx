import type { ReactNode } from "react";
import styles from "./window.module.scss";

interface FramelessWindowProps {
  readonly title: string;
  readonly zIndex: number;
  readonly isHidden: boolean;
  readonly isBlocked: boolean;
  readonly onFocus: () => void;
  readonly children: ReactNode;
}

/** For programs that draw their own windows. Clicks beside those go through. */
export const FramelessWindow = ({
  title,
  zIndex,
  isHidden,
  isBlocked,
  onFocus,
  children,
}: FramelessWindowProps) => (
  <div
    className={styles.frameless}
    style={{ zIndex, display: isHidden ? "none" : undefined }}
    role="region"
    aria-label={title}
    inert={isBlocked}
    onPointerDownCapture={onFocus}
  >
    {children}
  </div>
);
