import { clsx } from "clsx";
import type { ComponentProps } from "react";
import styles from "./select.module.scss";

export const Select = ({ className, ...props }: ComponentProps<"select">) => (
  <select className={clsx(styles.root, className)} {...props} />
);
