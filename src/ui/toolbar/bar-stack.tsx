import { type PointerEvent, type ReactNode, useRef, useState } from "react";
import styles from "./toolbar.module.scss";

interface Bar<Id extends string> {
  readonly id: Id;
  readonly content: ReactNode;
}

interface BarStackProps<Id extends string> {
  /** Top to bottom. */
  readonly bars: readonly Bar<Id>[];
  readonly onSwap: (dragged: Id, other: Id) => void;
}

/** Bars on top of each other. Drag the grip on the left to move one. */
export const BarStack = <Id extends string>({
  bars,
  onSwap,
}: BarStackProps<Id>) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [dragged, setDragged] = useState<Id | null>(null);

  const startDrag = (id: Id) => (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    event.preventDefault();
    // On the stack, because moving a bar would end its own capture.
    rootRef.current?.setPointerCapture(event.pointerId);
    setDragged(id);
  };

  const drag = ({ clientY }: PointerEvent<HTMLElement>) => {
    const root = rootRef.current;
    if (!root || dragged === null) return;
    const rows = [...root.children].map((row) => row.getBoundingClientRect());
    const from = bars.findIndex(({ id }) => id === dragged);
    const to = rows.findIndex(
      ({ top, bottom }) => clientY >= top && clientY < bottom,
    );
    const own = rows[from];
    const target = rows[to];
    const other = bars[to];
    if (!own || !target || !other || to === from) return;
    // Bars differ in height. Wait until the dragged one would end up under
    // the pointer, or the two would keep trading places.
    const isPast =
      to > from
        ? clientY >= target.bottom - own.height
        : clientY < target.top + own.height;
    if (isPast) onSwap(dragged, other.id);
  };

  const endDrag = () => setDragged(null);

  return (
    <div
      ref={rootRef}
      className={styles.stack}
      style={dragged === null ? undefined : { cursor: "move" }}
      onPointerMove={drag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
    >
      {bars.map(({ id, content }) => (
        <div key={id} className={styles.bar} data-bar={id}>
          <div className={styles.grip} onPointerDown={startDrag(id)} />
          {content}
        </div>
      ))}
    </div>
  );
};
