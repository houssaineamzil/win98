import { clsx } from "clsx";
import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import {
  calculator,
  explorer,
  flowerBox,
  internetExplorer,
  minesweeper,
  msDosPrompt,
  notepad,
  paint,
  pinball,
  pipes,
  solitaire,
  soundRecorder,
  winamp,
} from "@/apps";
import { folderIcon, type InstalledApp } from "@/system/apps";
import { contextMenu } from "@/system/context-menu";
import {
  DOCUMENTS,
  type FilePath,
  folderTitle,
  NETWORK,
  PICTURES,
  RECYCLED,
} from "@/system/files";
import { useSettings } from "@/system/settings";
import { useWindows, type WindowId, windows } from "@/system/windows";
import { IconView, type IconViewItem, type Selection } from "@/ui";
import {
  desktopEntries,
  desktopIconEntries,
} from "../context-menu/desktop-entries";
import { DialogHost } from "../dialogs/dialog-host";
import styles from "./desktop.module.scss";
import { WindowHost } from "./window-host";

interface DesktopItem extends IconViewItem {
  readonly open: () => WindowId | null;
}

const app = (
  { id, name, icon, open }: InstalledApp,
  options: Pick<IconViewItem, "isShortcut"> = {},
): DesktopItem => ({ id, name, icon, open, ...options });

const folder = (path: FilePath): DesktopItem => {
  const name = folderTitle(path);
  const icon = folderIcon(path);
  return {
    id: path,
    name,
    icon,
    open: () => explorer.launch({ address: path }, { title: name, icon }),
  };
};

/** In the order of the reference. Programs join as they are built. */
const items: readonly DesktopItem[] = [
  app(explorer),
  folder(DOCUMENTS),
  folder(NETWORK),
  folder(RECYCLED),
  folder(PICTURES),
  app(internetExplorer),
  app(paint, { isShortcut: true }),
  app(minesweeper, { isShortcut: true }),
  app(soundRecorder, { isShortcut: true }),
  app(solitaire, { isShortcut: true }),
  app(notepad, { isShortcut: true }),
  app(winamp, { isShortcut: true }),
  app(pipes, { isShortcut: true }),
  app(flowerBox, { isShortcut: true }),
  app(msDosPrompt, { isShortcut: true }),
  app(calculator, { isShortcut: true }),
  app(pinball, { isShortcut: true }),
];

const DesktopIcons = () => {
  const [selection, setSelection] = useState<Selection>(new Set());
  return (
    <IconView
      label="Desktop"
      mode="desktop"
      items={items}
      selection={selection}
      onSelect={setSelection}
      onOpen={(id) => items.find((item) => item.id === id)?.open()}
      onMenu={(event, id) => {
        const item = items.find((other) => other.id === id);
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
    <main ref={rootRef} className={styles.root}>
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
