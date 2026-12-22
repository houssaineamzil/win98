import { clsx } from "clsx";
import type { ComponentProps } from "react";
import styles from "./text-area.module.scss";

export const TextArea = ({
  className,
  ...props
}: ComponentProps<"textarea">) => (
  <textarea className={clsx(styles.root, className)} {...props} />
);
