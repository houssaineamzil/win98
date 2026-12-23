import { useState } from "react";
import styles from "./minesweeper.module.scss";
import { digitStyle, type Face, faceStyle } from "./sprite";

/** Three red digits. Below zero, the first one becomes a minus. */
const digitsOf = (value: number): string =>
  value < 0
    ? `-${`${Math.min(-value, 99)}`.padStart(2, "0")}`
    : `${Math.min(value, 999)}`.padStart(3, "0");

const Counter = ({
  label,
  value,
}: {
  readonly label: string;
  readonly value: number;
}) => (
  <div className={styles.counter} role="img" aria-label={`${label}: ${value}`}>
    {[...digitsOf(value)].map((digit, place) => (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: a digit is its place.
        key={place}
        className={styles.digit}
        style={digitStyle(digit)}
      />
    ))}
  </div>
);

interface ScorePanelProps {
  readonly minesLeft: number;
  readonly seconds: number;
  readonly face: Face;
  readonly onNewGame: () => void;
}

export const ScorePanel = ({
  minesLeft,
  seconds,
  face,
  onNewGame,
}: ScorePanelProps) => {
  const [isPressed, setIsPressed] = useState(false);
  const shown = isPressed ? "pressed" : face;
  const letGo = () => setIsPressed(false);
  return (
    <div className={styles.score}>
      <Counter label="Mines left" value={minesLeft} />
      <button
        type="button"
        className={styles.face}
        aria-label="New game"
        data-face={shown}
        style={faceStyle(shown)}
        onMouseDown={(event) => setIsPressed(event.button === 0)}
        onMouseUp={letGo}
        onMouseLeave={letGo}
        onClick={onNewGame}
      />
      <Counter label="Seconds" value={seconds} />
    </div>
  );
};
