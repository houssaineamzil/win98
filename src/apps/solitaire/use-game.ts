import { useCallback, useEffect, useState } from "react";
import { useIsMinimized } from "@/system/windows";
import { shuffled } from "./cards";
import { deal, type Game, isWon, tick } from "./game";
import { type Options, useOptions } from "./options";

interface Session {
  readonly game: Game;
  /** The game before the last move, which is as far as Undo goes. */
  readonly previous: Game | null;
}

const startGame = (options: Options, last?: Game): Session => {
  const { draw, scoring, isTimed, keepsScore } = options;
  const isCarriedOver = keepsScore && last?.rules.scoring === "vegas";
  return {
    game: deal(
      { draw, scoring, isTimed },
      shuffled(Math.random),
      isCarriedOver ? last.score : 0,
    ),
    previous: null,
  };
};

export const useGame = () => {
  const isMinimized = useIsMinimized();
  const [{ game, previous }, setSession] = useState(() =>
    startGame(useOptions.getState()),
  );

  const isRunning =
    game.hasStarted && game.rules.isTimed && !isWon(game) && !isMinimized;
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(
      () => setSession((session) => ({ ...session, game: tick(session.game) })),
      1000,
    );
    return () => clearInterval(timer);
  }, [isRunning]);

  const startNew = useCallback(
    () =>
      setSession((session) => startGame(useOptions.getState(), session.game)),
    [],
  );

  const undo = useCallback(
    () =>
      setSession((session) =>
        session.previous
          ? {
              // Time only goes forward.
              game: {
                ...session.previous,
                seconds: session.game.seconds,
                hasStarted: true,
              },
              previous: null,
            }
          : session,
      ),
    [],
  );

  return {
    game,
    canUndo: previous !== null && !isWon(game),
    startNew,
    undo,
    play: (next: Game) => {
      if (next !== game) setSession({ game: next, previous: game });
    },
    /** For turning over a card: once seen, it can't be undone. */
    playForGood: (next: Game) => {
      if (next !== game) setSession({ game: next, previous: null });
    },
  };
};
