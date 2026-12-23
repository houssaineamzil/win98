import { create } from "zustand";
import { registry, registryReader } from "@/system/registry";

const KEY = "skifree";

interface Options {
  readonly hasSound: boolean;
  /** The longest way down, in meters. */
  readonly best: number;
}

/** Shared by every SkiFree window. */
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

export const saveDistance = (distance: number): void => {
  if (distance > useOptions.getState().best) saveOptions({ best: distance });
};
