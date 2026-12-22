import { createStore } from "zustand";
import {
  chooseFileToOpen,
  chooseFileToSave,
  type FileType,
  showError,
  showMessage,
} from "@/system/dialogs";
import {
  DOCUMENTS,
  FileError,
  type FilePath,
  files,
  nameOf,
  parentOf,
} from "@/system/files";
import type { WindowId } from "@/system/windows";

const APP_NAME = "Notepad";
const UNTITLED = "Untitled";

const fileTypes: readonly FileType[] = [
  { label: "Text Documents", extensions: ["txt"] },
  { label: "All Files (*.*)", extensions: [] },
];

interface DocumentState {
  readonly path: FilePath | null;
  readonly text: string;
  readonly savedText: string;
  readonly isLoading: boolean;
}

const emptyDocument: DocumentState = {
  path: null,
  text: "",
  savedText: "",
  isLoading: false,
};

export const hasChanges = ({ text, savedText }: DocumentState): boolean =>
  text !== savedText;

export const documentName = ({ path }: DocumentState): string =>
  path ? nameOf(path) : UNTITLED;

/** The text being edited in one window, and everything that can happen to it. */
export const createTextDocument = (ownerId: WindowId) => {
  const store = createStore<DocumentState>()(() => emptyDocument);

  /** Shows file problems to the person instead of losing them. */
  const reportingErrors = async (work: () => Promise<void>) => {
    try {
      await work();
      return true;
    } catch (error) {
      if (!(error instanceof FileError)) throw error;
      await showError(ownerId, APP_NAME, error.message);
      return false;
    }
  };

  const load = async (path: FilePath): Promise<void> => {
    store.setState({ isLoading: true });
    await reportingErrors(async () => {
      const content = await files.readText(path);
      // Text boxes only use \n, so anything else would look like a change.
      const text = content.replace(/\r\n?/g, "\n");
      store.setState({ path, text, savedText: text });
    });
    store.setState({ isLoading: false });
  };

  const saveTo = (path: FilePath): Promise<boolean> =>
    reportingErrors(async () => {
      const { text } = store.getState();
      const saved = await files.writeText(path, text);
      store.setState({ path: saved.path, savedText: text });
    });

  const currentFolder = () => {
    const { path } = store.getState();
    return (path && parentOf(path)) ?? DOCUMENTS;
  };

  const saveAs = async (): Promise<boolean> => {
    const chosen = await chooseFileToSave(ownerId, {
      fileTypes,
      folder: currentFolder(),
      fileName: documentName(store.getState()),
    });
    return chosen ? saveTo(chosen.path) : false;
  };

  const save = (): Promise<boolean> => {
    const { path } = store.getState();
    return path ? saveTo(path) : saveAs();
  };

  /** Resolves to `false` when the person wants to keep editing. */
  const confirmDiscard = async (): Promise<boolean> => {
    const state = store.getState();
    if (!hasChanges(state)) return true;
    const answer = await showMessage(ownerId, {
      title: APP_NAME,
      message: `The text in the ${documentName(state)} file has changed.\n\nDo you want to save the changes?`,
      icon: "warning",
      buttons: ["yes", "no", "cancel"],
      dismissButton: "cancel",
    });
    if (answer === "yes") return save();
    return answer === "no";
  };

  const startNew = async (): Promise<void> => {
    if (await confirmDiscard()) store.setState(emptyDocument);
  };

  const open = async (): Promise<void> => {
    if (!(await confirmDiscard())) return;
    const path = await chooseFileToOpen(ownerId, {
      fileTypes,
      folder: currentFolder(),
      fileName: "",
    });
    if (path) await load(path);
  };

  return {
    store,
    setText: (text: string): void => store.setState({ text }),
    load,
    save,
    saveAs,
    startNew,
    open,
    confirmDiscard,
  };
};

export type TextDocument = ReturnType<typeof createTextDocument>;
