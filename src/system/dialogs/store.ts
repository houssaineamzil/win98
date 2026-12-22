import { create } from "zustand";
import type { FilePath } from "@/system/files";
import { useWindows, type WindowId, windows } from "@/system/windows";

export type DialogButton =
  "ok" | "cancel" | "yes" | "no" | "connect" | "stay-offline";
export type MessageIcon = "error" | "information" | "question" | "warning";

export interface FileType {
  readonly label: string;
  /** Empty means every file. The first one is added to names without any. */
  readonly extensions: readonly string[];
}

interface DialogBase {
  readonly id: `dialog-${number}`;
  readonly ownerId: WindowId;
  readonly title: string;
  readonly dismiss: () => void;
}

export interface MessageDialogRequest extends DialogBase {
  readonly kind: "message";
  readonly icon: MessageIcon;
  readonly message: string;
  readonly choices: readonly {
    readonly button: DialogButton;
    readonly choose: () => void;
  }[];
}

export interface FileDialogRequest extends DialogBase {
  readonly kind: "open-file" | "save-file";
  readonly fileTypes: readonly FileType[];
  readonly folder: FilePath;
  readonly fileName: string;
  /** The file type that is chosen at first. */
  readonly typeIndex: number;
  readonly choose: (file: ChosenFile) => void;
}

export interface ChosenFile {
  readonly path: FilePath;
  /** Which of the file types was chosen. */
  readonly typeIndex: number;
}

export type DialogRequest = MessageDialogRequest | FileDialogRequest;

interface DialogsState {
  readonly dialogs: readonly DialogRequest[];
}

export const useDialogs = create<DialogsState>()(() => ({ dialogs: [] }));

let lastId = 0;

/** Shows a dialog on top of its window and waits for the answer. */
const ask = <Answer>(
  ownerId: WindowId,
  createRequest: (
    base: Pick<DialogBase, "id" | "ownerId">,
    answer: (value: Answer) => void,
  ) => DialogRequest,
): Promise<Answer> =>
  new Promise((resolve) => {
    lastId += 1;
    const id: DialogBase["id"] = `dialog-${lastId}`;
    const countDialogs = () => {
      const { dialogs } = useDialogs.getState();
      windows.update(ownerId, {
        dialogCount: dialogs.filter((dialog) => dialog.ownerId === ownerId)
          .length,
      });
    };
    const answer = (value: Answer) => {
      useDialogs.setState(({ dialogs }) => ({
        dialogs: dialogs.filter((dialog) => dialog.id !== id),
      }));
      countDialogs();
      resolve(value);
    };
    const request = createRequest({ id, ownerId }, answer);
    useDialogs.setState(({ dialogs }) => ({ dialogs: [...dialogs, request] }));
    countDialogs();
    if (useWindows.getState().windows[ownerId]) windows.focus(ownerId);
  });

interface MessageOptions<Button extends DialogButton> {
  readonly title: string;
  readonly message: string;
  readonly icon: MessageIcon;
  readonly buttons: readonly Button[];
  /** The answer when the dialog is closed or Escape is pressed. */
  readonly dismissButton: Button;
}

export const showMessage = <Button extends DialogButton>(
  ownerId: WindowId,
  { buttons, dismissButton, ...options }: MessageOptions<Button>,
): Promise<Button> =>
  ask<Button>(ownerId, (base, answer) => ({
    ...base,
    ...options,
    kind: "message",
    choices: buttons.map((button) => ({
      button,
      choose: () => answer(button),
    })),
    dismiss: () => answer(dismissButton),
  }));

export const showError = async (
  ownerId: WindowId,
  title: string,
  message: string,
): Promise<void> => {
  await showMessage(ownerId, {
    title,
    message,
    icon: "error",
    buttons: ["ok"],
    dismissButton: "ok",
  });
};

type FileOptions = Pick<
  FileDialogRequest,
  "fileTypes" | "folder" | "fileName"
> &
  Partial<Pick<FileDialogRequest, "typeIndex">>;

const askForFile =
  (kind: FileDialogRequest["kind"], title: string) =>
  (ownerId: WindowId, options: FileOptions): Promise<ChosenFile | null> =>
    ask<ChosenFile | null>(ownerId, (base, answer) => ({
      ...base,
      typeIndex: 0,
      ...options,
      kind,
      title,
      choose: answer,
      dismiss: () => answer(null),
    }));

const askForFileToOpen = askForFile("open-file", "Open");

/** Resolves to `null` when cancelled. */
export const chooseFileToOpen = async (
  ownerId: WindowId,
  options: FileOptions,
): Promise<FilePath | null> =>
  (await askForFileToOpen(ownerId, options))?.path ?? null;
/** Resolves to `null` when cancelled. Asks before replacing a file. */
export const chooseFileToSave = askForFile("save-file", "Save As");
