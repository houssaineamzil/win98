import { clsx } from "clsx";
import type { ComponentProps } from "react";
import styles from "./window.module.scss";

/** The sunken white area that holds a document. */
export const Viewport = ({ className, ...props }: ComponentProps<"div">) => (
  <div className={clsx(styles.viewport, className)} {...props} />
);
