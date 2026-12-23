import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import type { AppProps } from "@/system/apps";
import { showMessage } from "@/system/dialogs";
import {
  activeWindowId,
  useCloseGuard,
  useDroppedFiles,
  useIsActiveWindow,
  useWindowId,
  useWindows,
  useWindowTitle,
  windows,
} from "@/system/windows";
import { MenuBar } from "@/ui";
import { createPaintHost } from "./host";
import type { PaintArgs } from "./index";
import { createPaintMenus } from "./menus";
import styles from "./paint.module.scss";

const Paint = ({ args: { path } }: AppProps<PaintArgs>) => {
  const windowId = useWindowId();
  const isActive = useIsActiveWindow(windowId);
  const pageRef = useRef<HTMLIFrameElement>(null);
  const focusPage = useCallback(() => pageRef.current?.focus(), []);
  const [{ store, host, confirmDiscard }] = useState(() =>
    createPaintHost(windowId, path ?? null, focusPage),
  );
  const { page, document } = useStore(store);

  useWindowTitle(`${document.name} - Paint`);
  useDroppedFiles(async ([first]) => {
    const file = first && (await host.readFile(first));
    if (file) page?.open(file);
  });
  useCloseGuard(document.isEdited, confirmDiscard);
  useEffect(() => {
    if (isActive && page) focusPage();
  }, [isActive, page, focusPage]);

  const readMenus = useCallback(
    () =>
      page
        ? createPaintMenus(page.menus, {
            focusPage,
            replacements: new Map([
              ["Help Topics", null],
              [
                "About Paint",
                () =>
                  void showMessage(windowId, {
                    title: "About Paint",
                    message:
                      "Paint\nJS Paint by Isaiah Odhner\nUsed under the MIT License",
                    icon: "information",
                    buttons: ["ok"],
                    dismissButton: "ok",
                  }).then(focusPage),
              ],
              ["Exit", () => void windows.requestClose(windowId)],
            ]),
          })
        : [],
    [page, focusPage, windowId],
  );
  // What is checked or disabled changes while drawing, so look before opening.
  const [opened, setOpened] = useState(0);
  // biome-ignore lint/correctness/useExhaustiveDependencies: reads them again.
  const menus = useMemo(readMenus, [readMenus, opened]);
  const describe = useCallback(
    (text: string | null) => {
      page?.describe(text);
      // No menu is open any more: the keyboard belongs to the picture again.
      const isFront = activeWindowId(useWindows.getState()) === windowId;
      if (text === null && isFront) focusPage();
    },
    [page, focusPage, windowId],
  );
  const refreshMenus = () => setOpened((count) => count + 1);

  const connect = useCallback(
    (frame: HTMLIFrameElement | null) => {
      pageRef.current = frame;
      // Before the page starts loading, so it always finds Windows.
      if (frame) frame.paintHost = host;
    },
    [host],
  );

  return (
    <div className={styles.root}>
      <div
        className={styles.menus}
        onMouseDownCapture={refreshMenus}
        onFocusCapture={refreshMenus}
      >
        {page && <MenuBar menus={menus} onDescribe={describe} />}
      </div>
      <iframe
        ref={connect}
        src="/programs/paint/index.html"
        className={styles.page}
        title="Paint"
      />
    </div>
  );
};

export default Paint;
