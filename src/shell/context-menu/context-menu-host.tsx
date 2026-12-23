import { useEffect } from "react";
import { contextMenu, useContextMenu } from "@/system/context-menu";
import { ContextMenu } from "@/ui";
import { isTextField, textEntries } from "./text-entries";

/** Shows the open right-click menu, and never the browser's own. */
export const ContextMenuHost = () => {
  const menu = useContextMenu((state) => state.menu);

  useEffect(() => {
    // On the window, so everything in the page had its turn before.
    const handle = (event: MouseEvent) => {
      if (isTextField(event.target)) {
        contextMenu.open(event, textEntries(event.target));
      }
      event.preventDefault();
    };
    window.addEventListener("contextmenu", handle);
    return () => window.removeEventListener("contextmenu", handle);
  }, []);

  return (
    menu && (
      <ContextMenu
        key={menu.id}
        point={menu.point}
        entries={menu.entries}
        onClose={contextMenu.close}
      />
    )
  );
};
