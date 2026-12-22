import { clsx } from "clsx";
import type { ComponentProps } from "react";
import type { IconName } from "@/shared/icon-name";
import { Icon } from "../icon/icon";
import styles from "./text-input.module.scss";

interface TextInputProps extends ComponentProps<"input"> {
  readonly icon?: IconName;
}

export const TextInput = ({ className, icon, ...props }: TextInputProps) => (
  <div className={clsx(styles.root, className)}>
    {icon && <Icon name={icon} size={16} className={styles.icon} />}
    <input type="text" {...props} />
  </div>
);
