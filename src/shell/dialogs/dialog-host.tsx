import { useShallow } from "zustand/react/shallow";
import { centerOver, type Rect } from "@/shared/geometry";
import { type DialogRequest, useDialogs } from "@/system/dialogs";
import { useIsActiveWindow, useWindows } from "@/system/windows";
import { windowLayer } from "../desktop/layers";
import { DialogFrame } from "./dialog-frame";
import { FileDialog } from "./file-dialog";
import { MessageDialog } from "./message-dialog";

const SCREEN: Rect = { x: 0, y: 0, width: 640, height: 480 };

const Dialog = ({
  dialog,
  order,
}: {
  readonly dialog: DialogRequest;
  readonly order: number;
}) => {
  const owner = useWindows((state) => state.windows[dialog.ownerId]);
  const area = useWindows((state) => state.area);
  const stackIndex = useWindows((state) => state.stack.indexOf(dialog.ownerId));
  const isOwnerActive = useIsActiveWindow(dialog.ownerId);
  const isTopDialog = useDialogs(
    ({ dialogs }) =>
      dialogs.findLast(({ ownerId }) => ownerId === dialog.ownerId)?.id ===
      dialog.id,
  );
  if (!owner) return null;

  const screen = area ? { x: 0, y: 0, ...area } : SCREEN;
  const placement = {
    center: (size: Pick<Rect, "width" | "height">) =>
      centerOver(size, owner.isMaximized ? screen : owner.frame),
    zIndex: windowLayer(stackIndex) + 1 + order,
    isActive: isOwnerActive && isTopDialog,
    isHidden: owner.isMinimized,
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
  return <FileDialog dialog={dialog} {...placement} />;
};

export const DialogHost = () => {
  const dialogs = useDialogs(useShallow((state) => state.dialogs));
  return dialogs.map((dialog, order) => (
    <Dialog key={dialog.id} dialog={dialog} order={order} />
  ));
};
