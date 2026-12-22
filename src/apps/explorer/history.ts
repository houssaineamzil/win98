import { command, type MenuCommand } from "@/shared/menu";

/** The addresses or folders one window has shown, for Back and Forward. */
export interface BrowserHistory<Address extends string = string> {
  readonly addresses: readonly [Address, ...Address[]];
  readonly index: number;
  /** Changes on refresh, so the page loads again. */
  readonly visit: number;
  readonly status: "loading" | "ready" | "stopped";
}

export type BrowserAction<Address extends string = string> =
  | { readonly type: "visit"; readonly address: Address }
  | { readonly type: "go"; readonly index: number }
  | { readonly type: "back" | "forward" | "refresh" | "stop" | "loaded" };

export const startHistory = <Address extends string>(
  address: Address,
): BrowserHistory<Address> => ({
  addresses: [address],
  index: 0,
  visit: 0,
  status: "loading",
});

export const canGoBack = ({ index }: BrowserHistory): boolean => index > 0;
export const canGoForward = ({ index, addresses }: BrowserHistory): boolean =>
  index < addresses.length - 1;
export const currentAddress = <Address extends string>({
  index,
  addresses,
}: BrowserHistory<Address>): Address => addresses[index] ?? addresses[0];

export const browse = <Address extends string>(
  history: BrowserHistory<Address>,
  action: BrowserAction<Address>,
): BrowserHistory<Address> => {
  const load = (index: number): BrowserHistory<Address> => ({
    ...history,
    index,
    visit: history.visit + 1,
    status: "loading",
  });

  switch (action.type) {
    case "visit": {
      const [first, ...rest] = history.addresses.slice(0, history.index + 1);
      return {
        ...load(history.index + 1),
        addresses: [first ?? action.address, ...rest, action.address],
      };
    }
    case "go":
      return action.index in history.addresses ? load(action.index) : history;
    case "back":
      return canGoBack(history) ? load(history.index - 1) : history;
    case "forward":
      return canGoForward(history) ? load(history.index + 1) : history;
    case "refresh":
      return load(history.index);
    case "stop":
      return { ...history, status: "stopped" };
    case "loaded":
      return { ...history, status: "ready" };
  }
};

/** Menu entries for the addresses before or after this one, nearest first. */
export const historyMenu = <Address extends string>(
  { addresses, index: current }: BrowserHistory<Address>,
  which: "back" | "forward" | "all",
  goTo: (index: number) => void,
  labelOf: (address: Address) => string = (address) => address,
): readonly MenuCommand[] => {
  const entries = addresses.map((address, index) => ({
    index,
    entry: command(labelOf(address), () => goTo(index), {
      mark: which === "all" && index === current ? "bullet" : undefined,
    }),
  }));
  const chosen =
    which === "forward"
      ? entries.filter(({ index }) => index > current)
      : entries
          .filter(({ index }) => which === "all" || index < current)
          .reverse();
  return chosen.map(({ entry }) => entry);
};
