import { useState } from "react";
import { type FilePath, ROOT } from "@/system/files";
import { taskbar } from "@/system/taskbar";
import { useWindowId, windows } from "@/system/windows";
import { Button } from "@/ui";
import { FolderTree } from "./folder-tree";
import styles from "./new-toolbar.module.scss";

const NewToolbar = () => {
  const windowId = useWindowId();
  const [folder, setFolder] = useState<FilePath>(ROOT);
  const close = () => void windows.requestClose(windowId);

  return (
    <form
      className={styles.root}
      onSubmit={(event) => {
        event.preventDefault();
        taskbar.addFolder(folder);
        close();
      }}
      onKeyDown={(event) => event.key === "Escape" && close()}
    >
      <p>Choose a folder to show on the taskbar.</p>
      <div className={styles.tree} role="tree" aria-label="Folders">
        <FolderTree
          folder={ROOT}
          selected={folder}
          onSelect={setFolder}
          isOpenAtFirst
        />
      </div>
      <div className={styles.buttons}>
        <Button type="submit">OK</Button>
        <Button onClick={close}>Cancel</Button>
      </div>
    </form>
  );
};

export default NewToolbar;
