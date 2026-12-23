import { clsx } from "clsx";
import { type FormEvent, useState } from "react";
import { iconFor } from "@/system/apps";
import {
  type FileDialogRequest,
  showError,
  showMessage,
} from "@/system/dialogs";
import {
  DESKTOP,
  extensionOf,
  type FileEntry,
  FileError,
  type FilePath,
  files,
  nameOf,
  parentOf,
  resolvePath,
  titleOf,
} from "@/system/files";
import { Button, Icon, Select, TextInput } from "@/ui";
import { DialogFrame, type DialogPlacement } from "./dialog-frame";
import styles from "./file-dialog.module.scss";
import { useFolder } from "./use-folder";

/** Goes on to what a shortcut opens. Programs stay shortcuts. */
const findTarget = async (path: FilePath): Promise<FileEntry | null> => {
  const entry = await files.find(path);
  if (!entry?.target || entry.target.kind === "program") return entry;
  const target = await files.find(entry.target.path);
  if (!target) throw new FileError("not-found");
  return target;
};

const SIZE = { width: 440, height: 300 };

const withExtension = (
  path: FilePath,
  extensions: readonly string[],
): FilePath => {
  const [first] = extensions;
  return first && extensionOf(nameOf(path)) === "" ? `${path}.${first}` : path;
};

export const FileDialog = ({
  dialog,
  ...placement
}: DialogPlacement & { readonly dialog: FileDialogRequest }) => {
  const { kind, title, ownerId, fileTypes } = dialog;
  const isSaving = kind === "save-file";
  const [typeIndex, setTypeIndex] = useState(dialog.typeIndex);
  const extensions = fileTypes[typeIndex]?.extensions ?? [];
  const { folder, setFolder, listing, entries } = useFolder(
    dialog.folder,
    extensions,
  );
  const [fileName, setFileName] = useState(dialog.fileName);
  const parent = parentOf(folder);

  const confirmSave = async (path: FilePath) => {
    const existing = await files.find(path);
    if (existing) {
      const answer = await showMessage(ownerId, {
        title,
        message: `${existing.path} already exists.\nDo you want to replace it?`,
        icon: "warning",
        buttons: ["yes", "no"],
        dismissButton: "no",
      });
      if (answer === "no") return;
    }
    dialog.choose({ path, typeIndex });
  };

  const choose = async (typedName: string) => {
    if (typedName.trim() === "") return;
    try {
      const typed = resolvePath(typedName, folder);
      const typedEntry = await findTarget(typed);
      if (typedEntry?.kind === "folder") {
        setFolder(typedEntry.path);
        setFileName(isSaving ? dialog.fileName : "");
        return;
      }
      if (typedEntry && !isSaving) {
        dialog.choose({ path: typedEntry.path, typeIndex });
        return;
      }

      const path = withExtension(typed, extensions);
      if (isSaving) {
        await confirmSave(path);
        return;
      }
      const entry = await files.find(path);
      if (entry?.kind !== "file") throw new FileError("not-found");
      dialog.choose({ path: entry.path, typeIndex });
    } catch (error) {
      if (!(error instanceof FileError)) throw error;
      await showError(ownerId, title, `${typedName}\n${error.message}`);
    }
  };

  const chooseType = (index: number) => {
    setTypeIndex(index);
    const [extension] = fileTypes[index]?.extensions ?? [];
    const current = extensionOf(fileName);
    // The name follows the type, unless it ends in something else entirely.
    if (
      isSaving &&
      extension &&
      fileTypes.some((type) => type.extensions.includes(current)) &&
      !fileTypes[index]?.extensions.includes(current)
    ) {
      setFileName(fileName.slice(0, -current.length) + extension);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void choose(fileName);
  };

  const select = (entry: FileEntry) => {
    if (entry.kind === "file") setFileName(entry.name);
  };

  return (
    <DialogFrame dialog={dialog} size={SIZE} {...placement}>
      <form className={styles.root} onSubmit={submit}>
        <div className={styles.location}>
          <span>{isSaving ? "Save in:" : "Look in:"}</span>
          <div className={styles.folder}>
            <Icon name="directory_open_cool-1" size={16} />
            <bdi>{folder}</bdi>
          </div>
          <Button
            isIcon
            title="Up One Level"
            aria-label="Up One Level"
            disabled={!parent}
            onClick={() => parent && setFolder(parent)}
          >
            <Icon name="directory_closed-1" size={16} />
          </Button>
          <Button
            isIcon
            title="View Desktop"
            aria-label="View Desktop"
            onClick={() => setFolder(DESKTOP)}
          >
            <Icon name="desktop_old-4" size={16} />
          </Button>
        </div>

        <div className={styles.list}>
          {listing.status === "failed" && (
            <p className={styles.empty}>{listing.message}</p>
          )}
          {entries.map((entry) => (
            <button
              key={entry.path}
              type="button"
              title={titleOf(entry)}
              className={clsx(
                styles.entry,
                entry.name === fileName && styles.selected,
              )}
              onClick={() => select(entry)}
              onDoubleClick={() => void choose(entry.name)}
              onKeyDown={(event) => {
                if (event.key !== "Enter") return;
                event.preventDefault();
                void choose(entry.name);
              }}
            >
              <Icon name={iconFor(entry)} size={16} />
              <span>
                <bdi>{titleOf(entry)}</bdi>
              </span>
            </button>
          ))}
        </div>

        <div className={styles.fields}>
          <label htmlFor={`${dialog.id}-name`}>File name:</label>
          <TextInput
            id={`${dialog.id}-name`}
            value={fileName}
            maxLength={1024}
            autoComplete="off"
            spellCheck={false}
            autoFocus
            onFocus={(event) => event.target.select()}
            onChange={(event) => setFileName(event.target.value)}
          />
          <Button type="submit">{isSaving ? "Save" : "Open"}</Button>

          <label htmlFor={`${dialog.id}-type`}>
            {isSaving ? "Save as type:" : "Files of type:"}
          </label>
          <Select
            id={`${dialog.id}-type`}
            value={typeIndex}
            onChange={(event) => chooseType(Number(event.target.value))}
          >
            {fileTypes.map(({ label }, index) => (
              <option key={label} value={index}>
                {label}
              </option>
            ))}
          </Select>
          <Button onClick={dialog.dismiss}>Cancel</Button>
        </div>
      </form>
    </DialogFrame>
  );
};
