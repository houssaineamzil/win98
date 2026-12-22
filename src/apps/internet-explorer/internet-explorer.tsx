import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { openExternalLink } from "@/shared/external-link";
import { command, type Menu, separator } from "@/shared/menu";
import type { AppProps } from "@/system/apps";
import { useWindowId, useWindowMenus, windows } from "@/system/windows";
import { HOME_PAGE, MSN, toAddress } from "./address";
import { findPage, type Page } from "./find-page";
import {
  browse,
  canGoBack,
  canGoForward,
  currentAddress,
  startHistory,
} from "./history";
import type { InternetExplorerArgs } from "./index";
import styles from "./internet-explorer.module.scss";

const InternetExplorer = ({ args }: AppProps<InternetExplorerArgs>) => {
  const windowId = useWindowId();
  const addressBarRef = useRef<HTMLInputElement>(null);
  const [history, dispatch] = useReducer(browse, args.url, startHistory);
  const address = currentAddress(history);
  const [typed, setTyped] = useState(address);
  const hasBack = canGoBack(history);
  const hasForward = canGoForward(history);
  const isLoading = history.status === "loading";

  const { visit: visitId } = history;
  const [found, setFound] = useState<(Page & { visitId: number }) | null>(null);
  const page = found?.visitId === visitId ? found : null;

  useEffect(() => {
    const lookup = new AbortController();
    setTyped(address);
    const open = async () => {
      const next = await findPage(address, lookup.signal);
      if (lookup.signal.aborted) return;
      setFound({ ...next, visitId });
      // Unless something else was typed in the meantime.
      setTyped((current) => (current === address ? next.address : current));
    };
    void open();
    return () => lookup.abort();
  }, [address, visitId]);

  const visit = () => {
    const next = toAddress(typed);
    if (next) dispatch({ type: "visit", address: next });
  };

  const source = page?.source ?? address;

  const menus = useMemo<readonly Menu[]>(() => {
    const open = (label: string, url: string) =>
      command(label, () => dispatch({ type: "visit", address: url }));
    const back = () => dispatch({ type: "back" });
    const forward = () => dispatch({ type: "forward" });
    const refresh = command("&Refresh", () => dispatch({ type: "refresh" }));
    return [
      {
        label: "&File",
        entries: [
          command("&Open...", () => addressBarRef.current?.select(), {
            shortcut: "Ctrl+L",
          }),
          command("Open in New &Tab", () => openExternalLink(source)),
          separator,
          command("&Close", () => void windows.requestClose(windowId)),
        ],
      },
      {
        label: "&Edit",
        entries: [command("Cu&t"), command("&Copy"), command("&Paste")],
      },
      {
        label: "&View",
        entries: [
          command("&Toolbars"),
          command("Status &Bar"),
          separator,
          refresh,
        ],
      },
      {
        label: "&Go",
        entries: [
          command("&Back", back, { disabled: !hasBack }),
          command("&Forward", forward, { disabled: !hasForward }),
          separator,
          open("&Home", HOME_PAGE),
          separator,
          command("&Stop", () => dispatch({ type: "stop" }), {
            disabled: !isLoading,
          }),
          refresh,
        ],
      },
      {
        label: "F&avorites",
        entries: [
          command("&Add to Favorites..."),
          command("&Organize Favorites..."),
          separator,
          open("Google", HOME_PAGE),
          open("MSN", MSN),
        ],
      },
      {
        label: "&Help",
        entries: [
          command("&Contents and Index"),
          separator,
          command("&About Internet Explorer"),
        ],
      },
    ];
  }, [windowId, source, hasBack, hasForward, isLoading]);
  useWindowMenus(menus);

  return (
    <div className={styles.root}>
      <div className={styles.toolbar}>
        <div className={styles.navigationButtons}>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => dispatch({ type: "back" })}
            disabled={!hasBack}
            title="Back"
          >
            ←
          </button>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => dispatch({ type: "forward" })}
            disabled={!hasForward}
            title="Forward"
          >
            →
          </button>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => dispatch({ type: isLoading ? "stop" : "refresh" })}
            title={isLoading ? "Stop" : "Refresh"}
          >
            {isLoading ? "✕" : "↻"}
          </button>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => dispatch({ type: "visit", address: HOME_PAGE })}
            title="Home"
          >
            🏠
          </button>
        </div>
        <form
          className={styles.addressBar}
          onSubmit={(event) => {
            event.preventDefault();
            visit();
          }}
        >
          <span className={styles.label}>Address</span>
          <input
            ref={addressBarRef}
            type="text"
            aria-label="Address"
            className={styles.input}
            value={typed}
            maxLength={2048}
            onChange={(event) => setTyped(event.target.value)}
          />
          <button type="submit" className={styles.goButton}>
            Go
          </button>
        </form>
      </div>
      <div className={styles.content}>
        {page && history.status !== "stopped" && (
          <iframe
            key={visitId}
            src={page.source}
            className={styles.iframe}
            onLoad={() => dispatch({ type: "loaded" })}
            title="Internet Explorer"
            sandbox="allow-same-origin allow-scripts allow-popups allow-forms"
          />
        )}
      </div>
    </div>
  );
};

export default InternetExplorer;
