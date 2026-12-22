const LAYER_SIZE = 100;

/** Leaves room above each window for its own dialogs. */
export const windowLayer = (stackIndex: number): number =>
  (stackIndex + 1) * LAYER_SIZE;
