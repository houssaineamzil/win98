import { command, type MenuEntry, separator } from "@/shared/menu";
import { type WindowRecord, windows } from "@/system/windows";

/** What a title bar and a taskbar button show. */
export const windowEntries = ({
  id,
  features,
  isMaximized,
  isMinimized,
}: WindowRecord): readonly MenuEntry[] => {
  const restore = isMinimized
    ? () => windows.focus(id)
    : isMaximized
      ? () => windows.toggleMaximized(id)
      : undefined;
  const canMaximize = features.maximizable && (isMinimized || !isMaximized);
  return [
    command("&Restore", restore),
    command("&Move"),
    command("&Size"),
    command(
      "Mi&nimize",
      features.minimizable && !isMinimized
        ? () => windows.minimize(id)
        : undefined,
    ),
    command(
      "Ma&ximize",
      canMaximize
        ? () => {
            windows.focus(id);
            if (!isMaximized) windows.toggleMaximized(id);
          }
        : undefined,
    ),
    separator,
    command("&Close", () => void windows.requestClose(id), {
      shortcutLabel: "Alt+F4",
      isDefault: true,
    }),
  ];
};
