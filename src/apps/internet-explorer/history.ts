/**
 * The addresses visited from the address bar, buttons and menus. Links clicked
 * inside a page are invisible to us: browsers hide what other sites do.
 */
export interface BrowserHistory {
  readonly addresses: readonly [string, ...string[]];
  readonly index: number;
  /** Changes on refresh, so the page loads again. */
  readonly visit: number;
  readonly status: "loading" | "ready" | "stopped";
}

export type BrowserAction =
  | { readonly type: "visit"; readonly address: string }
  | { readonly type: "back" | "forward" | "refresh" | "stop" | "loaded" };

export const startHistory = (address: string): BrowserHistory => ({
  addresses: [address],
  index: 0,
  visit: 0,
  status: "loading",
});

export const canGoBack = ({ index }: BrowserHistory): boolean => index > 0;
export const canGoForward = ({ index, addresses }: BrowserHistory): boolean =>
  index < addresses.length - 1;
export const currentAddress = ({ index, addresses }: BrowserHistory): string =>
  addresses[index] ?? addresses[0];

export const browse = (
  history: BrowserHistory,
  action: BrowserAction,
): BrowserHistory => {
  const load = (index: number): BrowserHistory => ({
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
