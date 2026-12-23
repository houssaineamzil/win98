import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useStore } from "zustand";
import { openPath, runCommand } from "@/system/apps";
import { openFile } from "@/system/dialogs";
import { files, isShortcutName, nameOf } from "@/system/files";
import { useContentSize, useWindowId, windows } from "@/system/windows";
import styles from "./ms-dos-prompt.module.scss";
import { COLUMNS, ROWS, writeTo } from "./screen";
import { createShell, GREETING, Interrupted } from "./shell";
import { createTerminal, isLineKey, LONGEST_LINE } from "./terminal";

const size = { width: COLUMNS * 8, height: ROWS * 16 };

const MsDosPrompt = () => {
  const windowId = useWindowId();
  const [{ store, terminal, type, press, interrupt }] =
    useState(createTerminal);
  const { screen, waiting, typed, cursor } = useStore(store);
  const inputRef = useRef<HTMLInputElement>(null);

  useContentSize(size);

  useEffect(() => {
    let isOpen = true;
    const shell = createShell(files, terminal, {
      start: runCommand,
      openFile: (path) => {
        if (!isShortcutName(nameOf(path))) return openPath(path) !== null;
        openFile(windowId, path);
        return true;
      },
      exit: () => void windows.requestClose(windowId),
    });
    const work = async () => {
      terminal.clear();
      terminal.write(GREETING);
      while (isOpen) {
        terminal.write(`\n${shell.prompt()}`);
        try {
          await shell.run(await terminal.readLine());
        } catch (error) {
          if (!(error instanceof Interrupted)) throw error;
          if (isOpen) terminal.write("^C\n");
        }
      }
    };
    void work();
    return () => {
      isOpen = false;
      interrupt();
    };
  }, [terminal, interrupt, windowId]);

  const handleKey = (event: KeyboardEvent<HTMLInputElement>) => {
    const { key, ctrlKey, metaKey } = event;
    const isCopying = window.getSelection()?.isCollapsed === false;
    if (ctrlKey && key.toLowerCase() === "c" && !isCopying) {
      event.preventDefault();
      interrupt();
      return;
    }
    if (ctrlKey || metaKey || !isLineKey(key)) return;
    // The browser edits the text itself, wherever the cursor is.
    const isEditing = key.length === 1 || key === "Backspace";
    if (store.getState().waiting === "line" && isEditing) return;
    event.preventDefault();
    press(key);
  };

  const focus = () => {
    // Selecting text to copy must not be undone.
    if (window.getSelection()?.isCollapsed !== false) {
      inputRef.current?.focus({ preventScroll: true });
    }
  };

  const isTyping = waiting === "line";
  const rows = isTyping ? writeTo(screen, typed) : screen;
  // Counted from the end, because long lines move up while typing.
  const letters = typed.length - cursor;
  const last = rows.at(-1) ?? "";
  const isOnLastRow = letters <= last.length;

  return (
    <div className={styles.root} onMouseUp={focus}>
      <input
        ref={inputRef}
        className={styles.input}
        aria-label="Command"
        value={typed}
        maxLength={LONGEST_LINE}
        spellCheck={false}
        autoComplete="off"
        autoCapitalize="off"
        autoFocus
        onKeyDown={handleKey}
        onChange={({ target: { value, selectionStart } }) =>
          type(value, selectionStart ?? value.length)
        }
        onSelect={({ currentTarget: { value, selectionStart } }) => {
          // It can come late, after Enter already took the text.
          if (value === store.getState().typed) {
            type(value, selectionStart ?? value.length);
          }
        }}
      />
      <pre className={styles.screen} role="log">
        {rows.slice(0, -1).map((row) => `${row}\n`)}
        {isOnLastRow ? last.slice(0, last.length - letters) : last}
        {waiting && <span className={styles.cursor} />}
        {isOnLastRow && last.slice(last.length - letters)}
      </pre>
    </div>
  );
};

export default MsDosPrompt;
