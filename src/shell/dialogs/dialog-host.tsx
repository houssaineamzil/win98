import { lazy, Suspense } from "react";
import { useShallow } from "zustand/react/shallow";
import { centerOver, type Rect, type Size } from "@/shared/geometry";
import { type DialogRequest, useDialogs } from "@/system/dialogs";
import { useIsActiveWindow, useWindows, type WindowId } from "@/system/windows";
import { SYSTEM_LAYER, windowLayer } from "../desktop/layers";
import { DialogFrame, type DialogPlacement } from "./dialog-frame";
import { MessageDialog } from "./message-dialog";

/** Downloaded when a program first opens or saves something. */
const FileDialog = lazy(async () => ({
  default: (await import("./file-dialog")).FileDialog,
}));

interface DialogProps {
  readonly dialog: DialogRequest;
  readonly order: number;
}

const SCREEN: Rect = { x: 0, y: 0, width: 640, height: 480 };

const useScreen = (): Rect => {
  const area = useWindows((state) => state.area);
  return area ? { x: 0, y: 0, ...area } : SCREEN;
};

const WindowDialog = ({
  dialog,
  ownerId,
  order,
}: DialogProps & { readonly ownerId: WindowId }) => {
  const owner = useWindows((state) => state.windows[ownerId]);
  const stackIndex = useWindows((state) => state.stack.indexOf(ownerId));
  const isOwnerActive = useIsActiveWindow(ownerId);
  const screen = useScreen();
  if (!owner) return null;
  return (
    <Dialog
      dialog={dialog}
      over={owner.isMaximized ? screen : owner.frame}
      zIndex={windowLayer(stackIndex) + 1 + order}
      isActive={isOwnerActive}
      isHidden={owner.isMinimized}
    />
  );
};

/** From Windows itself: in front of every window. */
const SystemDialog = ({ dialog, order }: DialogProps) => (
  <Dialog
    dialog={dialog}
    over={useScreen()}
    zIndex={SYSTEM_LAYER + order}
    isActive
    isHidden={false}
  />
);

const Dialog = ({
  dialog,
  over,
  zIndex,
  isActive,
  isHidden,
}: Pick<DialogProps, "dialog"> &
  Pick<DialogPlacement, "zIndex" | "isActive" | "isHidden"> & {
    readonly over: Rect;
  }) => {
  const isTopDialog = useDialogs(
    ({ dialogs }) =>
      dialogs.findLast(({ ownerId }) => ownerId === dialog.ownerId)?.id ===
      dialog.id,
  );
  const placement = {
    center: (size: Size) => centerOver(size, over),
    zIndex,
    isActive: isActive && isTopDialog,
    isHidden,
    isBlocked: !isTopDialog,
  };
  if (dialog.kind === "message") {
    return <MessageDialog dialog={dialog} {...placement} />;
  }
  if (dialog.kind === "app") {
    return (
      <DialogFrame dialog={dialog} size={dialog.size} {...placement}>
        {dialog.content}
      </DialogFrame>
    );
  }
  return (
    <Suspense>
      <FileDialog dialog={dialog} {...placement} />
    </Suspense>
  );
};

export const DialogHost = () => {
  const dialogs = useDialogs(useShallow((state) => state.dialogs));
  return dialogs.map((dialog, order) =>
    dialog.ownerId ? (
      <WindowDialog
        key={dialog.id}
        dialog={dialog}
        ownerId={dialog.ownerId}
        order={order}
      />
    ) : (
      <SystemDialog key={dialog.id} dialog={dialog} order={order} />
    ),
  );
};
