import { folderIcon } from "@/system/apps";
import {
  dateOf,
  deletionOf,
  type FileCommands,
  sizeOf,
} from "@/system/file-commands";
import {
  type FileEntry,
  type FilePath,
  folderTitle,
  isSamePath,
  NETWORK,
  RECYCLED,
  titleOf,
  typeOf,
} from "@/system/files";
import { Button, Icon } from "@/ui";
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
    ];
  }
  return [];
};

const EntryDetails = ({ entry }: { readonly entry: FileEntry }) => (
  <>
    <p>
      <b>
        <bdi>{titleOf(entry)}</bdi>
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
    {entry.deleted && (
      <>
        <p>
          Original Location:
          <br />
          <bdi>{deletionOf(entry).from}</bdi>
        </p>
        <p>
          Deleted:
          <br />
          {deletionOf(entry).date}
        </p>
      </>
    )}
  </>
);

const BinButtons = ({
  commands: { emptyBin, restoreAll },
}: {
  readonly commands: FileCommands;
}) => (
  <>
    <p>To permanently remove all items and reclaim disk space, click:</p>
    <Button
      className={styles.binButton}
      disabled={!emptyBin}
      onClick={emptyBin}
    >
      Empty Recycle Bin
    </Button>
    <p>To move all items back to their original locations, click:</p>
    <Button
      className={styles.binButton}
      disabled={!restoreAll}
      onClick={restoreAll}
    >
      Restore All
    </Button>
  </>
);

interface FolderPanelProps {
  readonly folder: FilePath;
  readonly selected: readonly FileEntry[];
  readonly commands: FileCommands;
}

/** The left side of a folder shown as a web page. */
export const FolderPanel = ({
  folder,
  selected,
  commands,
}: FolderPanelProps) => {
  const [first, ...others] = selected;
  return (
    <aside className={styles.panel}>
      <Icon name={folderIcon(folder, commands.emptyBin !== undefined)} />
      <h2>
        <bdi>{folderTitle(folder)}</bdi>
      </h2>
      <div className={styles.rainbow} />
      {!first && (
        <>
          {about(folder).map((text) => (
            <p key={text}>{text}</p>
          ))}
          {commands.isInBin && <BinButtons commands={commands} />}
          <p>Select an item to view its description.</p>
        </>
      )}
      {first && others.length === 0 && <EntryDetails entry={first} />}
      {others.length > 0 && <p>{selected.length} items selected.</p>}
    </aside>
  );
};
