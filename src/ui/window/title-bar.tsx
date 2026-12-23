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
  /** Leave this out in dialogs: they only have a Close button. */
  readonly onMinimize?: (() => void) | undefined;
  /** Without it, windows show the button greyed out. */
  readonly onToggleMaximized?: (() => void) | undefined;
  readonly onClose: () => void;
}

interface ControlProps {
  readonly label: string;
  readonly glyph: ReactNode;
  readonly onClick: (() => void) | undefined;
}

const Control = ({ label, glyph, onClick }: ControlProps) => (
  <Button
    isIcon
    className={styles.button}
    onClick={onClick}
    disabled={!onClick}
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
    {icon && <Icon size={16} name={icon} className={styles.icon} />}
    <div className={styles.title}>{title}</div>
    <div className={styles.controls}>
      {onMinimize && (
        <Control
          label="Minimize"
          glyph={<MinimizeGlyph />}
          onClick={onMinimize}
        />
      )}
      {(onMinimize ?? onToggleMaximized) && (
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
