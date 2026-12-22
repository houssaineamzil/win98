import type { WindowId } from "@/system/windows";

/** Lets a minimized window find its button on the taskbar. */
export const taskButtonId = (id: WindowId): string => `task-${id}`;
