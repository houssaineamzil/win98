import type { MouseEvent as ReactMouseEvent } from "react";
import { create } from "zustand";
import type { Point } from "@/shared/geometry";
import type { MenuEntry } from "@/shared/menu";

interface OpenMenu {
  /** New each time, so opening it elsewhere starts over. */
  readonly id: number;
  readonly point: Point;
  readonly entries: readonly MenuEntry[];
}

export const useContextMenu = create<{ readonly menu: OpenMenu | null }>()(
  () => ({ menu: null }),
);

let lastId = 0;

export const contextMenu = {
  /** Shows a menu at the mouse, unless something inside already did. */
  open: (
    event: MouseEvent | ReactMouseEvent,
    entries: readonly MenuEntry[],
  ): void => {
    if (event.defaultPrevented) return;
    event.preventDefault();
    lastId += 1;
    useContextMenu.setState({
      menu: {
        id: lastId,
        point: { x: event.clientX, y: event.clientY },
        entries,
      },
    });
  },
  close: (): void => useContextMenu.setState({ menu: null }),
};
