import {
  use,
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { type Direction, directionOfKey } from "@/shared/direction";
import {
  useContentSize,
  useFrames,
  usePause,
  useWindowId,
  useWindowKeys,
  useWindowMenus,
} from "@/system/windows";
import { GameScreen, gameScreenSize, type Note, playNotes } from "@/ui";
import { CENTER, draw, HEIGHT, WIDTH } from "./drawing";
import {
  distanceOf,
  flip,
  type Game,
  headingTo,
  jump,
  newGame,
  pass,
  speedOf,
  steerTo,
  toggleFast,
  turn,
} from "./game";
import { createSkiFreeMenus } from "./menus";
import {
  optionsLoaded,
  saveDistance,
  saveOptions,
  useOptions,
} from "./options";

const crashing: readonly Note[] = [
  [180, 60],
  [110, 120],
];
const jumping: readonly Note[] = [
  [330, 40],
  [520, 70],
];
const beingEaten: readonly Note[] = [
  [200, 120],
  [150, 120],
  [90, 300],
];

const start = () => newGame(Math.floor(Math.random() * 2 ** 31));

const steer = (game: Game, direction: Direction): Game => {
  switch (direction) {
    case "left":
      return turn(game, -1);
    case "right":
      return turn(game, 1);
    case "down":
      return steerTo(game, 0);
    case "up":
      return steerTo(game, game.skier.heading < 0 ? -3 : 3);
  }
};

/** Jumps, or turns over when already in the air. */
const leap = (game: Game): Game =>
  game.skier.height > 0 ? flip(game) : jump(game);

const soundOf = (before: Game, after: Game): readonly Note[] | null => {
  if (after.phase !== before.phase) return beingEaten;
  if (after.skier.lying > before.skier.lying) return crashing;
  const isLeaving = before.skier.height === 0 && after.skier.height > 0;
  return isLeaving ? jumping : null;
};

const messageOf = ({ phase }: Game, isPaused: boolean): string | null => {
  if (phase === "ready") return "Press an arrow key or click to start";
  if (phase === "eaten") return "You were eaten! Press F2 to play again";
  return isPaused ? "Paused. Press P to go on" : null;
};

const clock = (seconds: number): string => {
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
};

const SkiFree = () => {
  use(optionsLoaded);
  const windowId = useWindowId();
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { hasSound, best } = useOptions();
  const [game, setGame] = useState(start);
  const [isPaused, setIsPaused] = usePause();
  const isSkiing = game.phase === "skiing";
  const distance = distanceOf(game);
  const { isFast } = game;
  useContentSize(gameScreenSize({ width: WIDTH, height: HEIGHT }));

  const startNew = useCallback(() => {
    setGame(start());
    setIsPaused(false);
  }, [setIsPaused]);

  // The monster goes on eating after the game.
  useFrames(rootRef, game.phase !== "ready" && !isPaused, (elapsed) => {
    const next = pass(game, elapsed / 1000, Math.random);
    setGame(next);
    const sound = soundOf(game, next);
    if (sound && hasSound) playNotes(sound);
  });

  // Not with every meter: only when a run is interrupted or over.
  const isStopped = !isSkiing || isPaused || game.skier.lying > 0;
  useEffect(() => {
    if (isStopped) saveDistance(distance);
  }, [isStopped, distance]);
  const saveLast = useEffectEvent(() => saveDistance(distance));
  useEffect(() => () => saveLast(), []);

  useWindowKeys(rootRef, (event) => {
    const direction = directionOfKey(event);
    const key = event.key.toLowerCase();
    if (direction) {
      event.preventDefault();
      setIsPaused(false);
      // A key held down turns once, but keeps stepping aside.
      if (!event.repeat || game.skier.speed === 0) {
        setGame(steer(game, direction));
      }
    } else if (event.repeat) return;
    else if (key === " ") {
      event.preventDefault();
      if (!isPaused) setGame(leap(game));
    } else if (key === "f") setGame(toggleFast(game));
    else if (key === "p" && isSkiing) setIsPaused(!isPaused);
  });

  const steerByMouse = useEffectEvent((event: MouseEvent) => {
    const canvas = canvasRef.current;
    if (!canvas || isPaused) return;
    const { left, top } = canvas.getBoundingClientRect();
    const heading = headingTo({
      x: event.clientX - left - CENTER.x,
      y: event.clientY - top - CENTER.y,
    });
    if (event.type === "mousemove") {
      if (isSkiing) setGame(steerTo(game, heading));
    } else if (event.button === 0) {
      setGame(isSkiing ? leap(game) : steerTo(game, heading));
    }
  });
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const listen = (event: MouseEvent) => steerByMouse(event);
    root.addEventListener("mousemove", listen);
    root.addEventListener("mousedown", listen);
    return () => {
      root.removeEventListener("mousemove", listen);
      root.removeEventListener("mousedown", listen);
    };
  }, []);

  useEffect(() => {
    const context = canvasRef.current?.getContext("2d");
    if (context) draw(context, game);
  }, [game]);

  const menus = useMemo(
    () =>
      createSkiFreeMenus(
        windowId,
        { isFast, hasSound, isPaused: isSkiing && isPaused },
        {
          startNew,
          togglePause: isSkiing ? () => setIsPaused(!isPaused) : undefined,
          toggleFast: () => setGame(toggleFast),
          toggleSound: () => saveOptions({ hasSound: !hasSound }),
        },
      ),
    [windowId, isFast, hasSound, isSkiing, isPaused, setIsPaused, startNew],
  );
  useWindowMenus(menus);

  return (
    <GameScreen
      label="SkiFree"
      rootRef={rootRef}
      canvasRef={canvasRef}
      width={WIDTH}
      height={HEIGHT}
      message={messageOf(game, isPaused)}
      scores={[
        `Time: ${clock(game.time)}`,
        `Dist: ${distance} m`,
        `Speed: ${speedOf(game)} m/s`,
        `Style: ${game.style}`,
        `Best: ${Math.max(best, distance)} m`,
      ]}
    />
  );
};

export default SkiFree;
