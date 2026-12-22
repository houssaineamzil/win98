import { clsx } from "clsx";
import { useLayoutEffect, useRef } from "react";
import type { Rect } from "@/shared/geometry";
import type { IconName } from "@/shared/icon-name";
import { Icon } from "../icon/icon";
import styles from "./window.module.scss";

const DURATION_MS = 200;

interface TitleBarFlightProps {
  readonly title: string;
  readonly icon: IconName;
  readonly from: Rect;
  readonly to: Rect;
  readonly zIndex: number;
  readonly onLanded: () => void;
}

const place = ({ x, y, width, height }: Rect) => ({
  left: `${x}px`,
  top: `${y}px`,
  width: `${width}px`,
  height: `${height}px`,
});

/** Shows where a window goes when it is minimized, maximized or restored. */
export const TitleBarFlight = ({
  title,
  icon,
  from,
  to,
  zIndex,
  onLanded,
}: TitleBarFlightProps) => {
  const rootRef = useRef<HTMLDivElement>(null);

  // Plays once per flight: where it goes is settled when it takes off.
  const flight = useRef({ from, to, onLanded });
  useLayoutEffect(() => {
    const { from, to, onLanded } = flight.current;
    const animation = rootRef.current?.animate([place(from), place(to)], {
      duration: DURATION_MS,
      fill: "forwards",
    });
    animation?.addEventListener("finish", onLanded);
    return () => {
      animation?.removeEventListener("finish", onLanded);
      animation?.cancel();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      aria-hidden="true"
      className={clsx(styles.titleBar, styles.flight)}
      style={{ ...place(from), zIndex }}
    >
      <Icon size={16} name={icon} className={styles.icon} />
      <div className={styles.title}>{title}</div>
    </div>
  );
};
