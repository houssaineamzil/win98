// Connects JS Paint to Windows. The other side is src/apps/paint/host.ts.
/* global file_name */

const host = frameElement.paintHost;

const toFile = ({ bytes, name, type }) => new File([bytes], name, { type });

/** Settles the save in progress, for saves that end without a file. */
let endSave = () => {};

window.initial_system_file_handle = host.initialPath;
window.new_local_session = () => {};
window.setDocumentEdited = (isEdited) =>
  host.onDocumentChange({ name: file_name, isEdited });

window.systemHooks = {
  async showOpenFileDialog({ formats }) {
    const chosen = await host.chooseFileToOpen(formats);
    // Whoever asked has nothing to do when the person cancels.
    if (!chosen) return new Promise(() => {});
    return {
      file: toFile(chosen),
      fileHandle: chosen.path,
    };
  },

  async showSaveFileDialog({
    formats,
    defaultFileName,
    defaultPath,
    defaultFileFormatID,
    getBlob,
    savedCallbackUnreliable,
  }) {
    const chosen = await host.chooseFileToSave({
      formats,
      name: defaultFileName,
      path: defaultPath ?? null,
      formatId: defaultFileFormatID,
    });
    if (!chosen) return endSave();
    const blob = await getBlob(chosen.formatId);
    const saved = await host.writeFile(chosen.path, await blob.arrayBuffer());
    if (!saved) return endSave();
    savedCallbackUnreliable?.({
      newFileName: saved.name,
      newFileFormatID: chosen.formatId,
      newFileHandle: saved.path,
      newBlob: blob,
    });
  },

  async writeBlobToHandle(path, blob) {
    const saved = await host.writeFile(path, await blob.arrayBuffer());
    if (!saved) endSave();
    return saved !== null;
  },

  async readBlobFromHandle(path) {
    const file = await host.readFile(path);
    return file && toFile(file);
  },

  setWallpaperTiled: (canvas) => host.setWallpaper(canvas.toDataURL(), "tile"),
  setWallpaperCentered: (canvas) =>
    host.setWallpaper(canvas.toDataURL(), "center"),
};

/** Returns nothing for messages that need more than text and buttons. */
window.showWindowsMessage = ({ message, messageHTML, iconID, buttons }) => {
  if (!message || messageHTML) return undefined;
  const answer = host.showMessage({ message, icon: iconID, buttons });
  return answer && Object.assign(answer, { promise: answer, $message: $() });
};

// Keys pressed in here also work for Windows, unless Paint used them.
for (const type of ["keydown", "keyup"]) {
  addEventListener(type, (event) => {
    const copy = new parent.KeyboardEvent(type, event);
    if (!frameElement.dispatchEvent(copy)) event.preventDefault();
  });
}
addEventListener("contextmenu", (event) => event.preventDefault());

window.connectToWindows = ({ menus, file_save }) =>
  host.onReady({
    menus,
    describe: (text) =>
      text === null ? $status_text.default() : $status_text.text(text),
    save: () =>
      new Promise((resolve) => {
        endSave = () => resolve(false);
        file_save(() => resolve(true));
      }),
  });
