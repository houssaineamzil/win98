import { createStore } from "zustand";
import {
  chooseFileToOpen,
  chooseFileToSave,
  type DialogButton,
  type FileType,
  type MessageIcon,
  showError,
  showMessage,
} from "@/system/dialogs";
import {
  extensionOf,
  FileError,
  type FilePath,
  files,
  nameOf,
  PICTURES,
  parentOf,
} from "@/system/files";
import { updateSettings } from "@/system/settings";
import type { WindowId } from "@/system/windows";
import type {
  PaintDocument,
  PaintFormat,
  PaintHost,
  PaintMessage,
  PaintPage,
} from "./jspaint";
import { pictureTypes } from "./picture-types";

const APP_NAME = "Paint";

/** In the order of Windows. Browsers can't write the other types. */
const writableFormats = [
  "image/x-bmp-1bpp",
  "image/x-bmp-4bpp",
  "image/x-bmp-8bpp",
  "image/bmp",
  "image/jpeg",
  "image/png",
  "image/tiff",
];
const DEFAULT_FORMAT = "image/bmp";

const buttons = new Map<string, DialogButton>([
  ["OK", "ok"],
  ["Yes", "yes"],
  ["No", "no"],
  ["Cancel", "cancel"],
]);

const icons = new Map<string, MessageIcon>([
  ["error", "error"],
  ["info", "information"],
]);

const toFileType = ({ name, extensions }: PaintFormat): FileType => ({
  label: `${name} (${extensions.map((extension) => `*.${extension}`).join(";")})`,
  extensions,
});

interface PaintState {
  readonly page: PaintPage | null;
  readonly document: PaintDocument;
}

/** Windows, as seen by the JS Paint page in one window. */
export const createPaintHost = (
  ownerId: WindowId,
  initialPath: FilePath | null,
  /** Called after a dialog, so the keyboard works in the page again. */
  focusPage: () => void,
) => {
  const store = createStore<PaintState>()(() => ({
    page: null,
    document: { name: "untitled", isEdited: false },
  }));
  let folder = (initialPath && parentOf(initialPath)) ?? PICTURES;

  const thenFocus = async <Result>(answer: Promise<Result>) => {
    const result = await answer;
    focusPage();
    return result;
  };

  /** Shows file problems to the person instead of losing them. */
  const orReport = async <Result>(
    work: () => Promise<Result>,
  ): Promise<Result | null> => {
    try {
      return await work();
    } catch (error) {
      if (!(error instanceof FileError)) throw error;
      await thenFocus(showError(ownerId, APP_NAME, error.message));
      return null;
    }
  };

  const readFile = (path: FilePath) =>
    orReport(async () => {
      const bytes = await files.readBytes(path);
      folder = parentOf(path) ?? folder;
      const type = pictureTypes.get(extensionOf(nameOf(path))) ?? "";
      return { path, name: nameOf(path), type, bytes };
    });

  const showPageMessage = ({
    message,
    icon = "warning",
    buttons: choices = [{ label: "OK", value: "ok" }],
  }: PaintMessage) => {
    const known = choices.flatMap(({ label, value }) => {
      const button = buttons.get(label);
      return button ? [{ button, value }] : [];
    });
    const last = known.at(-1);
    if (!last || known.length < choices.length) return null;
    const ask = async () => {
      const answer = await showMessage(ownerId, {
        title: APP_NAME,
        message,
        icon: icons.get(icon) ?? "warning",
        buttons: known.map(({ button }) => button),
        dismissButton: last.button,
      });
      return known.find(({ button }) => button === answer)?.value ?? "cancel";
    };
    return thenFocus(ask());
  };

  const host: PaintHost = {
    initialPath,
    onReady: (page) => store.setState({ page }),
    onDocumentChange: (document) => store.setState({ document }),
    showMessage: showPageMessage,

    chooseFileToOpen: async (formats) => {
      const path = await thenFocus(
        chooseFileToOpen(ownerId, {
          fileTypes: [
            {
              label: "All Picture Files",
              extensions: formats.flatMap(({ extensions }) => extensions),
            },
            { label: "All Files (*.*)", extensions: [] },
          ],
          folder,
          fileName: "",
        }),
      );
      return path && readFile(path);
    },

    chooseFileToSave: async ({ formats, name, path, formatId }) => {
      const writable = writableFormats.flatMap(
        (id) => formats.find(({ formatID }) => formatID === id) ?? [],
      );
      // Colors are saved through here too, in formats of their own.
      const offered = writable.length > 0 ? writable : formats;
      const wanted = path ? formatId : DEFAULT_FORMAT;
      const chosen = await thenFocus(
        chooseFileToSave(ownerId, {
          fileTypes: offered.map(toFileType),
          typeIndex: Math.max(
            0,
            offered.findIndex(({ formatID }) => formatID === wanted),
          ),
          folder: (path && parentOf(path)) ?? folder,
          fileName: name,
        }),
      );
      if (!chosen) return null;
      const picked = offered[chosen.typeIndex];
      const extension = extensionOf(nameOf(chosen.path));
      // A typed extension says more than the list below it.
      const format = picked?.extensions.includes(extension)
        ? picked
        : (offered.findLast(({ extensions }) =>
            extensions.includes(extension),
          ) ?? picked);
      return format ? { path: chosen.path, formatId: format.formatID } : null;
    },

    readFile,
    writeFile: (path, content) =>
      orReport(async () => {
        const saved = await files.writeBytes(path, new Uint8Array(content));
        folder = parentOf(saved.path) ?? folder;
        return { path: saved.path, name: saved.name };
      }),

    setWallpaper: (wallpaper, wallpaperStyle) =>
      void updateSettings({ wallpaper, wallpaperStyle }),
  };

  /** Resolves to `false` when the person wants to keep drawing. */
  const confirmDiscard = async (): Promise<boolean> => {
    const { page, document } = store.getState();
    if (!page || !document.isEdited) return true;
    const answer = await thenFocus(
      showMessage(ownerId, {
        title: APP_NAME,
        message: `Save changes to ${document.name}?`,
        icon: "warning",
        buttons: ["yes", "no", "cancel"],
        dismissButton: "cancel",
      }),
    );
    if (answer === "yes") return page.save();
    return answer === "no";
  };

  return { store, host, confirmDiscard };
};
