import { lazy, Suspense, useEffect, useRef } from "react";
import { Button, Icon } from "@/ui";
import {
  closeStartMenu,
  toggleStartMenu,
  useStartMenu,
} from "../start-menu/use-start-menu";
import styles from "./taskbar.module.scss";

const loadStartMenu = async () => ({
  default: (await import("../start-menu/start-menu")).StartMenu,
});
const StartMenu = lazy(loadStartMenu);

export const StartButton = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const { isOpen } = useStartMenu();
  // Right after the desktop shows, so it opens at once.
  useEffect(() => void loadStartMenu(), []);

  return (
    <div
      ref={rootRef}
      className={styles.startWrapper}
      onContextMenu={(event) => event.preventDefault()}
    >
      <Button
        className={styles.start}
        title="Click here to begin."
        onClick={toggleStartMenu}
        data-active={isOpen}
        aria-expanded={isOpen}
      >
        <Icon name="windows-3" size={16} />
        <b>Start</b>
      </Button>
      {isOpen && (
        <Suspense>
          <StartMenu containerRef={rootRef} onClose={closeStartMenu} />
        </Suspense>
      )}
    </div>
  );
};
