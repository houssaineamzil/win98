import { type AppDefinition, defineApp } from "@/system/apps";
import { ROOT } from "@/system/files";
import { HOME_PAGE, pageExtensions, toPageAddress } from "./web-address";

export interface ExplorerArgs {
  /** A folder such as `C:\\My Documents`, or the address of a website. */
  readonly address: string;
}

const shared = {
  window: {
    size: { width: 864, height: 573 },
    minSize: { width: 240, height: 220 },
  },
  load: () => import("./explorer"),
} satisfies Partial<AppDefinition<ExplorerArgs>>;

// As in Windows 98, both are the same program with a different start.

export const explorer = defineApp<ExplorerArgs>({
  ...shared,
  id: "explorer",
  name: "My Computer",
  icon: "computer_explorer-1",
  commands: ["explorer"],
  defaultArgs: { address: ROOT },
  documents: {
    // Folders have no extension: they are opened by name.
    types: [],
    toArgs: (path) => ({ address: path }),
  },
});

export const internetExplorer = defineApp<ExplorerArgs>({
  ...shared,
  id: "internet-explorer",
  name: "Internet Explorer",
  icon: "msie1-4",
  commands: ["iexplore"],
  defaultArgs: { address: HOME_PAGE },
  documents: {
    types: [{ extensions: pageExtensions, icon: "html-0" }],
    toArgs: (path) => ({ address: toPageAddress(path) }),
  },
});

/** For address bars outside of a window. */
export const openAddress = async (typed: string): Promise<void> =>
  (await import("./open-address")).openAddress(typed);
