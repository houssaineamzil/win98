import { clsx } from "clsx";
import type { ReactNode } from "react";
import styles from "./window.module.scss";

interface StatusBarProps {
  readonly left?: ReactNode;
  readonly middle?: ReactNode;
  readonly right?: ReactNode;
}

export const StatusBar = ({ left, middle, right }: StatusBarProps) => (
  <div className={styles.statusBar}>
    <div className={clsx(styles.field, styles.left)}>{left}</div>
    <div className={clsx(styles.field, styles.middle)}>{middle}</div>
    <div className={clsx(styles.field, styles.right)}>{right}</div>
  </div>
);
