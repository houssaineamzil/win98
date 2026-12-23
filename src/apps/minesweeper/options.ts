import { create } from "zustand";
import {
  type RegistryValues,
  registry,
  registryReader,
} from "@/system/registry";
import type { Level } from "./game";
import {
  allowedLevel,
  type LevelName,
  type RankedLevel,
  rankedLevels,
} from "./levels";

const KEY = "minesweeper";
export const LONGEST_TIME = 999;
export const LONGEST_NAME = 32;

export interface BestTime {
  readonly seconds: number;
  readonly name: string;
}

interface Options {
  readonly levelName: LevelName;
  readonly customLevel: Level;
  readonly hasQuestionMarks: boolean;
  readonly hasColor: boolean;
  readonly bestTimes: Readonly<Record<RankedLevel, BestTime>>;
}

const noTime: BestTime = { seconds: LONGEST_TIME, name: "Anonymous" };

export const noBestTimes: Options["bestTimes"] = {
  beginner: noTime,
  intermediate: noTime,
  expert: noTime,
};

/** Shared by every Minesweeper window. */
export const useOptions = create<Options>()(() => ({
  levelName: "intermediate",
  customLevel: rankedLevels.intermediate,
  hasQuestionMarks: true,
  hasColor: true,
  bestTimes: noBestTimes,
}));

export const levelOf = ({
  levelName,
  customLevel,
}: Pick<Options, "levelName" | "customLevel">): Level =>
  levelName === "custom" ? customLevel : rankedLevels[levelName];

const toRegistry = (options: Options): RegistryValues => ({
  Difficulty: options.levelName,
  Width: options.customLevel.columns,
  Height: options.customLevel.rows,
  Mines: options.customLevel.mines,
  Mark: options.hasQuestionMarks,
  Color: options.hasColor,
  Time1: options.bestTimes.beginner.seconds,
  Name1: options.bestTimes.beginner.name,
  Time2: options.bestTimes.intermediate.seconds,
  Name2: options.bestTimes.intermediate.name,
  Time3: options.bestTimes.expert.seconds,
  Name3: options.bestTimes.expert.name,
});

const levelNames: readonly LevelName[] = [
  "beginner",
  "intermediate",
  "expert",
  "custom",
];

const fromRegistry = (values: RegistryValues, defaults: Options): Options => {
  const saved = registryReader(values);
  const bestTime = (place: 1 | 2 | 3): BestTime => ({
    seconds: saved.number(`Time${place}`, noTime.seconds),
    name: saved.text(`Name${place}`, noTime.name),
  });
  const { columns, rows, mines } = defaults.customLevel;
  return {
    levelName: saved.choice("Difficulty", levelNames, defaults.levelName),
    customLevel: allowedLevel({
      columns: saved.number("Width", columns),
      rows: saved.number("Height", rows),
      mines: saved.number("Mines", mines),
    }),
    hasQuestionMarks: saved.isOn("Mark", defaults.hasQuestionMarks),
    hasColor: saved.isOn("Color", defaults.hasColor),
    bestTimes: {
      beginner: bestTime(1),
      intermediate: bestTime(2),
      expert: bestTime(3),
    },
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

export const isBestTime = (level: RankedLevel, seconds: number): boolean =>
  seconds < useOptions.getState().bestTimes[level].seconds;
