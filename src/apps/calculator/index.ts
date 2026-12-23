import { defineApp } from "@/system/apps";

export const calculator = defineApp({
  id: "calculator",
  name: "Calculator",
  icon: "calculator-1",
  commands: ["calc"],
  defaultArgs: {},
  // The calculator then makes the window fit its buttons.
  window: {
    size: { width: 264, height: 255 },
    minSize: { width: 200, height: 200 },
    resizable: false,
    maximizable: false,
  },
  load: () => import("./calculator"),
});
