import { create } from "zustand";
import { type Order, orders } from "@/system/file-commands";
import { registry, registryReader } from "@/system/registry";

const KEY = "desktop";
const NO_ORDER = "none";

/** How the icons are arranged, or `null` as long as nobody chose. */
export const useDesktopOrder = create<{ readonly order: Order | null }>()(
  () => ({ order: null }),
);

export const loadDesktopOrder = async (): Promise<void> => {
  const { choice } = registryReader(await registry.read(KEY));
  const order = choice("order", [...orders, NO_ORDER], NO_ORDER);
  if (order !== NO_ORDER) useDesktopOrder.setState({ order });
};

export const setDesktopOrder = (order: Order): void => {
  useDesktopOrder.setState({ order });
  void registry.write(KEY, { order });
};
