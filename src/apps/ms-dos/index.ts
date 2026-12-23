import { defineApp } from "@/system/apps";

export const msDosPrompt = defineApp({
  id: "ms-dos",
  name: "MS-DOS Prompt",
  icon: "ms_dos-1",
  commands: ["command"],
  defaultArgs: {},
  // 80 by 25 letters. The program then makes the window fit them.
  window: {
    size: { width: 648, height: 426 },
    minSize: { width: 200, height: 100 },
    resizable: false,
    maximizable: false,
  },
  load: () => import("./ms-dos-prompt"),
});
