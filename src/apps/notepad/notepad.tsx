import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import type { AppProps } from "@/system/apps";
import {
  useCloseGuard,
  useDroppedFiles,
  useWindowId,
  useWindowMenus,
  useWindowTitle,
} from "@/system/windows";
import { Viewport } from "@/ui";
import { createTextDocument, documentName, hasChanges } from "./document";
import type { NotepadArgs } from "./index";
import { createNotepadMenus } from "./menus";
import styles from "./notepad.module.scss";

const Notepad = ({ args: { path } }: AppProps<NotepadArgs>) => {
  const windowId = useWindowId();
  const textAreaRef = useRef<HTMLTextAreaElement>(null);
  const [textDocument] = useState(() => createTextDocument(windowId));
  const state = useStore(textDocument.store);

  useEffect(() => {
    if (path) void textDocument.load(path);
  }, [textDocument, path]);

  useDroppedFiles(([first]) => {
    if (first) void textDocument.replace(first);
  });
  useWindowTitle(`${documentName(state)} - Notepad`);
  useCloseGuard(hasChanges(state), textDocument.confirmDiscard);
  useWindowMenus(
    useMemo(
      () => createNotepadMenus(windowId, textDocument, textAreaRef),
      [windowId, textDocument],
    ),
  );

  return (
    <Viewport>
      <textarea
        ref={textAreaRef}
        className={styles.textarea}
        aria-label="Text"
        value={state.text}
        readOnly={state.isLoading}
        onChange={(event) => textDocument.setText(event.target.value)}
        spellCheck={false}
        autoFocus
      />
    </Viewport>
  );
};

export default Notepad;
