import { useState } from "react";
import { explorer, openAddress } from "@/apps";
import { command } from "@/shared/menu";
import { folderIcon } from "@/system/apps";
import { contextMenu } from "@/system/context-menu";
import {
  DOCUMENTS,
  folderTitle,
  NETWORK,
  PICTURES,
  RECYCLED,
  ROOT,
} from "@/system/files";
import { Icon } from "@/ui";
import { Toolbar } from "./toolbar";
import styles from "./toolbars.module.scss";

const places = [ROOT, DOCUMENTS, PICTURES, NETWORK, RECYCLED].map((folder) =>
  command(
    folderTitle(folder),
    () => void explorer.launch({ address: folder }),
    { icon: folderIcon(folder) },
  ),
);

/** Opens a website, folder, file or program by its name. */
export const AddressToolbar = () => {
  const [typed, setTyped] = useState("");

  return (
    <Toolbar title="Address">
      <form
        className={styles.address}
        onSubmit={(event) => {
          event.preventDefault();
          void openAddress(typed);
        }}
      >
        <Icon name="html-4" size={16} />
        <input
          type="text"
          aria-label="Address"
          value={typed}
          maxLength={2048}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setTyped(event.target.value)}
        />
        <button
          type="button"
          className={styles.arrow}
          title="Places"
          onClick={(event) => contextMenu.open(event, places)}
        />
      </form>
    </Toolbar>
  );
};
