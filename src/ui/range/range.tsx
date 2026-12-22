import { clsx } from "clsx";
import type { ComponentProps } from "react";
import styles from "./range.module.scss";

type RangeProps = Omit<ComponentProps<"input">, "type">;

export const Range = ({ className, ...props }: RangeProps) => (
  <input type="range" className={clsx(styles.root, className)} {...props} />
);
