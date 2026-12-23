import { create } from "zustand";
import { registry, registryReader } from "@/system/registry";
import type { Rules, Speed } from "./game";

const KEY = "snake";

interface Options extends Rules {
  readonly hasSound: boolean;
  readonly best: Readonly<Record<Speed, number>>;
}

const speeds: readonly Speed[] = ["slow", "normal", "fast"];

/** Shared by every Snake window. */
export const useOptions = create<Options>()(() => ({
  speed: "normal",
  hasWalls: true,
  hasSound: true,
  best: { slow: 0, normal: 0, fast: 0 },
}));

/** Read once, when the program is first used. */
export const optionsLoaded: Promise<void> = registry
  .read(KEY)
  .then((values) => {
    const { choice, isOn, number } = registryReader(values);
    useOptions.setState({
      speed: choice("speed", speeds, "normal"),
      hasWalls: isOn("hasWalls", true),
      hasSound: isOn("hasSound", true),
      best: {
        slow: number("bestSlow", 0),
        normal: number("bestNormal", 0),
        fast: number("bestFast", 0),
      },
    });
  });

export const saveOptions = (changes: Partial<Options>): void => {
  useOptions.setState(changes);
  const { best, ...options } = useOptions.getState();
  void registry.write(KEY, {
    ...options,
    bestSlow: best.slow,
    bestNormal: best.normal,
    bestFast: best.fast,
  });
};

export const saveScore = (speed: Speed, score: number): void => {
  const { best } = useOptions.getState();
  if (score > best[speed]) saveOptions({ best: { ...best, [speed]: score } });
};
