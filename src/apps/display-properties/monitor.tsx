import type { ComponentProps } from "react";
import { Wallpaper } from "@/ui";
import styles from "./monitor.module.scss";

const WIDTH = 152;

/** The little screen that shows what the desktop will look like. */
export const Monitor = (wallpaper: ComponentProps<typeof Wallpaper>) => {
  // As wide as the real desktop, then made smaller: every size is right.
  const width = window.innerWidth;
  return (
    <div className={styles.root} aria-hidden="true">
      <div className={styles.case}>
        <div className={styles.screen}>
          <div
            className={styles.desktop}
            style={{ width, scale: String(WIDTH / width) }}
          >
            <Wallpaper {...wallpaper} />
          </div>
        </div>
        <span className={styles.light} />
      </div>
      <div className={styles.neck} />
      <div className={styles.foot} />
    </div>
  );
};
