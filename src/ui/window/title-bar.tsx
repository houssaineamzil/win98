import type { ReactNode } from "react";
import type { IconName } from "@/shared/icon-name";
import { Button } from "../button/button";
import { Icon } from "../icon/icon";
import {
  CloseGlyph,
  MaximizeGlyph,
  MinimizeGlyph,
  RestoreGlyph,
} from "./title-bar-icons";
import styles from "./window.module.scss";

export interface TitleBarProps {
  readonly title: string;
  readonly icon?: IconName | undefined;
  readonly isMaximized?: boolean;
  /** Leave an action out to hide its button. */
  readonly onMinimize?: (() => void) | undefined;
  readonly onToggleMaximized?: (() => void) | undefined;
  readonly onClose: () => void;
}

interface ControlProps {
  readonly label: string;
  readonly glyph: ReactNode;
  readonly onClick: () => void;
}

const Control = ({ label, glyph, onClick }: ControlProps) => (
  <Button
    isIcon
    className={styles.button}
    onClick={onClick}
    aria-label={label}
    title={label}
  >
    {glyph}
  </Button>
);

export const TitleBar = ({
  title,
  icon,
  isMaximized = false,
  onMinimize,
  onToggleMaximized,
  onClose,
}: TitleBarProps) => (
  <div className={styles.titleBar}>
    <div className={styles.titleWrapper}>
      {icon && <Icon size={16} name={icon} className={styles.icon} />}
      <div className={styles.title}>{title}</div>
    </div>
    <div className={styles.controls}>
      {onMinimize && (
        <Control
          label="Minimize"
          glyph={<MinimizeGlyph />}
          onClick={onMinimize}
        />
      )}
      {onToggleMaximized && (
        <Control
          label={isMaximized ? "Restore" : "Maximize"}
          glyph={isMaximized ? <RestoreGlyph /> : <MaximizeGlyph />}
          onClick={onToggleMaximized}
        />
      )}
      <Control label="Close" glyph={<CloseGlyph />} onClick={onClose} />
    </div>
  </div>
);
