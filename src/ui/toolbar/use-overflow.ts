import { useCallback, useLayoutEffect, useRef, useState } from "react";

/** Room for the button that shows what doesn't fit. */
const OVERFLOW_BUTTON_WIDTH = 12;

/**
 * Counts how many items of a bar fit. Mark items with `data-bar-item`.
 * `layoutKey` must change whenever items change size.
 */
export const useOverflow = (layoutKey: string) => {
  const barRef = useRef<HTMLDivElement>(null);
  const [fitting, setFitting] = useState(Number.POSITIVE_INFINITY);

  const measure = useCallback(() => {
    const bar = barRef.current;
    // Hidden with the window or from the View menu.
    if (!bar || bar.clientWidth === 0) return;
    const end = bar.getBoundingClientRect().right;
    const edges = [...bar.querySelectorAll(":scope > [data-bar-item]")].map(
      (item) => item.getBoundingClientRect().right,
    );
    const isFull = (edges.at(-1) ?? 0) > end;
    setFitting(
      isFull
        ? edges.filter((edge) => edge <= end - OVERFLOW_BUTTON_WIDTH).length
        : Number.POSITIVE_INFINITY,
    );
  }, []);

  useLayoutEffect(() => {
    if (!barRef.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(barRef.current);
    return () => observer.disconnect();
  }, [measure]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: measures again when items change size.
  useLayoutEffect(measure, [measure, layoutKey]);

  return { barRef, fitting };
};
