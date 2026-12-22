import { create } from "zustand";
import { showMessage } from "@/system/dialogs";
import type { WindowId } from "@/system/windows";

/** Shared by every window: working offline is about the whole computer. */
export const useConnection = create<{ readonly isOffline: boolean }>()(() => ({
  isOffline: false,
}));

export const toggleOffline = (): void =>
  useConnection.setState(({ isOffline }) => ({ isOffline: !isOffline }));

/** Offers to connect when offline. Returns whether websites can be opened. */
export const ensureOnline = async (windowId: WindowId): Promise<boolean> => {
  if (!useConnection.getState().isOffline) return true;
  const answer = await showMessage(windowId, {
    title: "Web page unavailable while offline",
    message:
      "The Web page you requested is not available while offline.\n\nTo view this page, click Connect.",
    icon: "warning",
    buttons: ["connect", "stay-offline"],
    dismissButton: "stay-offline",
  });
  if (answer === "stay-offline") return false;
  useConnection.setState({ isOffline: false });
  return true;
};
