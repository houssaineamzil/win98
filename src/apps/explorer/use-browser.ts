import { useCallback, useReducer, useState } from "react";
import type { Order } from "@/system/file-commands";
import { useWindowId } from "@/system/windows";
import type { ViewMode } from "@/ui";
import { ensureOnline } from "./connection";
import {
  type BrowserAction,
  type BrowserHistory,
  browse,
  currentAddress,
  startHistory,
} from "./history";
import { isFolder } from "./location";
import { pagePath } from "./web-address";

export type BarId = "menus" | "buttons" | "address";
export type FolderView = Exclude<ViewMode, "desktop">;

/** Everything the View menu can change. */
export interface ViewOptions {
  readonly buttons: boolean;
  readonly addressBar: boolean;
  readonly textLabels: boolean;
  readonly statusBar: boolean;
  readonly webPage: boolean;
  readonly mode: FolderView;
  readonly order: Order;
  /** Top to bottom. */
  readonly bars: readonly BarId[];
}

const defaultView: ViewOptions = {
  buttons: true,
  addressBar: true,
  textLabels: true,
  statusBar: true,
  webPage: true,
  mode: "large",
  order: "name",
  bars: ["menus", "buttons", "address"],
};

export interface Browser {
  readonly address: string;
  readonly history: BrowserHistory;
  readonly navigate: (action: BrowserAction) => void;
  readonly visit: (address: string) => void;
  readonly view: ViewOptions;
  readonly changeView: (changes: Partial<ViewOptions>) => void;
}

/** What one window shows and has shown, folders and websites alike. */
export const useBrowser = (start: string): Browser => {
  const windowId = useWindowId();
  const [history, dispatch] = useReducer(browse<string>, start, startHistory);
  const [view, setView] = useState(defaultView);

  const navigate = useCallback(
    async (action: BrowserAction) => {
      const next = browse(history, action);
      const loads = next.visit !== history.visit;
      if (
        loads &&
        !isFolder(currentAddress(next)) &&
        !pagePath(currentAddress(next)) &&
        !(await ensureOnline(windowId))
      ) {
        return;
      }
      dispatch(action);
    },
    [history, windowId],
  );

  return {
    address: currentAddress(history),
    history,
    navigate: (action) => void navigate(action),
    visit: (address) => void navigate({ type: "visit", address }),
    view,
    changeView: (changes) => setView((current) => ({ ...current, ...changes })),
  };
};
