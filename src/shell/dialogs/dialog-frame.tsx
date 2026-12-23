import { type KeyboardEvent, type ReactNode, useRef, useState } from "react";
import type { Rect, Size } from "@/shared/geometry";
import type { DialogRequest } from "@/system/dialogs";
import { windows } from "@/system/windows";
import { WindowFrame } from "@/ui";

export interface DialogPlacement {
  readonly center: (size: Size) => Rect;
  readonly zIndex: number;
  readonly isActive: boolean;
  readonly isHidden: boolean;
  readonly isBlocked: boolean;
}

interface DialogFrameProps extends DialogPlacement {
  readonly dialog: DialogRequest;
  readonly size: Size;
  readonly children: ReactNode;
}

const focusable = "button:enabled, input:enabled, select:enabled";

/** Tab goes around inside the dialog, Escape cancels it. */
const useDialogKeys = (onDismiss: () => void) => {
  const bodyRef = useRef<HTMLDivElement>(null);
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      onDismiss();
      return;
    }
    if (event.key !== "Tab" || !bodyRef.current) return;
    const stops = [...bodyRef.current.querySelectorAll<HTMLElement>(focusable)];
    const from = event.shiftKey ? stops[0] : stops.at(-1);
    const to = event.shiftKey ? stops.at(-1) : stops[0];
    if (document.activeElement === from) {
      event.preventDefault();
      to?.focus();
    }
  };
  return { bodyRef, handleKeyDown };
};

export const DialogFrame = ({
  dialog,
  size,
  center,
  children,
  ...placement
}: DialogFrameProps) => {
  const [frame, setFrame] = useState(() => center(size));
  const { bodyRef, handleKeyDown } = useDialogKeys(dialog.dismiss);
  return (
    <WindowFrame
      {...placement}
      role="dialog"
      title={dialog.title}
      frame={frame}
      onFrameChange={setFrame}
      onFocus={() => dialog.ownerId && windows.focus(dialog.ownerId)}
      onKeyDown={handleKeyDown}
      onClose={dialog.dismiss}
    >
      <div ref={bodyRef} style={{ display: "contents" }}>
        {children}
      </div>
    </WindowFrame>
  );
};
