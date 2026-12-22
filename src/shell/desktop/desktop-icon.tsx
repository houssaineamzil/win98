import { clsx } from "clsx";
import { useEffect, useRef, useState } from "react";
import type { IconName } from "@/shared/icon-name";
import { Icon } from "@/ui";
import styles from "./desktop.module.scss";

interface DesktopIconProps {
  readonly name: string;
  readonly icon: IconName;
  readonly onOpen: () => void;
}

export const DesktopIcon = ({ name, icon, onOpen }: DesktopIconProps) => {
  const rootRef = useRef<HTMLButtonElement>(null);
  const [isSelected, setIsSelected] = useState(false);

  // Stays selected while its window opens, until something else is clicked.
  useEffect(() => {
    if (!isSelected) return;
    const deselect = (event: MouseEvent) => {
      const isInside =
        event.target instanceof Node && rootRef.current?.contains(event.target);
      if (!isInside) setIsSelected(false);
    };
    document.addEventListener("mousedown", deselect, true);
    return () => document.removeEventListener("mousedown", deselect, true);
  }, [isSelected]);

  return (
    <button
      ref={rootRef}
      type="button"
      title={name}
      className={clsx(styles.app, isSelected && styles.focus)}
      onClick={() => setIsSelected(true)}
      onDoubleClick={onOpen}
      onKeyDown={(event) => event.key === "Enter" && onOpen()}
    >
      <Icon name={icon} className={styles.icon} />
      <div className={styles.name}>{name}</div>
    </button>
  );
};
