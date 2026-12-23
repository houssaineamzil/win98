"use client";

import { useEffect } from "react";
import { apps } from "@/apps";
import { installApps } from "@/system/apps";
import { loadScreenSaver } from "@/system/screen-saver";
import { warnAboutUnsavedWork } from "@/system/session";
import { loadSettings } from "@/system/settings";
import { loadTaskbar } from "@/system/taskbar";
import { ContextMenuHost } from "./context-menu/context-menu-host";
import { Desktop } from "./desktop/desktop";
import { useSystemKeys } from "./keyboard/use-system-keys";
import { ScreenSaverHost } from "./screen-saver/screen-saver-host";
import { Taskbar } from "./taskbar/taskbar";
import { WindowSwitcher } from "./window-switcher/window-switcher";

installApps(apps);

/** Windows itself: starts the system and draws everything around the apps. */
export const Shell = () => {
  useEffect(() => {
    void loadSettings();
    void loadTaskbar();
    void loadScreenSaver();
    return warnAboutUnsavedWork();
  }, []);

  useSystemKeys();

  return (
    <>
      <Desktop />
      <Taskbar />
      <WindowSwitcher />
      <ContextMenuHost />
      <ScreenSaverHost />
    </>
  );
};
