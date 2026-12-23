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
  /** How far they were dragged. */
  readonly by: Point;
  /** Where the mouse was, inside the view they came from. */
  readonly at: Point;
  /** The `dropTarget` under the mouse, maybe of another view. */
  readonly target: string;
  readonly isCopy: boolean;
  /** Where each item was let go, on the screen. */
  readonly places: ReadonlyMap<string, Point>;
}

interface Drag {
  readonly by: Point;
  /** Where each dragged item was, on the screen. */
  readonly from: ReadonlyMap<string, Point>;
}

interface Dragged {
  readonly ids: ReadonlySet<string>;
  /** Whether they can only be moved around in their own view. */
  readonly isFixed: boolean;
}

const isOver = (element: Element | null, isOn: boolean) =>
  element?.toggleAttribute("data-drop-over", isOn);

/** Drags the selected items. They stay in place until they are dropped. */
export const useItemDrag = (
  rootRef: RefObject<HTMLElement | null>,
  onDrop: ((drop: ItemDrop) => void) | undefined,
  /** Whether these items can go there. Without it, they can go anywhere. */
  canDrop?: (ids: ReadonlySet<string>, target: string) => boolean,
) => {
  const [drag, setDrag] = useState<Drag | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const startDrag = (
    start: ReactMouseEvent<HTMLElement>,
    { ids, isFixed }: Dragged,
    /** When it was only a click after all. */
    onClick: () => void,
  ) => {
    const root = rootRef.current;
    if (!root || !onDrop) return;
    stop.current?.();
    const from = new Map<string, Point>();
    for (const item of root.querySelectorAll<HTMLElement>("[data-item]")) {
      const id = item.dataset.item;
      const { left, top } = item.getBoundingClientRect();
      if (id && ids.has(id)) from.set(id, { x: left, y: top });
    }
    let isDragging = false;
    let over: HTMLElement | null = null;
    let last: MouseEvent | null = null;

    const targetOf = ({ target }: MouseEvent): HTMLElement | null => {
      if (!(target instanceof Element)) return null;
      // For fixed items, a folder in their own view is only in the way.
      if (isFixed) return root.contains(target) ? root : null;
      const item = target.closest<HTMLElement>("[data-item]");
      const isItself =
        item && root.contains(item) && from.has(item.dataset.item ?? "");
      if (isItself) return root;
      const hit = target.closest<HTMLElement>("[data-drop-target]");
      const isAllowed =
        hit === root || (canDrop?.(ids, hit?.dataset.dropTarget ?? "") ?? true);
      return isAllowed ? hit : null;
    };
    const isCopying = (event: KeyboardEvent | MouseEvent) =>
      event.ctrlKey && !isFixed;

    const show = (event: MouseEvent, isCopy: boolean) => {
      const target = targetOf(event);
      isOver(over, false);
      over = target?.dataset.item ? target : null;
      isOver(over, true);
      // The mouse pointer tells what would happen, wherever it is.
      document.body.dataset.drag = target ? (isCopy ? "copy" : "move") : "none";
    };
    const distance = ({ clientX, clientY }: MouseEvent): Point => ({
      x: clientX - start.clientX,
      y: clientY - start.clientY,
    });

    const move = (event: MouseEvent) => {
      const by = distance(event);
      isDragging ||= Math.hypot(by.x, by.y) >= THRESHOLD;
      if (!isDragging) return;
      last = event;
      setDrag({ by, from });
      show(event, isCopying(event));
    };
    const end = () => {
      setDrag(null);
      isOver(over, false);
      delete document.body.dataset.drag;
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", drop);
      window.removeEventListener("keydown", handleKeys, true);
      window.removeEventListener("keyup", handleKeys, true);
      stop.current = null;
    };
    const drop = (event: MouseEvent) => {
      end();
      if (!isDragging) {
        onClick();
        return;
      }
      const target = targetOf(event)?.dataset.dropTarget;
      if (target === undefined) return;
      const box = root.getBoundingClientRect();
      const by = distance(event);
      onDrop({
        ids: [...from.keys()],
        by,
        at: { x: event.clientX - box.left, y: event.clientY - box.top },
        target,
        isCopy: isCopying(event),
        places: new Map(
          [...from].map(([id, { x, y }]) => [id, { x: x + by.x, y: y + by.y }]),
        ),
      });
    };
    const handleKeys = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        end();
      } else if (last) show(last, isCopying(event));
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", drop);
    window.addEventListener("keydown", handleKeys, true);
    window.addEventListener("keyup", handleKeys, true);
    stop.current = end;
  };

  return { drag, startDrag };
};
