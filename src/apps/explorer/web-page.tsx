import { useEffect, useEffectEvent, useRef, useState } from "react";
import { openFile, reportFileErrors } from "@/system/dialogs";
import { extensionOf, nameOf } from "@/system/files";
import { useDroppedFiles, useWindowId } from "@/system/windows";
import { Icon, type ToolbarItem, Viewport } from "@/ui";
import { ensureOnline } from "./connection";
import styles from "./explorer.module.scss";
import { ExplorerFrame } from "./explorer-frame";
import { findPage, type Page, readPage } from "./find-page";
import type { HtmlPage } from "./github";
import { favorites } from "./menus";
import { historyTools, visitedMenu } from "./tools";
import type { Browser } from "./use-browser";
import {
  HOME_PAGE,
  pageExtensions,
  pagePath,
  SEARCH_PAGE,
  toPageAddress,
} from "./web-address";

/**
 * What a page made on this computer may do. Never `allow-same-origin`: its scripts
 * could then reach the desktop and every file on it.
 */
const HTML_SANDBOX = "allow-scripts allow-popups allow-forms";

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
  const { address, history, visit } = browser;
  const pageRef = useRef<HTMLIFrameElement>(null);
  const { visit: visitId, status } = history;
  const [found, setFound] = useState<
    ((Page | HtmlPage) & { readonly visitId: number }) | null
  >(null);
  const page = found?.visitId === visitId ? found : null;
  const path = pagePath(address);
  const source = page && "source" in page ? page.source : address;

  useEffect(() => {
    const lookup = new AbortController();
    const open = async () => {
      // The first page of a window opens without going through `navigate`.
      await Promise.resolve();
      if (lookup.signal.aborted) return;
      if (!path && !(await ensureOnline(windowId))) return;
      const next = path
        ? await reportFileErrors(windowId, "Internet Explorer", () =>
            readPage(address, path),
          )
        : await findPage(address, lookup.signal);
      if (next && !lookup.signal.aborted) setFound({ ...next, visitId });
    };
    void open();
    return () => lookup.abort();
  }, [address, path, visitId, windowId]);

  useDroppedFiles(([first]) => {
    if (!first) return;
    if (pageExtensions.includes(extensionOf(nameOf(first)))) {
      visit(toPageAddress(first));
    } else openFile(windowId, first);
  });

  // Pages drawn here ask for their links to be opened in this window.
  const isDrawn = page !== null && "html" in page && !path;
  const followLink = useEffectEvent(
    ({ source, data }: MessageEvent<string>) => {
      if (source !== pageRef.current?.contentWindow) return;
      if (typeof data !== "string" || data.length > 2048) return;
      if (/^https?:\/\//i.test(data) && URL.canParse(data)) visit(data);
    },
  );
  useEffect(() => {
    if (!isDrawn) return;
    const listen = (event: MessageEvent<string>) => followLink(event);
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [isDrawn]);

  return (
    <ExplorerFrame
      browser={browser}
      shownAddress={page?.address ?? address}
      {...(!path && { source })}
      tools={createTools(browser)}
      statusRight={
        <>
          <Icon size={16} name={path ? "computer-1" : "world-1"} />
          {path ? "My Computer" : "Internet"}
        </>
      }
    >
      <Viewport>
        {page && status !== "stopped" && (
          <iframe
            key={visitId}
            ref={pageRef}
            {...("html" in page
              ? {
                  srcDoc: page.html,
                  sandbox: isDrawn
                    ? `allow-downloads ${HTML_SANDBOX}`
                    : HTML_SANDBOX,
                }
              : {
                  src: page.source,
                  sandbox: `allow-same-origin ${HTML_SANDBOX}`,
                })}
            className={styles.iframe}
            title="Internet Explorer"
          />
        )}
      </Viewport>
    </ExplorerFrame>
  );
};
