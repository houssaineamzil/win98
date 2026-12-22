import type { ToolbarItem } from "@/ui";
import { canGoBack, canGoForward, historyMenu } from "./history";
import { titleOf } from "./location";
import type { Browser } from "./use-browser";

export const visitedMenu = (
  { history, navigate }: Browser,
  which: "back" | "forward" | "all",
) =>
  historyMenu(
    history,
    which,
    (index) => navigate({ type: "go", index }),
    titleOf,
  );

/** Back and Forward, the first buttons of every window. */
export const historyTools = (browser: Browser): readonly ToolbarItem[] => [
  {
    label: "Back",
    picture: "back",
    onSelect: canGoBack(browser.history)
      ? () => browser.navigate({ type: "back" })
      : undefined,
    arrow: { title: "Earlier pages", entries: visitedMenu(browser, "back") },
  },
  {
    label: "Forward",
    picture: "forward",
    onSelect: canGoForward(browser.history)
      ? () => browser.navigate({ type: "forward" })
      : undefined,
    arrow: { title: "Later pages", entries: visitedMenu(browser, "forward") },
  },
];
