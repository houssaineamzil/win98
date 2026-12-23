import { clsx } from "clsx";
import type { ComponentProps } from "react";
import styles from "./group-box.module.scss";

interface GroupBoxProps extends ComponentProps<"fieldset"> {
  readonly label: string;
}

/** A thin frame with a title, around options that belong together. */
export const GroupBox = ({
  label,
  className,
  children,
  ...props
}: GroupBoxProps) => (
  <fieldset className={clsx(styles.root, className)} {...props}>
    <legend>{label}</legend>
    {children}
  </fieldset>
);
