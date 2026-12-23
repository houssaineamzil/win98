import { create } from "zustand";
import {
  type RegistryValues,
  registry,
  registryReader,
} from "@/system/registry";
import type { Rules } from "./game";

const KEY = "solitaire";
export const BACKS = 12;
const BEACH = 10;

export interface Options extends Rules {
  readonly hasStatusBar: boolean;
  /** Drags an outline instead of the cards themselves. */
  readonly hasOutlineDragging: boolean;
  /** Vegas games go on with the money of the last one. */
  readonly keepsScore: boolean;
  /** Which picture is on the back of the cards. */
  readonly back: number;
}

/** Shared by every Solitaire window. */
export const useOptions = create<Options>()(() => ({
  draw: 3,
  scoring: "standard",
  isTimed: true,
  hasStatusBar: true,
  hasOutlineDragging: false,
  keepsScore: false,
  back: BEACH,
}));

const toRegistry = (options: Options): RegistryValues => ({
  Draw: options.draw,
  Scoring: options.scoring,
  Timed: options.isTimed,
  StatusBar: options.hasStatusBar,
  OutlineDragging: options.hasOutlineDragging,
  KeepScore: options.keepsScore,
  Back: options.back,
});

const backs = Array.from({ length: BACKS }, (_, back) => back);

const fromRegistry = (values: RegistryValues, defaults: Options): Options => {
  const saved = registryReader(values);
  return {
    draw: saved.choice("Draw", [1, 3], defaults.draw),
    scoring: saved.choice(
      "Scoring",
      ["standard", "vegas", "none"],
      defaults.scoring,
    ),
    isTimed: saved.isOn("Timed", defaults.isTimed),
    hasStatusBar: saved.isOn("StatusBar", defaults.hasStatusBar),
    hasOutlineDragging: saved.isOn(
      "OutlineDragging",
      defaults.hasOutlineDragging,
    ),
    keepsScore: saved.isOn("KeepScore", defaults.keepsScore),
    back: saved.choice("Back", backs, defaults.back),
  };
};

/** Read once, when the program is first used. */
export const optionsLoaded: Promise<void> = registry
  .read(KEY)
  .then((values) =>
    useOptions.setState(fromRegistry(values, useOptions.getState())),
  );

export const saveOptions = (changes: Partial<Options>): void => {
  useOptions.setState(changes);
  void registry.write(KEY, toRegistry(useOptions.getState()));
};
