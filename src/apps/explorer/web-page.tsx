import { useEffect, useState } from "react";
import { useWindowId } from "@/system/windows";
import { Icon, type ToolbarItem, Viewport } from "@/ui";
import { ensureOnline } from "./connection";
import styles from "./explorer.module.scss";
import { ExplorerFrame } from "./explorer-frame";
import { findPage, type Page } from "./find-page";
import { favorites } from "./menus";
import { historyTools, visitedMenu } from "./tools";
import type { Browser } from "./use-browser";
import { HOME_PAGE, SEARCH_PAGE } from "./web-address";

const createTools = (browser: Browser): readonly ToolbarItem[] => [
  ...historyTools(browser),
  {
    label: "Stop",
    picture: "stop",
    onSelect: () => browser.navigate({ type: "stop" }),
  },
  {
    label: "Refresh",
    picture: "refresh",
    onSelect: () => browser.navigate({ type: "refresh" }),
  },
  {
    label: "Home",
    picture: "home",
    onSelect: () => browser.visit(HOME_PAGE),
  },
  "divider",
  {
    label: "Search",
    picture: "search",
    onSelect: () => browser.visit(SEARCH_PAGE),
  },
  { label: "Favorites", picture: "favorites", menu: favorites(browser) },
  {
    label: "History",
    picture: "history",
    menu: visitedMenu(browser, "all"),
  },
  "divider",
  { label: "Print", picture: "print" },
];

/** A website, as it was in 1998 if possible. */
export const WebPage = ({ browser }: { readonly browser: Browser }) => {
  const windowId = useWindowId();
  const { address, history } = browser;
  const { visit: visitId, status } = history;
  const [found, setFound] = useState<(Page & { visitId: number }) | null>(null);
  const page = found?.visitId === visitId ? found : null;

  useEffect(() => {
    const lookup = new AbortController();
    const open = async () => {
      // The first page of a window opens without going through `navigate`.
      await Promise.resolve();
      if (lookup.signal.aborted || !(await ensureOnline(windowId))) return;
      const next = await findPage(address, lookup.signal);
      if (!lookup.signal.aborted) setFound({ ...next, visitId });
    };
    void open();
    return () => lookup.abort();
  }, [address, visitId, windowId]);

  return (
    <ExplorerFrame
      browser={browser}
      shownAddress={page?.address ?? address}
      source={page?.source ?? address}
      tools={createTools(browser)}
      statusRight={
        <>
          <Icon size={16} name="world-1" />
          Internet
        </>
      }
    >
      <Viewport>
        {page && status !== "stopped" && (
          <iframe
            key={visitId}
            src={page.source}
            className={styles.iframe}
            title="Internet Explorer"
            sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
          />
        )}
      </Viewport>
    </ExplorerFrame>
  );
};
