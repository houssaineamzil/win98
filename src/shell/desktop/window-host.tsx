import type { RefObject } from "react";
import {
  type KeyboardEvent,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
} from "react";
import { findCommandByShortcut, type Menu } from "@/shared/menu";
import { contextMenu } from "@/system/context-menu";
import { windowTarget } from "@/system/file-commands";
import {
  useIsActiveWindow,
  useWindows,
  type WindowId,
  WindowIdContext,
  type WindowRecord,
  windows,
} from "@/system/windows";
import {
  Button,
  FramelessWindow,
  MenuBar,
  Message,
  playSound,
  TitleBarFlight,
  WindowContent,
  WindowFrame,
} from "@/ui";
import { windowEntries } from "../context-menu/window-entries";
import { AppErrorBoundary } from "./app-error-boundary";
import { FLIGHT_LAYER, windowLayer } from "./layers";
import { useTitleBarFlight } from "./use-title-bar-flight";

interface AppCrashedProps {
  readonly title: string;
  readonly onClose: () => void;
}

const AppCrashed = ({ title, onClose }: AppCrashedProps) => {
  useEffect(() => playSound("chord"), []);
  return (
    <Message
      icon="msg_error-2"
      text={`${title} has performed an illegal operation and will be shut down.`}
    >
      <Button onClick={onClose}>OK</Button>
    </Message>
  );
};

/** Moves keyboard focus into the window when it becomes active. */
const useContentFocus = (isActive: boolean) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const content = contentRef.current;
    if (!isActive || !content || content.contains(document.activeElement)) {
      return;
    }
    const target = lastFocused.current?.isConnected
      ? lastFocused.current
      : content;
    target.focus({ preventScroll: true });
  }, [isActive]);

  const rememberFocus = useCallback((element: EventTarget) => {
    if (element instanceof HTMLElement) lastFocused.current = element;
  }, []);

  return { contentRef, rememberFocus };
};

/** Sizes the frame so that the app gets the room it asked for. */
const useFitContent = (
  window: WindowRecord | undefined,
  contentRef: RefObject<HTMLElement | null>,
  /** False until a restored window is really back: hidden, it measures zero. */
  isOnScreen: boolean,
) => {
  const hasMenus = (window?.menus.length ?? 0) > 0;
  const contentSize = window?.contentSize;

  // biome-ignore lint/correctness/useExhaustiveDependencies: only when the content or the space around it changes, not when the window moves.
  useLayoutEffect(() => {
    const content = contentRef.current;
    if (!window || !contentSize || !content || !isOnScreen) return;
    const { frame } = window;
    windows.resize(window.id, {
      width: frame.width - content.clientWidth + contentSize.width,
      height: frame.height - content.clientHeight + contentSize.height,
    });
  }, [contentSize, hasMenus, isOnScreen]);
};

/** Runs a menu shortcut. For the active window, also when nothing has focus. */
const useShortcuts = (menus: readonly Menu[], isActive: boolean) => {
  const run = (
    event: KeyboardEvent<HTMLElement> | globalThis.KeyboardEvent,
  ) => {
    const command = findCommandByShortcut(menus, event);
    if (!command) return;
    event.preventDefault();
    command.onSelect?.();
  };

  // A button that gets disabled while it has focus leaves nobody with it.
  const runWithoutFocus = useEffectEvent((event: globalThis.KeyboardEvent) => {
    if (event.target === document.body) run(event);
  });
  useEffect(() => {
    if (!isActive) return;
    const listen = (event: globalThis.KeyboardEvent) => runWithoutFocus(event);
    document.addEventListener("keydown", listen);
    return () => document.removeEventListener("keydown", listen);
  }, [isActive]);

  return run;
};

const noMenus: readonly Menu[] = [];

/** Connects one open window to its frame, menus and app. */
export const WindowHost = memo(({ id }: { readonly id: WindowId }) => {
  const window = useWindows((state) => state.windows[id]);
  const stackIndex = useWindows((state) => state.stack.indexOf(id));
  const isActive = useIsActiveWindow(id);
  const isBlocked = (window?.dialogCount ?? 0) > 0;
  const { isMinimized, isMaximized, flight } = useTitleBarFlight(window);
  const { contentRef, rememberFocus } = useContentFocus(
    isActive && !isBlocked && !isMinimized,
  );

  useFitContent(window, contentRef, !isMinimized);

  const runShortcut = useShortcuts(
    window?.menus ?? noMenus,
    isActive && !isBlocked && !isMinimized,
  );

  if (!window) return null;
  const { title, icon, features, menus } = window;
  const close = () => void windows.requestClose(id);
  const dropTarget =
    window.openFiles && !isBlocked ? windowTarget(id) : undefined;

  const content = (
    <AppErrorBoundary fallback={<AppCrashed title={title} onClose={close} />}>
      <Suspense>
        <WindowIdContext value={id}>{window.content}</WindowIdContext>
      </Suspense>
    </AppErrorBoundary>
  );

  if (features.isFrameless) {
    return (
      <FramelessWindow
        title={title}
        zIndex={windowLayer(stackIndex)}
        isHidden={window.isMinimized}
        isBlocked={isBlocked}
        dropTarget={dropTarget}
        onFocus={() => windows.focus(id)}
      >
        {content}
      </FramelessWindow>
    );
  }

  return (
    <>
      <WindowFrame
        title={title}
        icon={icon}
        frame={window.frame}
        minSize={features.minSize}
        zIndex={windowLayer(stackIndex)}
        isActive={isActive}
        isHidden={isMinimized}
        isMaximized={isMaximized}
        isResizable={features.resizable}
        isBlocked={isBlocked}
        onFocus={() => windows.focus(id)}
        dropTarget={dropTarget}
        onFrameChange={(frame) => windows.setFrame(id, frame)}
        onKeyDown={runShortcut}
        onTitleMenu={(event) => contextMenu.open(event, windowEntries(window))}
        onClose={close}
        onMinimize={
          features.minimizable ? () => windows.minimize(id) : undefined
        }
        onToggleMaximized={
          features.maximizable ? () => windows.toggleMaximized(id) : undefined
        }
      >
        {menus.length > 0 && !window.drawsOwnMenus && <MenuBar menus={menus} />}
        <WindowContent
          ref={contentRef}
          onFocus={(event) => rememberFocus(event.target)}
        >
          {content}
        </WindowContent>
      </WindowFrame>
      {flight && (
        <TitleBarFlight
          key={flight.key}
          from={flight.from}
          to={flight.to}
          onLanded={flight.onLanded}
          title={title}
          icon={icon}
          zIndex={FLIGHT_LAYER}
        />
      )}
    </>
  );
});
