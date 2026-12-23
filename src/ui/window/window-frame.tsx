import { clsx } from "clsx";
import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useState,
} from "react";
import { Rnd } from "react-rnd";
import type { Rect, Size } from "@/shared/geometry";
import { TitleBar, type TitleBarProps } from "./title-bar";
import styles from "./window.module.scss";

const FILL = { width: "100%", height: "100%" };

const resizeHandles = {
  top: "react-resizable-handle-n",
  right: "react-resizable-handle-e",
  bottom: "react-resizable-handle-s",
  left: "react-resizable-handle-w",
  topLeft: "react-resizable-handle-nw",
  topRight: "react-resizable-handle-ne",
  bottomLeft: "react-resizable-handle-sw",
  bottomRight: "react-resizable-handle-se",
};

export interface WindowFrameProps extends TitleBarProps {
  readonly frame: Rect;
  readonly minSize?: Size;
  readonly zIndex: number;
  readonly isActive: boolean;
  readonly isHidden?: boolean;
  readonly isResizable?: boolean;
  /** Ignores all input, for example while a dialog is open on top. */
  readonly isBlocked?: boolean;
  readonly role?: "dialog" | "region";
  readonly onFocus?: () => void;
  readonly onFrameChange: (frame: Rect) => void;
  /** What this window stands for when something is dropped on it. */
  readonly dropTarget?: string | undefined;
  readonly onKeyDown?: (event: KeyboardEvent<HTMLElement>) => void;
  readonly onTitleMenu?: (event: MouseEvent<HTMLElement>) => void;
  readonly children: ReactNode;
}

/** The movable window every app and dialog is drawn in. */
export const WindowFrame = ({
  frame,
  minSize,
  zIndex,
  isActive,
  isHidden = false,
  isResizable = false,
  isBlocked = false,
  role = "region",
  onFocus,
  onFrameChange,
  onKeyDown,
  dropTarget,
  onTitleMenu,
  children,
  ...titleBar
}: WindowFrameProps) => {
  const [isMoving, setIsMoving] = useState(false);
  const { isMaximized = false } = titleBar;
  const isOnTitle = ({ target }: MouseEvent<HTMLElement>): boolean =>
    target instanceof Element &&
    !isBlocked &&
    target.closest(`.${styles.titleBar}`) !== null &&
    !target.closest(`.${styles.controls}`);

  return (
    <Rnd
      className={clsx(
        styles.window,
        isActive && styles.active,
        isMaximized && styles.maximized,
        isMoving && styles.isMoving,
      )}
      style={{ zIndex, display: isHidden ? "none" : "inline-flex" }}
      role={role}
      aria-label={titleBar.title}
      size={isMaximized ? FILL : { width: frame.width, height: frame.height }}
      position={isMaximized ? { x: 0, y: 0 } : { x: frame.x, y: frame.y }}
      {...(minSize && { minWidth: minSize.width, minHeight: minSize.height })}
      maxWidth="100%"
      maxHeight="100%"
      // Windows may hang off the edge. Their title bar is kept in reach.
      {...(role === "dialog" && { bounds: "parent" })}
      dragHandleClassName={styles.titleBar ?? ""}
      cancel={`.${styles.controls}`}
      disableDragging={isMaximized || isBlocked}
      enableResizing={isResizable && !isMaximized && !isBlocked}
      resizeHandleClasses={resizeHandles}
      onMouseDown={(event) => {
        // Keep keyboard focus in the dialog that is blocking this window.
        if (isBlocked) event.preventDefault();
        onFocus?.();
      }}
      onDoubleClick={(event: MouseEvent<HTMLElement>) => {
        if (isOnTitle(event)) titleBar.onToggleMaximized?.();
      }}
      onContextMenu={(event: MouseEvent<HTMLElement>) => {
        if (isOnTitle(event)) onTitleMenu?.(event);
      }}
      onKeyDown={onKeyDown}
      data-active={isActive}
      data-drop-target={dropTarget}
      onDragStart={() => setIsMoving(true)}
      onDrag={(_event, { x, y }) => onFrameChange({ ...frame, x, y })}
      onDragStop={() => setIsMoving(false)}
      onResizeStart={() => setIsMoving(true)}
      onResize={(_event, _direction, element, _delta, position) =>
        onFrameChange({
          ...position,
          width: element.offsetWidth,
          height: element.offsetHeight,
        })
      }
      onResizeStop={() => setIsMoving(false)}
    >
      <div className={styles.body} inert={isBlocked}>
        <TitleBar {...titleBar} />
        {children}
      </div>
    </Rnd>
  );
};
