import { type ReactNode, useEffect, useState } from "react";
import { openPath } from "@/system/apps";
import { showError } from "@/system/dialogs";
import {
  useWindowIcon,
  useWindowId,
  useWindowMenus,
  useWindowTitle,
} from "@/system/windows";
import {
  AddressBar,
  BarStack,
  ButtonBar,
  MenuBar,
  StatusBar,
  type ToolbarItem,
} from "@/ui";
import { useConnection } from "./connection";
import styles from "./explorer.module.scss";
import { explorer } from "./index";
import { findDestination, iconOf, titleOf } from "./location";
import { createMenus, placeEntries } from "./menus";
import type { BarId, Browser } from "./use-browser";
import type { FileCommands } from "./use-file-commands";

interface ExplorerFrameProps {
  readonly browser: Browser;
  /** Replaces the address when a website turns out to live elsewhere. */
  readonly shownAddress?: string;
  readonly tools: readonly ToolbarItem[];
  readonly commands?: FileCommands;
  readonly source?: string;
  readonly statusLeft?: ReactNode;
  readonly statusRight?: ReactNode;
  readonly children: ReactNode;
}

const swap = (
  bars: readonly BarId[],
  first: BarId,
  second: BarId,
): readonly BarId[] =>
  bars.map((bar) => {
    if (bar === first) return second;
    return bar === second ? first : bar;
  });

/** The bars around a folder or a website. */
export const ExplorerFrame = ({
  browser,
  shownAddress = browser.address,
  tools,
  commands,
  source,
  statusLeft,
  statusRight,
  children,
}: ExplorerFrameProps) => {
  const windowId = useWindowId();
  const { address, history, view, changeView, visit } = browser;
  const title = titleOf(shownAddress);
  const [typed, setTyped] = useState(title);
  const [description, setDescription] = useState<string | null>(null);
  const isOffline = useConnection((state) => state.isOffline);

  // biome-ignore lint/correctness/useExhaustiveDependencies: starts over on every visit, even to the same place.
  useEffect(() => setTyped(titleOf(address)), [address, history.visit]);
  useEffect(() => {
    // Unless something else was typed in the meantime.
    setTyped((current) => (current === titleOf(address) ? title : current));
  }, [address, title]);

  const menus = createMenus({
    windowId,
    browser,
    isOffline,
    onNewWindow: () => void explorer.launch({ address }),
    commands: commands ?? null,
    source: source ?? null,
  });
  useWindowTitle(title);
  useWindowIcon(iconOf(address));
  useWindowMenus(menus, { drawsOwnMenus: true });

  const openTyped = async () => {
    if (typed.trim() === "") return;
    if (typed === title) {
      browser.navigate({ type: "refresh" });
      return;
    }
    const destination = await findDestination(typed, address);
    if (destination.kind === "location") visit(destination.address);
    else if (destination.kind === "problem") {
      await showError(windowId, "Address", `${typed}\n${destination.message}`);
    } else if (!openPath(destination.path)) {
      await showError(
        windowId,
        "Address",
        "There is no program on this computer that can open this file yet.",
      );
    }
  };

  const bars: Record<BarId, ReactNode> = {
    menus: <MenuBar menus={menus} onDescribe={setDescription} />,
    buttons: view.buttons && (
      <ButtonBar items={tools} hasLabels={view.textLabels} />
    ),
    address: view.addressBar && (
      <AddressBar
        icon={iconOf(address)}
        value={typed}
        onChange={setTyped}
        onSubmit={() => void openTyped()}
        choices={{ title: "Places", entries: placeEntries(browser) }}
      />
    ),
  };

  return (
    <div className={styles.root}>
      <BarStack
        bars={view.bars
          .map((id) => ({ id, content: bars[id] }))
          .filter(({ content }) => content)}
        onSwap={(dragged, other) =>
          changeView({ bars: swap(view.bars, dragged, other) })
        }
      />
      {children}
      {view.statusBar && (
        <StatusBar
          left={statusLeft}
          right={statusRight}
          message={description}
        />
      )}
    </div>
  );
};
