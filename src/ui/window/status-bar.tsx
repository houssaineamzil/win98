import { clsx } from "clsx";
import type { ReactNode } from "react";
import { Icon } from "../icon/icon";
import styles from "./window.module.scss";

interface StatusBarProps {
  readonly left?: ReactNode;
  readonly middle?: ReactNode;
  readonly right?: ReactNode;
  /** Takes over the whole bar while it isn't `null`. */
  readonly message?: string | null;
}

export const StatusBar = ({
  left,
  middle,
  right,
  message = null,
}: StatusBarProps) => (
  <div className={styles.statusBar}>
    {message === null ? (
      <>
        <div className={clsx(styles.field, styles.left)}>{left}</div>
        <div className={clsx(styles.field, styles.middle)}>{middle}</div>
        <div className={clsx(styles.field, styles.right)}>{right}</div>
      </>
    ) : (
      <div className={styles.message}>
        <Icon name="computer_explorer-1" size={16} />
        {message}
      </div>
    )}
  </div>
);
