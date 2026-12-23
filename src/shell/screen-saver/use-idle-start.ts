import { useEffect } from "react";
import { listScreenSavers } from "@/system/apps";
import { useScreenSaver, useScreenSaverOptions } from "@/system/screen-saver";

const CHECK_EVERY = 5000;
const signs = [
  "pointermove",
  "pointerdown",
  "wheel",
  "keydown",
  "keyup",
] as const;

/** Starts the chosen screen saver once nobody did anything for a while. */
export const useIdleStart = (): void => {
  const appId = useScreenSaverOptions((options) => options.appId);
  const minutes = useScreenSaverOptions((options) => options.minutes);

  useEffect(() => {
    if (!appId) return;
    const listeners = new AbortController();
    const { signal } = listeners;
    const known = new WeakSet<Document>();
    let lastSign = Date.now();
    const notice = () => {
      lastSign = Date.now();
    };

    const watch = (page: Document) => {
      if (known.has(page)) return;
      known.add(page);
      for (const sign of signs) {
        page.addEventListener(sign, notice, {
          capture: true,
          passive: true,
          signal,
        });
      }
    };

    /** Websites keep what happens in them to themselves. */
    const mayBeInWebsite = (): boolean => {
      let isPossible = false;
      for (const frame of document.querySelectorAll("iframe")) {
        // Programs with a page of their own, like Paint.
        if (frame.contentDocument) watch(frame.contentDocument);
        else if (frame === document.activeElement || frame.matches(":hover")) {
          isPossible = true;
        }
      }
      return isPossible;
    };

    const check = () => {
      const isRunning = useScreenSaver.getState().content !== null;
      if (mayBeInWebsite() || isRunning || document.hidden) {
        notice();
        return;
      }
      if (Date.now() - lastSign < minutes * 60_000) return;
      notice();
      listScreenSavers()
        .find(({ id }) => id === appId)
        ?.open();
    };

    watch(document);
    document.addEventListener("visibilitychange", notice, { signal });
    const timer = setInterval(check, CHECK_EVERY);
    return () => {
      clearInterval(timer);
      listeners.abort();
    };
  }, [appId, minutes]);
};
