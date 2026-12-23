import { type FormEvent, useState } from "react";
import type { AppProps } from "@/system/apps";
import { chooseFileToOpen, reportFileErrors } from "@/system/dialogs";
import { addShortcut } from "@/system/file-commands";
import { DOCUMENTS, type ShortcutTarget } from "@/system/files";
import { useWindowId, windows } from "@/system/windows";
import { Button, Icon, TextInput } from "@/ui";
import styles from "./create-shortcut.module.scss";
import { findTarget } from "./find-target";
import type { CreateShortcutArgs } from "./index";

const ALL_FILES = [{ label: "All Files (*.*)", extensions: [] }];

const CreateShortcut = ({ args: { folder } }: AppProps<CreateShortcutArgs>) => {
  const windowId = useWindowId();
  const [commandLine, setCommandLine] = useState("");
  const [name, setName] = useState("");
  /** Known on the second page. */
  const [target, setTarget] = useState<ShortcutTarget | null>(null);
  const close = () => void windows.requestClose(windowId);

  const goTo = (next: ShortcutTarget | null) => {
    setTarget(next);
    windows.update(windowId, {
      title: next ? "Select a Title for the Program" : "Create Shortcut",
    });
  };

  const browse = async () => {
    const path = await chooseFileToOpen(windowId, {
      fileTypes: ALL_FILES,
      folder: DOCUMENTS,
      fileName: "",
    });
    if (path) setCommandLine(path);
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    await reportFileErrors(windowId, "Create Shortcut", async () => {
      if (target) {
        await addShortcut(target, name, folder);
        close();
        return;
      }
      const found = await findTarget(commandLine);
      setName(found.title);
      goTo(found.target);
    });
  };

  return (
    <form
      className={styles.root}
      onSubmit={submit}
      onKeyDown={(event) => event.key === "Escape" && close()}
    >
      <div className={styles.page}>
        <div className={styles.picture}>
          <Icon name="directory_closed-1" size={32} />
          <Icon name="file_win_shortcut-1" size={32} />
        </div>
        {target ? (
          <div key="name" className={styles.fields}>
            <label htmlFor={`${windowId}-name`}>
              Select a name for the shortcut:
            </label>
            <TextInput
              id={`${windowId}-name`}
              value={name}
              maxLength={250}
              autoComplete="off"
              spellCheck={false}
              autoFocus
              onFocus={(event) => event.target.select()}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
        ) : (
          <div key="target" className={styles.fields}>
            <p>
              Type the location and name of the item you want to create a
              shortcut to. Or, search for the item by clicking Browse.
            </p>
            <label htmlFor={`${windowId}-command`}>Command line:</label>
            <TextInput
              id={`${windowId}-command`}
              value={commandLine}
              maxLength={1024}
              autoComplete="off"
              spellCheck={false}
              autoFocus
              onChange={(event) => setCommandLine(event.target.value)}
            />
            <Button className={styles.browse} onClick={browse}>
              Browse...
            </Button>
          </div>
        )}
      </div>
      <div className={styles.buttons}>
        <Button disabled={!target} onClick={() => goTo(null)}>
          &lt; Back
        </Button>
        <Button
          type="submit"
          disabled={(target ? name : commandLine).trim() === ""}
        >
          {target ? "Finish" : "Next >"}
        </Button>
        <Button className={styles.cancel} onClick={close}>
          Cancel
        </Button>
      </div>
    </form>
  );
};

export default CreateShortcut;
