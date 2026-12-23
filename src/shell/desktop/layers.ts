const LAYER_SIZE = 100;

/** Leaves room above each window for its own dialogs. */
export const windowLayer = (stackIndex: number): number =>
  (stackIndex + 1) * LAYER_SIZE;

/** Above every window. */
export const FLIGHT_LAYER = 1_000_000;

/** Messages from Windows itself. Below the taskbar and the menus. */
export const SYSTEM_LAYER = FLIGHT_LAYER + 1;
