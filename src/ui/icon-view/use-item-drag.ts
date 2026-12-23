import {
  type MouseEvent as ReactMouseEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Point } from "@/shared/geometry";

/** A hand is never perfectly still: less than this is a click. */
const THRESHOLD = 4;

export interface ItemDrop {
  readonly ids: readonly string[];
  readonly by: Point;
  readonly at: Point;
}

interface Drag {
  readonly by: Point;
  /** Where each dragged item was. */
  readonly from: ReadonlyMap<string, Point>;
}

/** Drags the selected items. They stay in place until they are dropped. */
export const useItemDrag = (
  rootRef: RefObject<HTMLElement | null>,
  onDrop: ((drop: ItemDrop) => void) | undefined,
) => {
  const [drag, setDrag] = useState<Drag | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const startDrag = (
    start: ReactMouseEvent<HTMLElement>,
    ids: ReadonlySet<string>,
    /** When it was only a click after all. */
    onClick: () => void,
  ) => {
    const root = rootRef.current;
    if (!root || !onDrop) return;
    stop.current?.();
    const from = new Map<string, Point>();
    for (const item of root.querySelectorAll<HTMLElement>("[data-item]")) {
      const id = item.dataset.item;
      if (id && ids.has(id)) {
        from.set(id, { x: item.offsetLeft, y: item.offsetTop });
      }
    }
    let isDragging = false;
    const distance = ({ clientX, clientY }: MouseEvent): Point => ({
      x: clientX - start.clientX,
      y: clientY - start.clientY,
    });

    const move = (event: MouseEvent) => {
      const by = distance(event);
      isDragging ||= Math.hypot(by.x, by.y) >= THRESHOLD;
      if (isDragging) setDrag({ by, from });
    };
    const end = () => {
      setDrag(null);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", drop);
      window.removeEventListener("keydown", cancel, true);
      stop.current = null;
    };
    const drop = (event: MouseEvent) => {
      end();
      if (!isDragging) {
        onClick();
        return;
      }
      // Not on a window or the taskbar: those take nothing yet.
      if (!(event.target instanceof Node) || !root.contains(event.target)) {
        return;
      }
      const box = root.getBoundingClientRect();
      onDrop({
        ids: [...from.keys()],
        by: distance(event),
        at: { x: event.clientX - box.left, y: event.clientY - box.top },
      });
    };
    const cancel = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      end();
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", drop);
    window.addEventListener("keydown", cancel, true);
    stop.current = end;
  };

  return { drag, startDrag };
};
