import { useCallback, useState } from "react";
import type { Rect } from "@/shared/geometry";
import { useWindows, type WindowRecord } from "@/system/windows";
import { taskButtonId } from "../taskbar/task-button-id";

type Placement = "normal" | "maximized" | "minimized";

const EDGE = 4;
const TITLE_BAR_HEIGHT = 18;

const placementOf = (window: WindowRecord): Placement => {
  if (window.isMinimized) return "minimized";
  return window.isMaximized ? "maximized" : "normal";
};

const titleBarAt = (placement: Placement, window: WindowRecord): Rect => {
  const { frame, id } = window;
  const height = TITLE_BAR_HEIGHT;
  switch (placement) {
    case "normal":
      return {
        x: frame.x + EDGE,
        y: frame.y + EDGE,
        width: frame.width - 2 * EDGE,
        height,
      };
    case "maximized":
      return {
        x: 0,
        y: 0,
        width: useWindows.getState().area?.width ?? frame.width,
        height,
      };
    case "minimized": {
      const button = document.getElementById(taskButtonId(id));
      return button?.getBoundingClientRect() ?? { ...frame, height };
    }
  }
};

const prefersNoMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * Keeps a window looking the way it was until its title bar has flown to the
 * new place, as Windows 98 does. The window's real state changes at once.
 */
export const useTitleBarFlight = (record: WindowRecord | undefined) => {
  const target = record ? placementOf(record) : "normal";
  const [shown, setShown] = useState(target);
  const land = useCallback(() => setShown(target), [target]);

  const isFlying = shown !== target && !prefersNoMotion();
  const placement = isFlying ? shown : target;
  // Without motion nothing lands, so catch up right away.
  if (shown !== target && !isFlying) setShown(target);

  return {
    isMinimized: placement === "minimized",
    isMaximized: placement === "maximized",
    flight:
      record && isFlying
        ? {
            key: `${shown}-${target}`,
            from: titleBarAt(shown, record),
            to: titleBarAt(target, record),
            onLanded: land,
          }
        : null,
  };
};
