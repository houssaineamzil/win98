import { defineApp } from "@/system/apps";

export const displayProperties = defineApp({
  id: "display-properties",
  name: "Display Properties",
  icon: "display_properties-1",
  defaultArgs: {},
  isSingle: true,
  window: {
    size: { width: 404, height: 462 },
    resizable: false,
    minimizable: false,
    maximizable: false,
    isOffTaskbar: true,
  },
  load: () => import("./display-properties"),
});
