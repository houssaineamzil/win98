import type { AppProps } from "@/system/apps";
import { FolderPage } from "./folder-page";
import type { ExplorerArgs } from "./index";
import { isFolder } from "./location";
import { useBrowser } from "./use-browser";
import { WebPage } from "./web-page";

/** My Computer and Internet Explorer: one window for folders and websites. */
const Explorer = ({ args }: AppProps<ExplorerArgs>) => {
  const browser = useBrowser(args.address);
  return isFolder(browser.address) ? (
    <FolderPage browser={browser} folder={browser.address} />
  ) : (
    <WebPage browser={browser} />
  );
};

export default Explorer;
