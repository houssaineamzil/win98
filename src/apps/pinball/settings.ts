import { registry, registryReader } from "@/system/registry";

const KEY = "pinball";
/** The game's file has a few hundred letters. */
const LONGEST = 10_000;

/** Kept between games, so opening it again doesn't need the disk. */
let current = "";

export const settingsLoaded: Promise<void> = registry
  .read(KEY)
  .then((values) => {
    const saved = registryReader(values).text("Settings", "");
    current = saved.length <= LONGEST ? saved : "";
  });

export const readSettings = (): string => current;

export const saveSettings = (settings: string): void => {
  if (settings.length > LONGEST) return;
  current = settings;
  void registry.write(KEY, { Settings: settings });
};

export interface PinballOptions {
  readonly hasSounds: boolean;
  readonly hasMusic: boolean;
  readonly players: number;
}

/** Reads the lines we show in the menus, such as `Sounds=1`. */
export const optionsIn = (settings: string): PinballOptions => {
  const read = (name: string, fallback: number): number => {
    const line = new RegExp(`^${name}=(\\d+)$`, "m").exec(settings);
    return line?.[1] ? Number(line[1]) : fallback;
  };
  return {
    hasSounds: read("Sounds", 1) !== 0,
    hasMusic: read("Music", 1) !== 0,
    players: read("Players", 1),
  };
};
