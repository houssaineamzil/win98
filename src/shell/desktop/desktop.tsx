import { clsx } from "clsx";
import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { contextMenu } from "@/system/context-menu";
import { useSettings } from "@/system/settings";
import { useTaskbar } from "@/system/taskbar";
import { useWindows, type WindowId, windows } from "@/system/windows";
import { IconView, type Selection } from "@/ui";
import {
  desktopEntries,
  desktopIconEntries,
} from "../context-menu/desktop-entries";
import { DialogHost } from "../dialogs/dialog-host";
import styles from "./desktop.module.scss";
import { desktopItems } from "./desktop-items";
import { WindowHost } from "./window-host";

const DesktopIcons = () => {
  const [selection, setSelection] = useState<Selection>(new Set());
  return (
    <IconView
      label="Desktop"
      mode="desktop"
      items={desktopItems}
      selection={selection}
      onSelect={setSelection}
      onOpen={(id) => desktopItems.find((item) => item.id === id)?.open()}
      onMenu={(event, id) => {
        const item = desktopItems.find((other) => other.id === id);
        contextMenu.open(
          event,
          item
            ? desktopIconEntries(() => item.open(), item.isShortcut ?? false)
            : desktopEntries(() => setSelection(new Set())),
        );
      }}
    />
  );
};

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
      {wallpaper && wallpaperStyle === "stretch" && (
        <img className={styles.wallpaper} src={wallpaper} alt="" />
      )}
      {wallpaper && wallpaperStyle !== "stretch" && (
        <div
          className={clsx(styles.wallpaper, styles[wallpaperStyle])}
          style={{ backgroundImage: `url("${wallpaper}")` }}
        />
      )}
      <DesktopIcons />
      {windowIds.map((id) => (
        <WindowHost key={id} id={id} />
      ))}
      <DialogHost />
    </main>
  );
};
