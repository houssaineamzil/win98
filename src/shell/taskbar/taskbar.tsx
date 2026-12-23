import type { IconName } from "@/shared/icon-name";
import { contextMenu } from "@/system/context-menu";
import { Icon, Tooltip } from "@/ui";
import { taskbarEntries } from "../context-menu/taskbar-entries";
import { Clock } from "./clock";
import { QuickLaunch } from "./quick-launch";
import { StartButton } from "./start-button";
import { TaskButtons } from "./task-buttons";
import styles from "./taskbar.module.scss";

const trayIcons: readonly { title: string; icon: IconName }[] = [
  { title: "Task Scheduler is not ready.", icon: "time_and_date-1" },
  { title: "Volume", icon: "loudspeaker_rays-1" },
];

export const Taskbar = () => (
  <footer
    className={styles.root}
    onContextMenu={(event) => contextMenu.open(event, taskbarEntries())}
  >
    <StartButton />
    <div className={styles.divider} />
    <QuickLaunch />
    <div className={styles.divider} />
    <TaskButtons />
    <div className={styles.divider} />
    <div className={styles.tray}>
      <div className={styles.icons}>
        {trayIcons.map(({ title, icon }) => (
          <Tooltip key={title} content={title}>
            <Icon name={icon} size={16} className={styles.icon} />
          </Tooltip>
        ))}
      </div>
      <Clock />
    </div>
  </footer>
);
