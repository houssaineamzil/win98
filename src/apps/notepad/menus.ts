import type { RefObject } from "react";
import { command, type Menu, separator } from "@/shared/menu";
import { createTextEditor } from "@/shared/text-editor";
import { type WindowId, windows } from "@/system/windows";
import type { TextDocument } from "./document";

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
  const editor = createTextEditor(() => textAreaRef.current);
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
        command("Time/&Date", () => editor.insert(formatDate(new Date())), {
          shortcut: "F5",
        }),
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
