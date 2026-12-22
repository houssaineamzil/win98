import { defineApp } from "@/system/apps";
import { HOME_PAGE } from "./address";

export interface InternetExplorerArgs {
  readonly url: string;
}

export const internetExplorer = defineApp<InternetExplorerArgs>({
  id: "internet-explorer",
  name: "Internet Explorer",
  icon: "msie1-3",
  defaultArgs: { url: HOME_PAGE },
  window: {
    size: { width: 800, height: 600 },
    minSize: { width: 400, height: 300 },
  },
  load: () => import("./internet-explorer"),
});
