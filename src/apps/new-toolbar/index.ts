import { defineApp } from "@/system/apps";

export const newToolbar = defineApp({
  id: "new-toolbar",
  name: "New Toolbar",
  icon: "directory_closed-1",
  defaultArgs: {},
  isSingle: true,
  window: {
    size: { width: 330, height: 340 },
    resizable: false,
    minimizable: false,
    maximizable: false,
    isOffTaskbar: true,
  },
  load: () => import("./new-toolbar"),
});
