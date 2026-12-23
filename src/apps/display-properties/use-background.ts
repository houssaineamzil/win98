import { useRef, useState } from "react";
import {
  chooseFileToOpen,
  reportFileErrors,
  showError,
} from "@/system/dialogs";
import { PICTURES, pictureTypes, useListing } from "@/system/files";
import { updateSettings, useSettings } from "@/system/settings";
import type { Settings } from "@/system/storage";
import type { WindowId } from "@/system/windows";
import { addPicture, PictureError, readPicture } from "./picture";
import {
  currentItem,
  fromFile,
  listItems,
  type WallpaperItem,
} from "./wallpapers";

const TITLE = "Display Properties";
export const pictureExtensions = [...pictureTypes.keys()];

/** The wallpaper that is being chosen. */
export const useBackground = (windowId: WindowId, onChange: () => void) => {
  const [chosen, setChosen] = useState(() =>
    currentItem(useSettings.getState()),
  );
  const [others, setOthers] = useState<readonly WallpaperItem[]>([chosen]);
  const [style, setStyle] = useState(
    () => useSettings.getState().wallpaperStyle,
  );
  const [isReading, setIsReading] = useState(false);
  const latest = useRef(0);
  const listing = useListing(PICTURES);
  const items = listItems(
    listing.status === "ready" ? listing.entries : [],
    others,
  );

  /** Shows a picture once it is read. The last one that was asked for wins. */
  const show = async (read: () => Promise<WallpaperItem>) => {
    latest.current += 1;
    const request = latest.current;
    setIsReading(true);
    const item = await reportFileErrors(windowId, TITLE, async () => {
      try {
        return await read();
      } catch (error) {
        if (!(error instanceof PictureError)) throw error;
        await showError(windowId, TITLE, error.message);
        return null;
      }
    });
    if (request !== latest.current) return;
    setIsReading(false);
    if (!item) return;
    setChosen(item);
    onChange();
  };

  const choose = (item: WallpaperItem) =>
    show(async () => {
      const { file, image } = item;
      if (image !== undefined || !file) return item;
      return { ...item, image: await readPicture(file) };
    });

  const browse = async () => {
    const path = await chooseFileToOpen(windowId, {
      fileTypes: [{ label: "Pictures", extensions: pictureExtensions }],
      folder: PICTURES,
      fileName: "",
    });
    if (!path) return;
    const item = fromFile(path);
    await show(async () => {
      const read = { ...item, image: await readPicture(path) };
      setOthers((known) => [...known, item]);
      return read;
    });
  };

  const upload = (file: File) =>
    show(async () => {
      const { path, image } = await addPicture(file);
      return { ...fromFile(path), image };
    });

  const chooseStyle = (next: Settings["wallpaperStyle"]) => {
    setStyle(next);
    onChange();
  };

  /** Resolves to `false` when it only lasts until the refresh. */
  const save = async (): Promise<boolean> => {
    const isSaved = await reportFileErrors(windowId, TITLE, async () => {
      await updateSettings({
        wallpaper: chosen.image ?? null,
        wallpaperFile: chosen.file,
        wallpaperStyle: style,
      });
      return true;
    });
    return isSaved ?? false;
  };

  return {
    chosen,
    items,
    style,
    isReading,
    choose,
    browse,
    upload,
    chooseStyle,
    save,
  };
};

export type Background = ReturnType<typeof useBackground>;
