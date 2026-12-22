import { useMemo } from "react";
import { command, type Menu, separator } from "@/shared/menu";
import { useWindowId, useWindowMenus, windows } from "@/system/windows";

/** An empty window for now: browsing files is the next app to build. */
const Explorer = () => {
  const windowId = useWindowId();
  const menus = useMemo<readonly Menu[]>(
    () => [
      {
        label: "&File",
        entries: [
          command("&New"),
          command("&Open..."),
          command("&Save"),
          command("Save As..."),
          separator,
          command("&Close", () => void windows.requestClose(windowId)),
        ],
      },
      {
        label: "&Edit",
        entries: [
          command("&Undo"),
          command("Cu&t"),
          command("&Copy"),
          command("&Paste"),
          command("Select &All"),
        ],
      },
      {
        label: "&View",
        entries: [
          command("Toolbar"),
          command("Status Bar"),
          separator,
          command("&Refresh"),
        ],
      },
      {
        label: "&Help",
        entries: [command("&Help Topics"), separator, command("&About")],
      },
    ],
    [windowId],
  );
  useWindowMenus(menus);
  return null;
};

export default Explorer;
