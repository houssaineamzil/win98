import { internetExplorer } from "@/apps";
import type { IconName } from "@/shared/icon-name";
import { windows } from "@/system/windows";
import { Icon, Tooltip } from "@/ui";
import styles from "./taskbar.module.scss";

interface QuickLaunchItem {
  readonly name: string;
  readonly icon: IconName;
  readonly run: () => void;
}

const website = (name: string, icon: IconName, url: string) => ({
  name,
  icon,
  run: () => {
    internetExplorer.launch({ url }, { title: name, icon });
  },
});

const items: readonly QuickLaunchItem[] = [
  website(
    "Navigator",
    "msie1-4",
    "https://web.archive.org/web/1998/https://www.google.com/",
  ),
  website("Outlook", "outlook_express-3", "https://outlook.live.com"),
  website(
    "Channels",
    "channels-5",
    "https://web.archive.org/web/1998/https://www.msn.com/",
  ),
  { name: "Show Desktop", icon: "desktop_old-4", run: windows.minimizeAll },
];

export const QuickLaunch = () => (
  <div className={styles.pinned}>
    {items.map(({ name, icon, run }) => (
      <Tooltip key={name} content={name}>
        <button
          type="button"
          className={styles.pinnedApp}
          onClick={run}
          aria-label={name}
        >
          <Icon name={icon} size={16} />
        </button>
      </Tooltip>
    ))}
  </div>
);
