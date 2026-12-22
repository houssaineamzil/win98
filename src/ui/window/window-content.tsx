import type { ComponentProps } from "react";
import styles from "./window.module.scss";

/** The sunken area an app draws in. */
export const WindowContent = (props: ComponentProps<"div">) => (
  <div className={styles.content} tabIndex={-1} {...props} />
);
