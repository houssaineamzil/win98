import type { ReactNode } from "react";
import styles from "./monitor.module.scss";

/** The size of its screen. */
export const SCREEN_WIDTH = 152;

/** A little monitor that shows what the real one will look like. */
export const Monitor = ({ children }: { readonly children: ReactNode }) => (
  <div className={styles.root} aria-hidden="true">
    <div className={styles.case}>
      <div className={styles.screen}>{children}</div>
      <span className={styles.light} />
    </div>
    <div className={styles.neck} />
    <div className={styles.foot} />
  </div>
);
