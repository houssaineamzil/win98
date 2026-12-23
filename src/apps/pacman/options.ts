import { create } from "zustand";
import { registry, registryReader } from "@/system/registry";

const KEY = "pacman";

interface Options {
  readonly hasSound: boolean;
  readonly best: number;
}

/** Shared by every Pac-Man window. */
export const useOptions = create<Options>()(() => ({
  hasSound: true,
  best: 0,
}));

/** Read once, when the program is first used. */
export const optionsLoaded: Promise<void> = registry
  .read(KEY)
  .then((values) => {
    const { isOn, number } = registryReader(values);
    useOptions.setState({
      hasSound: isOn("hasSound", true),
      best: number("best", 0),
    });
  });

export const saveOptions = (changes: Partial<Options>): void => {
  useOptions.setState(changes);
  void registry.write(KEY, { ...useOptions.getState() });
};

export const saveScore = (score: number): void => {
  if (score > useOptions.getState().best) saveOptions({ best: score });
};
