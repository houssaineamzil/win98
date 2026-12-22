import {
  type MouseEvent as ReactMouseEvent,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Rect } from "@/shared/geometry";

/** Selects icons by dragging a rectangle around them. */
export const useMarquee = (
  rootRef: RefObject<HTMLElement | null>,
  selection: ReadonlySet<string>,
  onSelect: (selection: ReadonlySet<string>) => void,
) => {
  const [marquee, setMarquee] = useState<Rect | null>(null);
  const stop = useRef<(() => void) | null>(null);
  useEffect(() => () => stop.current?.(), []);

  const startMarquee = (event: ReactMouseEvent<HTMLElement>) => {
    const root = rootRef.current;
    // Leave the scrollbars alone.
    if (!root || event.target !== root) return;
    const origin = root.getBoundingClientRect();
    if (
      event.clientX - origin.left > root.clientWidth ||
      event.clientY - origin.top > root.clientHeight
    ) {
      return;
    }

    const keeps =
      event.ctrlKey || event.shiftKey ? selection : new Set<string>();
    onSelect(keeps);
    const toContent = ({
      clientX,
      clientY,
    }: {
      clientX: number;
      clientY: number;
    }) => ({
      x: clientX - origin.left + root.scrollLeft,
      y: clientY - origin.top + root.scrollTop,
    });
    const start = toContent(event);

    const drag = (move: MouseEvent) => {
      const end = toContent(move);
      const box = {
        x: Math.max(0, Math.min(start.x, end.x)),
        y: Math.max(0, Math.min(start.y, end.y)),
        right: Math.min(Math.max(start.x, end.x), root.scrollWidth),
        bottom: Math.min(Math.max(start.y, end.y), root.scrollHeight),
      };
      setMarquee({
        x: box.x,
        y: box.y,
        width: box.right - box.x,
        height: box.bottom - box.y,
      });

      const touched = new Set(keeps);
      for (const item of root.querySelectorAll<HTMLElement>("[data-item]")) {
        const { offsetLeft: x, offsetTop: y, offsetWidth, offsetHeight } = item;
        const isTouched =
          x < box.right &&
          x + offsetWidth > box.x &&
          y < box.bottom &&
          y + offsetHeight > box.y;
        const id = item.dataset.item;
        if (isTouched && id) touched.add(id);
      }
      onSelect(touched);
    };
    const end = () => {
      setMarquee(null);
      window.removeEventListener("mousemove", drag);
      window.removeEventListener("mouseup", end);
      stop.current = null;
    };
    window.addEventListener("mousemove", drag);
    window.addEventListener("mouseup", end);
    stop.current = end;
  };

  return { marquee, startMarquee };
};
