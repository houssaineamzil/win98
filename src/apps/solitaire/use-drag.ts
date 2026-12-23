import {
  type PointerEvent as ReactPointerEvent,
  type RefObject,
  useEffect,
  useEffectEvent,
  useState,
} from "react";
import type { Point, Rect } from "@/shared/geometry";
import type { Pile } from "./game";
import { CARD } from "./sprite";

export type DropPile = Exclude<Pile, { kind: "waste" }>;

export const pileKey = (pile: Pile): string =>
  pile.kind === "waste" ? "waste" : `${pile.kind}-${pile.index}`;

export interface Drag {
  readonly from: Pile;
  /** How many cards from the top of the pile are held. */
  readonly count: number;
  /** Where the first of them was. */
  readonly start: Rect;
  readonly grabbedAt: Point;
  readonly by: Point;
}

const dropPiles: readonly DropPile[] = [
  ...[0, 1, 2, 3].map((index) => ({ kind: "foundation", index }) as const),
  ...[0, 1, 2, 3, 4, 5, 6].map((index) => ({ kind: "column", index }) as const),
];

const overlap = (a: Rect, b: Rect): number => {
  const width = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const height = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return Math.max(0, width) * Math.max(0, height);
};

interface DragOptions {
  readonly tableRef: RefObject<HTMLElement | null>;
  readonly canDrop: (drag: Drag, to: DropPile) => boolean;
  readonly onDrop: (drag: Drag, to: DropPile) => void;
}

/** Picks up cards, and drops them on the pile they cover most. */
export const useDrag = ({ tableRef, canDrop, onDrop }: DragOptions) => {
  const [drag, setDrag] = useState<Drag | null>(null);
  const isDragging = drag !== null;

  const pickUp = (event: ReactPointerEvent, from: Pile, count: number) => {
    if (event.button !== 0 || isDragging) return;
    const { x, y } = event.currentTarget.getBoundingClientRect();
    setDrag({
      from,
      count,
      start: { x, y, ...CARD },
      grabbedAt: { x: event.clientX, y: event.clientY },
      by: { x: 0, y: 0 },
    });
  };

  const movedBy = (event: PointerEvent, { grabbedAt }: Drag): Point => ({
    x: event.clientX - grabbedAt.x,
    y: event.clientY - grabbedAt.y,
  });

  const move = useEffectEvent((event: PointerEvent) => {
    if (drag) setDrag({ ...drag, by: movedBy(event, drag) });
  });

  const spaceOf = (pile: DropPile): Rect | null => {
    const place = tableRef.current?.querySelector(
      `[data-pile="${pileKey(pile)}"]`,
    );
    const top = [...(place?.querySelectorAll("[data-card]") ?? [])].at(-1);
    return (top ?? place)?.getBoundingClientRect() ?? null;
  };

  const drop = useEffectEvent((event: PointerEvent) => {
    if (!drag) return;
    setDrag(null);
    const by = movedBy(event, drag);
    // A click is not a move, even when the next pile overlaps a little.
    if (by.x === 0 && by.y === 0) return;
    const { start } = drag;
    const held = { ...start, x: start.x + by.x, y: start.y + by.y };
    const [best] = dropPiles
      .filter((pile) => canDrop(drag, pile))
      .map((pile) => {
        const space = spaceOf(pile);
        return { pile, area: space ? overlap(held, space) : 0 };
      })
      .filter(({ area }) => area > 0)
      .toSorted((a, b) => b.area - a.area);
    if (best) onDrop(drag, best.pile);
  });

  // On the whole page: the mouse may leave the window while it is held.
  useEffect(() => {
    if (!isDragging) return;
    const listening = new AbortController();
    const { signal } = listening;
    const cancel = () => setDrag(null);
    window.addEventListener("pointermove", (event) => move(event), { signal });
    window.addEventListener("pointerup", (event) => drop(event), { signal });
    window.addEventListener("pointercancel", cancel, { signal });
    window.addEventListener("blur", cancel, { signal });
    return () => listening.abort();
  }, [isDragging]);

  return { drag, pickUp };
};
