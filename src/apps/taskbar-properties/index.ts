import { defineApp } from "@/system/apps";

export const taskbarProperties = defineApp({
  id: "taskbar-properties",
  name: "Taskbar Properties",
  icon: "start_menu_xp-1",
  defaultArgs: {},
  isSingle: true,
  window: {
    size: { width: 404, height: 448 },
    resizable: false,
    minimizable: false,
    maximizable: false,
    isOffTaskbar: true,
  },
  load: () => import("./taskbar-properties"),
});
