import type { ReactNode } from "react";
import type { IconName } from "@/shared/icon-name";
import { Icon } from "../icon/icon";
import styles from "./message.module.scss";

interface MessageProps {
  readonly icon: IconName;
  readonly text: string;
  /** The buttons under the text. */
  readonly children: ReactNode;
}

export const Message = ({ icon, text, children }: MessageProps) => (
  <div className={styles.root}>
    <div className={styles.body}>
      <Icon name={icon} className={styles.icon} />
      <p>
        <bdi>{text}</bdi>
      </p>
    </div>
    <div className={styles.actions}>{children}</div>
  </div>
);
