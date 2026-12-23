import { clsx } from "clsx";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useSettings } from "@/system/settings";
import { useTaskbar } from "@/system/taskbar";
import { windows } from "@/system/windows";
import { Wallpaper } from "@/ui";
import styles from "./desktop.module.scss";
import { DesktopIcons } from "./desktop-icons";

/** Downloaded right after the desktop shows: nothing is open before that. */
const OpenWindows = lazy(async () => ({
  default: (await import("./open-windows")).OpenWindows,
}));

export const Desktop = () => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isStarted, setIsStarted] = useState(false);
  const isWholeScreen = useTaskbar(
    ({ isOnTop, isAutoHidden }) => !isOnTop || isAutoHidden,
  );
  const wallpaper = useSettings((settings) => settings.wallpaper);
  const wallpaperStyle = useSettings((settings) => settings.wallpaperStyle);

  useEffect(() => setIsStarted(true), []);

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
      {isStarted && (
        <Suspense>
          <OpenWindows />
        </Suspense>
      )}
    </main>
  );
};
