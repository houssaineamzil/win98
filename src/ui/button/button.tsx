import { clsx } from "clsx";
import type { ComponentProps } from "react";
import styles from "./button.module.scss";

interface ButtonProps extends ComponentProps<"button"> {
  /** Square padding, for buttons that only hold an icon. */
  readonly isIcon?: boolean;
}

export const Button = ({
  className,
  isIcon = false,
  type = "button",
  ...props
}: ButtonProps) => (
  <button
    type={type}
    className={clsx(styles.root, isIcon && styles.icon, className)}
    {...props}
  />
);
