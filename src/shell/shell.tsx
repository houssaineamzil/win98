"use client";

import { useEffect } from "react";
import { apps } from "@/apps";
import { installApps } from "@/system/apps";
import { warnAboutUnsavedWork } from "@/system/session";
import { loadSettings } from "@/system/settings";
import { ContextMenuHost } from "./context-menu/context-menu-host";
import { Desktop } from "./desktop/desktop";
import { ScreenSaverHost } from "./screen-saver/screen-saver-host";
import { Taskbar } from "./taskbar/taskbar";
import { WindowSwitcher } from "./window-switcher/window-switcher";

installApps(apps);

/** Windows itself: starts the system and draws everything around the apps. */
export const Shell = () => {
  useEffect(() => {
    void loadSettings();
    return warnAboutUnsavedWork();
  }, []);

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
