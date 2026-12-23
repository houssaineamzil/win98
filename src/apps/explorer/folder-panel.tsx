import { folderIcon } from "@/system/apps";
import { dateOf, sizeOf } from "@/system/file-commands";
import {
  type FileEntry,
  type FilePath,
  folderTitle,
  isSamePath,
  NETWORK,
  RECYCLED,
  typeOf,
} from "@/system/files";
import { Icon } from "@/ui";
import styles from "./explorer.module.scss";

const about = (folder: FilePath): readonly string[] => {
  if (isSamePath(folder, NETWORK)) {
    return [
      "This folder contains links to all the computers in your workgroup and on the entire network.",
    ];
  }
  if (isSamePath(folder, RECYCLED)) {
    return [
      "This folder contains files and folders that you have deleted from your computer.",
      "To get something back, cut it here and paste it in another folder.",
    ];
  }
  return [];
};

const EntryDetails = ({ entry }: { readonly entry: FileEntry }) => (
  <>
    <p>
      <b>
        <bdi>{entry.name}</bdi>
      </b>
      <br />
      {typeOf(entry)}
    </p>
    <p>
      Modified:
      <br />
      {dateOf(entry)}
    </p>
    {entry.kind === "file" && <p>Size: {sizeOf(entry)}</p>}
  </>
);

interface FolderPanelProps {
  readonly folder: FilePath;
  readonly selected: readonly FileEntry[];
}

/** The left side of a folder shown as a web page. */
export const FolderPanel = ({ folder, selected }: FolderPanelProps) => {
  const [first, ...others] = selected;
  return (
    <aside className={styles.panel}>
      <Icon name={folderIcon(folder)} />
      <h2>
        <bdi>{folderTitle(folder)}</bdi>
      </h2>
      <div className={styles.rainbow} />
      {!first && (
        <>
          {about(folder).map((text) => (
            <p key={text}>{text}</p>
          ))}
          <p>Select an item to view its description.</p>
        </>
      )}
      {first && others.length === 0 && <EntryDetails entry={first} />}
      {others.length > 0 && <p>{selected.length} items selected.</p>}
    </aside>
  );
};
