import { create } from "zustand";
import { openDatabase, type Settings } from "@/system/storage";

const defaults: Settings = {
  wallpaper: "/wallpapers/official.webp",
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

export const updateSettings = async (
  changes: Partial<Settings>,
): Promise<void> => {
  useSettings.setState(changes);
  const database = await openDatabase();
  await database.put("settings", useSettings.getState(), "current");
};
