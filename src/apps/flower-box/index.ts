import { defineScreenSaver } from "@/system/apps";

export const flowerBox = defineScreenSaver({
  id: "flower-box",
  name: "3D Flower Box",
  icon: "pipes-1",
  commands: ["ssflwbox"],
  load: () => import("./flower-box"),
});
