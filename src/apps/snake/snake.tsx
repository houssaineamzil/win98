import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { directionOfKey } from "@/shared/direction";
import {
  useContentSize,
  useFrames,
  usePause,
  useWindowId,
  useWindowKeys,
  useWindowMenus,
} from "@/system/windows";
import { GameScreen, gameScreenSize, type Note, playNotes } from "@/ui";
import { draw, HEIGHT, WIDTH } from "./drawing";
import {
  type Game,
  isOver,
  newGame,
  type Rules,
  step,
  stepTime,
  turn,
} from "./game";
import { createSnakeMenus } from "./menus";
import { optionsLoaded, saveOptions, saveScore, useOptions } from "./options";

const eating: readonly Note[] = [
  [520, 40],
  [780, 60],
];
const losing: readonly Note[] = [
  [300, 90],
  [220, 90],
  [140, 220],
];
const winning: readonly Note[] = [
  [520, 90],
  [660, 90],
  [780, 90],
  [1040, 260],
];

const messageOf = ({ phase }: Game, isPaused: boolean): string | null => {
  if (phase === "ready") return "Press an arrow key to start";
  if (phase === "won") return "You win! Press F2 to play again";
  if (phase === "lost") return "Game over. Press F2 to play again";
  return isPaused ? "Paused. Press P to go on" : null;
};

const speedNames = { slow: "Slow", normal: "Normal", fast: "Fast" } as const;

const Snake = () => {
  use(optionsLoaded);
  const windowId = useWindowId();
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { speed, hasWalls, hasSound, best } = useOptions();
  const [game, setGame] = useState(() =>
    newGame(useOptions.getState(), Math.random),
  );
  const [isPaused, setIsPaused] = usePause();
  const waited = useRef(0);
  const isPlaying = game.phase === "playing";
  useContentSize(gameScreenSize({ width: WIDTH, height: HEIGHT }));

  const start = useCallback(() => {
    waited.current = 0;
    setGame(newGame(useOptions.getState(), Math.random));
    setIsPaused(false);
  }, [setIsPaused]);

  useFrames(rootRef, isPlaying && !isPaused, (elapsed) => {
    waited.current += elapsed;
    if (waited.current < stepTime(game)) return;
    waited.current = 0;
    const next = step(game, Math.random);
    setGame(next);
    if (isOver(next)) saveScore(next.speed, next.score);
    if (!hasSound) return;
    if (next.phase === "lost") playNotes(losing);
    else if (next.phase === "won") playNotes(winning);
    else if (next.eaten > game.eaten) playNotes(eating);
  });

  useWindowKeys(rootRef, (event) => {
    const direction = directionOfKey(event);
    if (direction) {
      event.preventDefault();
      setIsPaused(false);
      setGame(turn(game, direction));
    } else if (event.key.toLowerCase() === "p" && isPlaying) {
      setIsPaused(!isPaused);
    }
  });

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (context) draw(context, game);
  }, [game]);

  const menus = useMemo(
    () =>
      createSnakeMenus(
        windowId,
        { speed, hasWalls, hasSound, isPaused: isPlaying && isPaused },
        {
          startNew: start,
          togglePause: isPlaying ? () => setIsPaused(!isPaused) : undefined,
          chooseRules: (rules: Partial<Rules>) => {
            saveOptions(rules);
            start();
          },
          toggleSound: () => saveOptions({ hasSound: !hasSound }),
        },
      ),
    [
      windowId,
      speed,
      hasWalls,
      hasSound,
      isPlaying,
      isPaused,
      setIsPaused,
      start,
    ],
  );
  useWindowMenus(menus);

  return (
    <GameScreen
      label="Snake"
      rootRef={rootRef}
      canvasRef={canvasRef}
      width={WIDTH}
      height={HEIGHT}
      message={messageOf(game, isPaused)}
      scores={[
        `Score: ${game.score}`,
        `Best: ${Math.max(best[game.speed], game.score)}`,
        `Speed: ${speedNames[game.speed]}`,
      ]}
    />
  );
};

export default Snake;
