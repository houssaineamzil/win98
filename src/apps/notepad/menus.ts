import type { RefObject } from "react";
import { command, type Menu, separator } from "@/shared/menu";
import { type WindowId, windows } from "@/system/windows";
import type { TextDocument } from "./document";

/**
 * Runs a browser editing command on the text box. `execCommand` is old, but
 * nothing else keeps the undo history intact.
 */
const createEditor = (textAreaRef: RefObject<HTMLTextAreaElement | null>) => {
  const run = (name: string, value?: string) => () => {
    textAreaRef.current?.focus();
    document.execCommand(name, false, value);
  };
  return {
    undo: run("undo"),
    cut: run("cut"),
    copy: run("copy"),
    remove: run("delete"),
    selectAll: run("selectAll"),
    insertDate: () => run("insertText", formatDate(new Date()))(),
    paste: async () => {
      // Rejected when the person doesn't allow reading the clipboard.
      const text = await navigator.clipboard.readText().catch(() => "");
      if (text) run("insertText", text)();
    },
  };
};

const formatDate = (date: Date): string => {
  const time = date.toLocaleTimeString("en-US", { timeStyle: "short" });
  return `${time} ${date.toLocaleDateString("en-US")}`;
};

const native = { isNativeShortcut: true } as const;

export const createNotepadMenus = (
  windowId: WindowId,
  textDocument: TextDocument,
  textAreaRef: RefObject<HTMLTextAreaElement | null>,
): readonly Menu[] => {
  const editor = createEditor(textAreaRef);
  return [
    {
      label: "&File",
      entries: [
        command("&New", () => void textDocument.startNew()),
        command("&Open...", () => void textDocument.open(), {
          shortcut: "Ctrl+O",
        }),
        command("&Save", () => void textDocument.save(), {
          shortcut: "Ctrl+S",
        }),
        command("Save &As...", () => void textDocument.saveAs()),
        separator,
        command("Page Se&tup..."),
        command("&Print..."),
        separator,
        command("E&xit", () => void windows.requestClose(windowId)),
      ],
    },
    {
      label: "&Edit",
      entries: [
        command("&Undo", editor.undo, { shortcut: "Ctrl+Z", ...native }),
        separator,
        command("Cu&t", editor.cut, { shortcut: "Ctrl+X", ...native }),
        command("&Copy", editor.copy, { shortcut: "Ctrl+C", ...native }),
        command("&Paste", () => void editor.paste(), {
          shortcut: "Ctrl+V",
          ...native,
        }),
        command("De&lete", editor.remove, { shortcut: "Del", ...native }),
        separator,
        command("Select &All", editor.selectAll, {
          shortcut: "Ctrl+A",
          ...native,
        }),
        command("Time/&Date", editor.insertDate, { shortcut: "F5" }),
      ],
    },
    {
      label: "&Search",
      entries: [command("&Find..."), command("Find &Next")],
    },
    {
      label: "&Help",
      entries: [command("&Help Topics"), separator, command("&About Notepad")],
    },
  ];
};
