import { create } from "zustand";
import { type Order, orders } from "@/system/file-commands";
import { registry, registryReader } from "@/system/registry";
import type { Positions } from "./icon-layout";

const KEY = "desktop";
const POSITIONS_KEY = "desktop-positions";
const NO_ORDER = "none";
/** Icons that are gone keep their place, in case they come back. */
const MOST_POSITIONS = 1000;

interface Arrangement {
  /** Whether the icons fill the grid. Otherwise they stay where they are put. */
  readonly isAuto: boolean;
  /** `null` until someone chooses one, and after moving an icon. */
  readonly order: Order | null;
  readonly positions: Positions;
}

export const useArrangement = create<Arrangement>()(() => ({
  isAuto: true,
  order: null,
  positions: new Map(),
}));

export const loadArrangement = async (): Promise<void> => {
  const [options, saved] = await Promise.all([
    registry.read(KEY),
    registry.read(POSITIONS_KEY),
  ]);
  const { choice, isOn } = registryReader(options);
  const order = choice("order", [...orders, NO_ORDER], NO_ORDER);
  const positions = Object.entries(saved).flatMap(([id, value]) => {
    const [, x, y] = /^(\d{1,5}),(\d{1,5})$/.exec(String(value)) ?? [];
    return x && y ? [[id, { x: Number(x), y: Number(y) }] as const] : [];
  });
  useArrangement.setState({
    isAuto: isOn("isAuto", true),
    order: order === NO_ORDER ? null : order,
    positions: new Map(positions),
  });
};

export const saveArrangement = (changes: Partial<Arrangement>): void => {
  useArrangement.setState(changes);
  const { isAuto, order, positions } = useArrangement.getState();
  void registry.write(KEY, { isAuto, order: order ?? NO_ORDER });
  if (!changes.positions) return;
  const newest = [...positions].slice(-MOST_POSITIONS);
  void registry.write(
    POSITIONS_KEY,
    Object.fromEntries(
      newest.map(([id, { x, y }]) => [id, `${Math.round(x)},${Math.round(y)}`]),
    ),
  );
};
