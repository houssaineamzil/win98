import type { ComponentProps } from "react";
import styles from "./window.module.scss";

/** Everything below the menus. Belongs to the app. */
export const WindowContent = (props: ComponentProps<"div">) => (
  <div className={styles.content} tabIndex={-1} {...props} />
);
