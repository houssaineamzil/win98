import { clsx } from "clsx";
import type { ComponentProps } from "react";
import styles from "./radio.module.scss";

type RadioProps = Omit<ComponentProps<"input">, "type">;

export const Radio = ({ className, ...props }: RadioProps) => (
  <input type="radio" className={clsx(styles.root, className)} {...props} />
);
