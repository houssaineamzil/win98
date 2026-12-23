import { useEffect } from "react";

/** Downloaded right after the desktop shows. */
export const useSystemKeys = (): void => {
  useEffect(() => {
    let isGone = false;
    let stop = () => {};
    void import("./system-keys").then(({ startSystemKeys }) => {
      if (!isGone) stop = startSystemKeys();
    });
    return () => {
      isGone = true;
      stop();
    };
  }, []);
};
