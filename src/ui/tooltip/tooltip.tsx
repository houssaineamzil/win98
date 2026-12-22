import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { clamp, type Point } from "@/shared/geometry";
import styles from "./tooltip.module.scss";

const MARGIN = 6;

interface TooltipProps {
  readonly children: ReactNode;
  readonly content: ReactNode;
}

const place = (trigger: DOMRect, tooltip: HTMLElement): Point => {
  const { offsetWidth: width, offsetHeight: height } = tooltip;
  const below = trigger.bottom + MARGIN;
  const above = trigger.top - height - MARGIN;
  const fitsBelow = below + height <= window.innerHeight;
  return {
    x: clamp(
      trigger.left + trigger.width / 2 - width / 2,
      MARGIN,
      Math.max(MARGIN, window.innerWidth - width - MARGIN),
    ),
    y: fitsBelow || above < 0 ? below : above,
  };
};

export const Tooltip = ({ children, content }: TooltipProps) => {
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [position, setPosition] = useState<Point>({ x: 0, y: 0 });

  useLayoutEffect(() => {
    if (!isVisible || !triggerRef.current || !tooltipRef.current) return;
    setPosition(
      place(triggerRef.current.getBoundingClientRect(), tooltipRef.current),
    );
  }, [isVisible]);

  return (
    <>
      <div
        ref={triggerRef}
        onMouseEnter={() => setIsVisible(true)}
        onMouseLeave={() => setIsVisible(false)}
        style={{ display: "inline-flex" }}
      >
        {children}
      </div>
      {isVisible && (
        <div
          ref={tooltipRef}
          className={styles.root}
          style={{ left: position.x, top: position.y }}
        >
          <div className={styles.content}>{content}</div>
        </div>
      )}
    </>
  );
};
