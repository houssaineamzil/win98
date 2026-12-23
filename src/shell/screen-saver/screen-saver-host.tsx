import { Suspense, useEffect, useEffectEvent, useRef } from "react";
import { screenSaver, useScreenSaver } from "@/system/screen-saver";
import { AppErrorBoundary } from "../desktop/app-error-boundary";
import styles from "./screen-saver.module.scss";
import { useIdleStart } from "./use-idle-start";

/** A table that shakes a little is not a person. */
const SMALLEST_MOVE = 15;

const ScreenSaver = () => {
  const content = useScreenSaver((state) => state.content);
  const start = useRef<{ readonly x: number; readonly y: number } | null>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);

  const stopOnKey = useEffectEvent((event: KeyboardEvent) => {
    event.preventDefault();
    event.stopPropagation();
    screenSaver.stop();
  });

  useEffect(() => {
    const before = document.activeElement;
    // Away from a page in a window, which would keep the keys to itself.
    surfaceRef.current?.focus();
    const listen = (event: KeyboardEvent) => stopOnKey(event);
    window.addEventListener("keydown", listen, true);
    return () => {
      window.removeEventListener("keydown", listen, true);
      if (before instanceof HTMLElement) before.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div className={styles.root}>
      <AppErrorBoundary fallback={null}>
        <Suspense>{content}</Suspense>
      </AppErrorBoundary>
      {/* On top, so the picture below never gets the mouse. */}
      <div
        ref={surfaceRef}
        className={styles.surface}
        role="application"
        aria-label="Screen saver"
        tabIndex={-1}
        onPointerDown={screenSaver.stop}
        onWheel={screenSaver.stop}
        onPointerMove={({ clientX: x, clientY: y }) => {
          start.current ??= { x, y };
          const { x: startX, y: startY } = start.current;
          if (Math.hypot(x - startX, y - startY) > SMALLEST_MOVE) {
            screenSaver.stop();
          }
        }}
      />
    </div>
  );
};

/** Shows the running screen saver over everything else, and starts it. */
export const ScreenSaverHost = () => {
  const isRunning = useScreenSaver((state) => state.content !== null);
  useIdleStart();
  return isRunning && <ScreenSaver />;
};
