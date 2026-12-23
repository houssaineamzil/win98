import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { showError } from "@/system/dialogs";
import {
  useContentSize,
  useIsActiveWindow,
  useWindowId,
  useWindowMenus,
  useWindowTitle,
  windows,
} from "@/system/windows";
import { createPinballMenus } from "./menus";
import type { PinballGame } from "./page";
import styles from "./pinball.module.scss";
import {
  optionsIn,
  readSettings,
  saveSettings,
  settingsLoaded,
} from "./settings";

const TITLE = "3D Pinball for Windows - Space Cadet";
const size = { width: 600, height: 416 };

const Pinball = () => {
  use(settingsLoaded);
  const windowId = useWindowId();
  const isActive = useIsActiveWindow(windowId);
  const pageRef = useRef<HTMLIFrameElement>(null);
  const [game, setGame] = useState<PinballGame | null>(null);
  const [options, setOptions] = useState(() => optionsIn(readSettings()));

  useWindowTitle(TITLE);
  useContentSize(size);
  useWindowMenus(
    useMemo(
      () => createPinballMenus(windowId, game, options),
      [windowId, game, options],
    ),
  );

  useEffect(() => {
    if (!game) return;
    if (isActive) game.focus();
    // It pauses and is quiet without the focus.
    else pageRef.current?.blur();
  }, [game, isActive]);

  const connect = useCallback(
    (frame: HTMLIFrameElement | null) => {
      pageRef.current = frame;
      if (!frame) return;
      let hasFailed = false;
      // Before the page starts loading, so it always finds Windows.
      frame.pinballHost = {
        settings: readSettings(),
        onReady: setGame,
        onFail: () => {
          if (hasFailed) return;
          hasFailed = true;
          void showError(
            windowId,
            "Pinball",
            "Pinball can't run in this browser.\n\nIt needs 3D graphics (WebGL), which may be turned off.",
          ).then(() => windows.requestClose(windowId));
        },
        onSettings: (settings) => {
          saveSettings(settings);
          setOptions(optionsIn(settings));
        },
      };
    },
    [windowId],
  );

  return (
    <div className={styles.root}>
      <iframe
        ref={connect}
        src="/programs/pinball/index.html"
        className={styles.page}
        title="Pinball table"
      />
      {!game && (
        <div className={styles.splash} role="status" aria-label="Loading">
          <img
            src="/programs/pinball/splash.png"
            width={320}
            height={222}
            alt=""
          />
        </div>
      )}
    </div>
  );
};

export default Pinball;
