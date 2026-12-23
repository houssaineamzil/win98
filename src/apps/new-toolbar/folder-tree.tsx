import { clsx } from "clsx";
import { useState } from "react";
import { folderIcon } from "@/system/apps";
import { type FilePath, folderTitle, useListing } from "@/system/files";
import { Icon } from "@/ui";
import styles from "./new-toolbar.module.scss";

interface FolderTreeProps {
  readonly folder: FilePath;
  readonly selected: FilePath;
  readonly onSelect: (folder: FilePath) => void;
  readonly isOpenAtFirst?: boolean;
}

/** A folder, and the ones in it once it's opened. */
export const FolderTree = ({
  folder,
  selected,
  onSelect,
  isOpenAtFirst = false,
}: FolderTreeProps) => {
  const [isOpen, setIsOpen] = useState(isOpenAtFirst);
  const listing = useListing(folder);
  const folders =
    listing.status === "ready"
      ? listing.entries.filter(({ kind }) => kind === "folder")
      : [];
  const title = folderTitle(folder);
  const isSelected = folder === selected;

  return (
    <div className={styles.branch}>
      <div className={styles.row}>
        {folders.length > 0 && (
          <button
            type="button"
            tabIndex={-1}
            className={styles.toggle}
            aria-label={isOpen ? `Close ${title}` : `Open ${title}`}
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? "-" : "+"}
          </button>
        )}
        <button
          type="button"
          role="treeitem"
          aria-selected={isSelected}
          aria-expanded={folders.length > 0 ? isOpen : undefined}
          className={clsx(styles.folder, isSelected && styles.selected)}
          onClick={() => onSelect(folder)}
          onDoubleClick={() => setIsOpen(!isOpen)}
          onKeyDown={({ key }) => {
            if (key === "ArrowRight") setIsOpen(true);
            if (key === "ArrowLeft") setIsOpen(false);
          }}
        >
          <Icon name={folderIcon(folder)} size={16} />
          <bdi>{title}</bdi>
        </button>
      </div>
      {isOpen &&
        folders.map(({ path }) => (
          <FolderTree
            key={path}
            folder={path}
            selected={selected}
            onSelect={onSelect}
          />
        ))}
    </div>
  );
};
