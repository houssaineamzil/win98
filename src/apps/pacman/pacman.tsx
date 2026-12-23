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
import { GameScreen, gameScreenSize, playNotes } from "@/ui";
import { createDrawing, HEIGHT, WIDTH } from "./drawing";
import { type Game, newGame, steer, step } from "./game";
import { createPacmanMenus } from "./menus";
import { optionsLoaded, saveOptions, saveScore, useOptions } from "./options";
import { tunes } from "./sounds";

const messageOf = ({ phase }: Game, isPaused: boolean): string | null => {
  if (phase === "ready") return "Press an arrow key to start";
  if (phase === "over") return "Game over. Press F2 to play again";
  if (isPaused) return "Paused. Press P to go on";
  return phase === "starting" ? "Ready!" : null;
};

const Pacman = () => {
  use(optionsLoaded);
  const windowId = useWindowId();
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawRef = useRef<((game: Game) => void) | null>(null);
  const { hasSound, best } = useOptions();
  const [game, setGame] = useState(newGame);
  const [isPaused, setIsPaused] = usePause();
  const isRunning = game.phase !== "ready" && game.phase !== "over";
  useContentSize(gameScreenSize({ width: WIDTH, height: HEIGHT }));

  const show = (next: Game) => {
    setGame(next);
    if (next.phase !== game.phase) saveScore(next.score);
    if (!hasSound) return;
    for (const sound of next.sounds) playNotes(tunes[sound]);
  };

  useFrames(rootRef, isRunning && !isPaused, (elapsed) =>
    show(step(game, elapsed, Math.random)),
  );

  useWindowKeys(rootRef, (event) => {
    const direction = directionOfKey(event);
    if (direction) {
      event.preventDefault();
      setIsPaused(false);
      const next = steer(game, direction);
      if (next.phase === game.phase) setGame(next);
      else show(next);
    } else if (event.key.toLowerCase() === "p" && isRunning) {
      setIsPaused(!isPaused);
    }
  });

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (!context) return;
    drawRef.current ??= createDrawing(context);
    drawRef.current(game);
  }, [game]);

  const start = useCallback(() => {
    setGame((last) => {
      saveScore(last.score);
      return newGame();
    });
    setIsPaused(false);
  }, [setIsPaused]);

  const menus = useMemo(
    () =>
      createPacmanMenus(
        windowId,
        { hasSound, isPaused: isRunning && isPaused },
        {
          startNew: start,
          togglePause: isRunning ? () => setIsPaused(!isPaused) : undefined,
          toggleSound: () => saveOptions({ hasSound: !hasSound }),
        },
      ),
    [windowId, hasSound, isRunning, isPaused, setIsPaused, start],
  );
  useWindowMenus(menus);

  return (
    <GameScreen
      label="Pac-Man"
      rootRef={rootRef}
      canvasRef={canvasRef}
      width={WIDTH}
      height={HEIGHT}
      message={messageOf(game, isPaused)}
      scores={[
        `Score: ${game.score}`,
        `Best: ${Math.max(best, game.score)}`,
        `Lives: ${game.lives}`,
        `Level: ${game.level}`,
      ]}
    />
  );
};

export default Pacman;
