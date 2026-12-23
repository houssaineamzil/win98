import type { RefObject } from "react";
import type { Size } from "@/shared/geometry";
import styles from "./game-screen.module.scss";

interface GameScreenProps extends Size {
  readonly label: string;
  readonly rootRef: RefObject<HTMLDivElement | null>;
  /** Where the game draws itself. */
  readonly canvasRef: RefObject<HTMLCanvasElement | null>;
  /** Shown over the middle of the picture. */
  readonly message: string | null;
  /** Short texts below the picture, like the score. */
  readonly scores: readonly string[];
}

/** The size of the window's content around a picture of this size. */
export const gameScreenSize = ({ width, height }: Size): Size => ({
  width: width + 8,
  height: height + 30,
});

/** A sunken picture with a line of scores, for arcade games. */
export const GameScreen = ({
  label,
  rootRef,
  canvasRef,
  width,
  height,
  message,
  scores,
}: GameScreenProps) => (
  <div ref={rootRef} className={styles.root}>
    <div className={styles.board}>
      <canvas
        ref={canvasRef}
        width={width}
        height={height}
        role="img"
        aria-label={label}
      />
      {message && (
        <p className={styles.message} role="status">
          {message}
        </p>
      )}
    </div>
    <div className={styles.scores}>
      {scores.map((score) => (
        // Each one starts with its own name.
        <span key={score.split(":")[0]}>{score}</span>
      ))}
    </div>
  </div>
);
