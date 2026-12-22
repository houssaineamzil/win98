import {
  type KeyboardEvent,
  memo,
  Suspense,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { findCommandByShortcut } from "@/shared/menu";
import {
  useIsActiveWindow,
  useWindows,
  type WindowId,
  WindowIdContext,
  windows,
} from "@/system/windows";
import {
  Button,
  Icon,
  MenuBar,
  Message,
  playSound,
  StatusBar,
  WindowContent,
  WindowFrame,
} from "@/ui";
import { AppErrorBoundary } from "./app-error-boundary";
import { windowLayer } from "./layers";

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

/** Connects one open window to its frame, menus and app. */
export const WindowHost = memo(({ id }: { readonly id: WindowId }) => {
  const window = useWindows((state) => state.windows[id]);
  const stackIndex = useWindows((state) => state.stack.indexOf(id));
  const isActive = useIsActiveWindow(id);
  const isBlocked = (window?.dialogCount ?? 0) > 0;
  const { contentRef, rememberFocus } = useContentFocus(isActive && !isBlocked);

  if (!window) return null;
  const { title, icon, features, menus } = window;
  const close = () => void windows.requestClose(id);

  const runShortcut = (event: KeyboardEvent<HTMLElement>) => {
    const command = findCommandByShortcut(menus, event);
    if (!command) return;
    event.preventDefault();
    command.onSelect?.();
  };

  return (
    <WindowFrame
      title={title}
      icon={icon}
      frame={window.frame}
      minSize={features.minSize}
      zIndex={windowLayer(stackIndex)}
      isActive={isActive}
      isHidden={window.isMinimized}
      isMaximized={window.isMaximized}
      isResizable={features.resizable}
      isBlocked={isBlocked}
      onFocus={() => windows.focus(id)}
      onFrameChange={(frame) => windows.setFrame(id, frame)}
      onKeyDown={runShortcut}
      onClose={close}
      onMinimize={features.minimizable ? () => windows.minimize(id) : undefined}
      onToggleMaximized={
        features.maximizable ? () => windows.toggleMaximized(id) : undefined
      }
    >
      {menus.length > 0 && <MenuBar menus={menus} />}
      <WindowContent
        ref={contentRef}
        onFocus={(event) => rememberFocus(event.target)}
      >
        <AppErrorBoundary
          fallback={<AppCrashed title={title} onClose={close} />}
        >
          <Suspense>
            <WindowIdContext value={id}>{window.content}</WindowIdContext>
          </Suspense>
        </AppErrorBoundary>
      </WindowContent>
      {features.statusBar && (
        <StatusBar
          right={
            <>
              <Icon size={16} name={icon} />
              {title}
            </>
          }
        />
      )}
    </WindowFrame>
  );
});
