import { use, useMemo } from "react";
import { showMessage } from "@/system/dialogs";
import { useWindowId, useWindowMenus } from "@/system/windows";
import { Cascade } from "./cascade";
import { askForBack, askForOptions } from "./dialogs";
import {
  drawCards,
  type Game,
  isWon,
  moveCards,
  sendAllHome,
  sendHome,
  turnCard,
} from "./game";
import { createSolitaireMenus } from "./menus";
import { optionsLoaded, saveOptions, useOptions } from "./options";
import styles from "./solitaire.module.scss";
import { Table } from "./table";
import { useGame } from "./use-game";

const scoreText = ({ rules, score }: Game): string | null => {
  if (rules.scoring === "none") return null;
  if (rules.scoring === "standard") return `Score: ${score}`;
  return `Score: ${score < 0 ? "-" : ""}$${Math.abs(score)}`;
};

const Solitaire = () => {
  use(optionsLoaded);
  const windowId = useWindowId();
  const { back, hasStatusBar, hasOutlineDragging } = useOptions();
  const { game, canUndo, startNew, undo, play, playForGood } = useGame();

  const menus = useMemo(() => {
    const chooseBack = async () => {
      const chosen = await askForBack(windowId);
      if (chosen !== null) saveOptions({ back: chosen });
    };
    const chooseOptions = async () => {
      const chosen = await askForOptions(windowId);
      if (!chosen) return;
      const { draw, scoring, isTimed } = useOptions.getState();
      saveOptions(chosen);
      const hasNewRules =
        chosen.draw !== draw ||
        chosen.scoring !== scoring ||
        chosen.isTimed !== isTimed;
      if (hasNewRules) startNew();
    };
    return createSolitaireMenus(windowId, {
      deal: startNew,
      undo: canUndo ? undo : undefined,
      chooseBack: () => void chooseBack(),
      chooseOptions: () => void chooseOptions(),
    });
  }, [windowId, canUndo, startNew, undo]);
  useWindowMenus(menus);

  const offerNewGame = async () => {
    const answer = await showMessage(windowId, {
      title: "Solitaire",
      message: "Do you want to deal again?",
      icon: "question",
      buttons: ["yes", "no"],
      dismissButton: "no",
    });
    if (answer === "yes") startNew();
  };

  return (
    <>
      <div className={styles.root}>
        <Table
          game={game}
          back={back}
          hasOutlineDragging={hasOutlineDragging}
          onDraw={() => play(drawCards(game))}
          onTurn={(column) => playForGood(turnCard(game, column))}
          onMove={(from, count, to) => play(moveCards(game, from, count, to))}
          onSendHome={(from) => play(sendHome(game, from))}
          onSendAllHome={() => play(sendAllHome(game))}
        >
          {isWon(game) && (
            <Cascade
              foundations={game.foundations}
              onDone={() => void offerNewGame()}
            />
          )}
        </Table>
      </div>
      {hasStatusBar && (
        <div className={styles.status} role="status" aria-label="Score">
          <span>{scoreText(game)}</span>
          {game.rules.isTimed && <span>Time: {game.seconds}</span>}
        </div>
      )}
    </>
  );
};

export default Solitaire;
