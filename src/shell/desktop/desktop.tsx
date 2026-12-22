import { useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { explorer, notepad } from "@/apps";
import { useSettings } from "@/system/settings";
import { useWindows, type WindowId, windows } from "@/system/windows";
import { DialogHost } from "../dialogs/dialog-host";
import styles from "./desktop.module.scss";
import { DesktopIcon } from "./desktop-icon";
import { WindowHost } from "./window-host";

const desktopApps = [explorer, notepad];

const useOpenWindowIds = (): readonly WindowId[] =>
  useWindows(
    // In the order they were opened, so focusing never remounts a window.
    useShallow((state) => Object.values(state.windows).map(({ id }) => id)),
  );

export const Desktop = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const windowIds = useOpenWindowIds();
  const wallpaper = useSettings((settings) => settings.wallpaper);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const observer = new ResizeObserver(() =>
      windows.setArea({ width: root.clientWidth, height: root.clientHeight }),
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  return (
    <main ref={rootRef} className={styles.root}>
      {wallpaper && <img className={styles.wallpaper} src={wallpaper} alt="" />}
      <div className={styles.view}>
        {desktopApps.map((app) => (
          <DesktopIcon
            key={app.id}
            name={app.name}
            icon={app.icon}
            onOpen={app.open}
          />
        ))}
      </div>
      {windowIds.map((id) => (
        <WindowHost key={id} id={id} />
      ))}
      <DialogHost />
    </main>
  );
};
