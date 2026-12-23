import { clsx } from "clsx";
import { use, useCallback, useEffect, useMemo, useState } from "react";
import {
  useContentSize,
  useIsMinimized,
  useWindowId,
  useWindowMenus,
} from "@/system/windows";
import { Board } from "./board";
import { askForCustomLevel, askForName, showBestTimes } from "./dialogs";
import {
  changeMark,
  type Game,
  isOver,
  type Level,
  minesLeft,
  newGame,
  openAround,
  openCell,
} from "./game";
import type { LevelName } from "./levels";
import { createMinesweeperMenus } from "./menus";
import styles from "./minesweeper.module.scss";
import {
  isBestTime,
  LONGEST_TIME,
  levelOf,
  optionsLoaded,
  saveOptions,
  useOptions,
} from "./options";
import { ScorePanel } from "./score-panel";
import { CELL, type Face } from "./sprite";

/** Everything around the cells: borders, spacing and the score. */
const FRAME = { width: 24, height: 66 };

const useSeconds = (isRunning: boolean) => {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(
      () => setSeconds((now) => Math.min(now + 1, LONGEST_TIME)),
      1000,
    );
    return () => clearInterval(timer);
  }, [isRunning]);
  return [seconds, setSeconds] as const;
};

const faceOf = ({ phase }: Game, isPressing: boolean): Face => {
  if (phase === "won") return "cool";
  if (phase === "lost") return "dead";
  return isPressing ? "surprised" : "smile";
};

const Minesweeper = () => {
  use(optionsLoaded);
  const windowId = useWindowId();
  const isMinimized = useIsMinimized();
  const { levelName, hasQuestionMarks, hasColor } = useOptions();
  // Each window keeps its own level: another one may choose a different one.
  const [playedLevel, setPlayedLevel] = useState<LevelName>(levelName);
  const [game, setGame] = useState(() =>
    newGame(levelOf(useOptions.getState())),
  );
  const [isPressing, setIsPressing] = useState(false);
  const [seconds, setSeconds] = useSeconds(
    game.phase === "playing" && !isMinimized,
  );

  const { level } = game;
  useContentSize({
    width: FRAME.width + level.columns * CELL,
    height: FRAME.height + level.rows * CELL,
  });

  const start = useCallback(
    (next: Level) => {
      setGame(newGame(next));
      setSeconds(0);
    },
    [setSeconds],
  );

  const celebrate = async (time: number) => {
    if (playedLevel === "custom" || !isBestTime(playedLevel, time)) return;
    const name = await askForName(windowId, playedLevel);
    const { bestTimes } = useOptions.getState();
    saveOptions({
      bestTimes: {
        ...bestTimes,
        [playedLevel]: { seconds: time, name: name?.trim() || "Anonymous" },
      },
    });
    await showBestTimes(windowId);
  };

  const play = (next: Game) => {
    setGame(next);
    // The clock starts at one, so nobody finishes in no time.
    const time = game.phase === "ready" && next.phase !== "ready" ? 1 : seconds;
    setSeconds(time);
    if (next.phase === "won" && !isOver(game)) void celebrate(time);
  };

  const menus = useMemo(() => {
    const chooseLevel = async (name: LevelName) => {
      const customLevel =
        name === "custom" ? await askForCustomLevel(windowId, level) : null;
      if (name === "custom" && !customLevel) return;
      const chosen = {
        levelName: name,
        customLevel: customLevel ?? useOptions.getState().customLevel,
      };
      saveOptions(chosen);
      setPlayedLevel(name);
      start(levelOf(chosen));
    };
    return createMinesweeperMenus(
      windowId,
      { levelName: playedLevel, hasQuestionMarks, hasColor },
      {
        startNew: () => start(level),
        chooseLevel: (name) => void chooseLevel(name),
        toggleQuestionMarks: () =>
          saveOptions({ hasQuestionMarks: !hasQuestionMarks }),
        toggleColor: () => saveOptions({ hasColor: !hasColor }),
        showBestTimes: () => void showBestTimes(windowId),
      },
    );
  }, [windowId, level, playedLevel, hasQuestionMarks, hasColor, start]);
  useWindowMenus(menus);

  return (
    <div className={clsx(styles.root, !hasColor && styles.withoutColor)}>
      <ScorePanel
        minesLeft={minesLeft(game)}
        seconds={seconds}
        face={faceOf(game, isPressing)}
        onNewGame={() => start(level)}
      />
      <Board
        game={game}
        onOpen={(index) => play(openCell(game, index, Math.random))}
        onOpenAround={(index) => play(openAround(game, index))}
        onMark={(index) => setGame(changeMark(game, index, hasQuestionMarks))}
        onPressChange={setIsPressing}
      />
    </div>
  );
};

export default Minesweeper;
