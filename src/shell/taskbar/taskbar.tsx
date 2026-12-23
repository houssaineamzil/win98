import { clsx } from "clsx";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { IconName } from "@/shared/icon-name";
import { contextMenu, useContextMenu } from "@/system/context-menu";
import { useTaskbar } from "@/system/taskbar";
import { useWindows } from "@/system/windows";
import { Icon, Tooltip } from "@/ui";
import { taskbarEntries } from "../context-menu/taskbar-entries";
import { AppErrorBoundary } from "../desktop/app-error-boundary";
import { Clock } from "./clock";
import { FullScreenButton } from "./full-screen-button";
import { QuickLaunch } from "./quick-launch";
import { StartButton } from "./start-button";
import { TaskButtons } from "./task-buttons";
import styles from "./taskbar.module.scss";

const Toolbars = lazy(() => import("./toolbars/toolbars"));

const trayIcons: readonly { title: string; icon: IconName }[] = [
  { title: "Task Scheduler is not ready.", icon: "time_and_date-1" },
  { title: "Volume", icon: "loudspeaker_rays-1" },
];

/** Without "Always on top", it's in front only while it's used. */
const useIsInFront = () => {
  const rootRef = useRef<HTMLElement>(null);
  const isOnTop = useTaskbar((state) => state.isOnTop);
  const [isUsed, setIsUsed] = useState(true);

  useEffect(() => {
    if (isOnTop) return;
    const press = ({ target }: PointerEvent) =>
      setIsUsed(
        target instanceof Node && rootRef.current?.contains(target) === true,
      );
    document.addEventListener("pointerdown", press, true);
    // A window that comes to the front covers it.
    const stopWatching = useWindows.subscribe((state, before) => {
      if (state.stack !== before.stack) setIsUsed(false);
    });
    return () => {
      document.removeEventListener("pointerdown", press, true);
      stopWatching();
    };
  }, [isOnTop]);

  return { rootRef, isInFront: isOnTop || isUsed };
};

export const Taskbar = () => {
  const { rootRef, isInFront } = useIsInFront();
  const { isAutoHidden, hasClock, toolbars, folders } = useTaskbar();
  const isMenuOpen = useContextMenu((state) => state.menu !== null);
  const hasToolbars =
    toolbars.address ||
    toolbars.links ||
    toolbars.desktop ||
    folders.length > 0;

  return (
    <footer
      ref={rootRef}
      className={clsx(
        styles.root,
        isInFront && styles.inFront,
        isAutoHidden && !isMenuOpen && styles.autoHidden,
      )}
      onContextMenu={(event) => contextMenu.open(event, taskbarEntries())}
    >
      <StartButton />
      <div className={styles.divider} />
      {toolbars.quickLaunch && (
        <>
          <QuickLaunch />
          <div className={styles.divider} />
        </>
      )}
      <TaskButtons />
      {hasToolbars && (
        <AppErrorBoundary fallback={null}>
          <Suspense>
            <Toolbars />
          </Suspense>
        </AppErrorBoundary>
      )}
      <div className={styles.divider} />
      <div className={styles.tray}>
        <div className={styles.icons}>
          <FullScreenButton />
          {trayIcons.map(({ title, icon }) => (
            <Tooltip key={title} content={title}>
              <Icon name={icon} size={16} className={styles.icon} />
            </Tooltip>
          ))}
        </div>
        {hasClock && <Clock />}
      </div>
    </footer>
  );
};
