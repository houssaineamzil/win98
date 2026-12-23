import { explorer, internetExplorer } from "@/apps";
import { iconFor } from "@/system/apps";
import { openFile } from "@/system/dialogs";
import {
  DESKTOP,
  type FileEntry,
  type FilePath,
  folderTitle,
  titleOf,
  useListing,
} from "@/system/files";
import { useTaskbar } from "@/system/taskbar";
import { useDesktopItems } from "../../desktop/desktop-items";
import { AddressToolbar } from "./address-toolbar";
import { ButtonToolbar, type ToolbarButton } from "./toolbar";
import styles from "./toolbars.module.scss";

const link = (name: string, address: string): ToolbarButton => ({
  id: address,
  name,
  icon: "html-4",
  run: () => void internetExplorer.launch({ address }),
});

const links: readonly ToolbarButton[] = [
  link("Free Hotmail", "http://www.hotmail.com/"),
  link("Internet Start", "http://home.microsoft.com/"),
  link("Microsoft", "http://www.microsoft.com/"),
  link("Windows", "http://www.microsoft.com/windows/"),
];

const open = ({ kind, path }: FileEntry): void => {
  if (kind === "folder") explorer.launch({ address: path });
  else openFile(null, path);
};

interface FolderToolbarProps {
  readonly folder: FilePath;
  readonly first?: readonly ToolbarButton[];
}

const FolderToolbar = ({ folder, first = [] }: FolderToolbarProps) => {
  const listing = useListing(folder);
  const entries = listing.status === "ready" ? listing.entries : [];
  return (
    <ButtonToolbar
      title={folderTitle(folder)}
      buttons={[
        ...first,
        ...entries.map((entry) => ({
          id: entry.path,
          name: titleOf(entry),
          icon: iconFor(entry),
          run: () => open(entry),
        })),
      ]}
    />
  );
};

const DesktopToolbar = () => {
  const items = useDesktopItems();
  const first = items.map(({ id, name, icon, open: openItem }) => ({
    id,
    name,
    icon,
    run: () => void openItem(),
  }));
  return <FolderToolbar folder={DESKTOP} first={first} />;
};

/** The toolbars that can be added to the taskbar. */
const Toolbars = () => {
  const { toolbars, folders } = useTaskbar();
  return (
    <div className={styles.root}>
      {toolbars.address && <AddressToolbar />}
      {toolbars.links && <ButtonToolbar title="Links" buttons={links} />}
      {toolbars.desktop && <DesktopToolbar />}
      {folders.map((folder) => (
        <FolderToolbar key={folder} folder={folder} />
      ))}
    </div>
  );
};

export default Toolbars;
