import { useCallback, useRef, useState } from "react";
import { Button, Icon } from "@/ui";
import { StartMenu } from "../start-menu/start-menu";
import styles from "./taskbar.module.scss";

export const StartButton = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const close = useCallback(() => setIsOpen(false), []);

  return (
    <div
      ref={rootRef}
      className={styles.startWrapper}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Button
        className={styles.start}
        title="Click here to begin."
        onClick={() => setIsOpen(!isOpen)}
        data-active={isOpen}
        aria-expanded={isOpen}
      >
        <Icon name="windows-3" size={16} />
        <b>Start</b>
      </Button>
      {isOpen && <StartMenu containerRef={rootRef} onClose={close} />}
    </div>
  );
};
