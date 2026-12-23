import { defineApp } from "@/system/apps";

export const solitaire = defineApp({
  id: "solitaire",
  name: "Solitaire",
  icon: "game_solitaire-1",
  commands: ["sol"],
  defaultArgs: {},
  window: {
    size: { width: 593, height: 451 },
    minSize: { width: 530, height: 260 },
  },
  load: () => import("./solitaire"),
});
