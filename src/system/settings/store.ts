import { create } from "zustand";
import { withFileErrors } from "@/system/files";
import { openDatabase, type Settings } from "@/system/storage";

const defaults: Settings = {
  wallpaper: "/wallpapers/official.webp",
  wallpaperFile: null,
  wallpaperStyle: "stretch",
  hour12: true,
  locale: "en-US",
  timeZone: "Africa/Casablanca",
};

export const useSettings = create<Settings>()(() => defaults);

/** Reads saved settings at startup. Without storage the defaults stay. */
export const loadSettings = async (): Promise<void> => {
  try {
    const saved = await (await openDatabase()).get("settings", "current");
    if (saved) useSettings.setState(saved);
  } catch {
    // The desktop must start even when the browser blocks storage.
  }
};

/** Rejects with a `FileError` when they can't be saved. They work until then. */
export const updateSettings = async (
  changes: Partial<Settings>,
): Promise<void> => {
  useSettings.setState(changes);
  await withFileErrors(async () => {
    const database = await openDatabase();
    await database.put("settings", useSettings.getState(), "current");
  });
};
