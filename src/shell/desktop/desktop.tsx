import { clsx } from "clsx";
import { useEffect, useRef } from "react";
import { useShallow } from "zustand/react/shallow";
import { useSettings } from "@/system/settings";
import { useTaskbar } from "@/system/taskbar";
import { useWindows, type WindowId, windows } from "@/system/windows";
import { Wallpaper } from "@/ui";
import { DialogHost } from "../dialogs/dialog-host";
import styles from "./desktop.module.scss";
import { DesktopIcons } from "./desktop-icons";
import { WindowHost } from "./window-host";

const useOpenWindowIds = (): readonly WindowId[] =>
  useWindows(
    // In the order they were opened, so focusing never remounts a window.
    useShallow((state) => Object.values(state.windows).map(({ id }) => id)),
  );

export const Desktop = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const windowIds = useOpenWindowIds();
  const isWholeScreen = useTaskbar(
    ({ isOnTop, isAutoHidden }) => !isOnTop || isAutoHidden,
  );
  const wallpaper = useSettings((settings) => settings.wallpaper);
  const wallpaperStyle = useSettings((settings) => settings.wallpaperStyle);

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
    <main
      ref={rootRef}
      className={clsx(styles.root, isWholeScreen && styles.wholeScreen)}
    >
      <Wallpaper image={wallpaper} style={wallpaperStyle} />
      <DesktopIcons />
      {windowIds.map((id) => (
        <WindowHost key={id} id={id} />
      ))}
      <DialogHost />
    </main>
  );
};
