import { defineApp } from "@/system/apps";

export const explorer = defineApp({
  id: "explorer",
  name: "File Explorer",
  icon: "computer_2_cool-1",
  defaultArgs: {},
  window: { size: { width: 768, height: 340 } },
  load: () => import("./explorer"),
});
