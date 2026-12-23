import { defineScreenSaver } from "@/system/apps";

export const pipes = defineScreenSaver({
  id: "pipes",
  name: "3D Pipes",
  icon: "pipes-1",
  commands: ["sspipes"],
  load: () => import("./pipes"),
});
