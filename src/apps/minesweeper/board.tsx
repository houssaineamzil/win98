import {
  memo,
  type MouseEvent as ReactMouseEvent,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { cellsAround, type Game, isOver } from "./game";
import styles from "./minesweeper.module.scss";
import { CELL, lookOf, type TileLook, tileStyle } from "./sprite";

const LEFT = 0;
const MIDDLE = 1;
const RIGHT = 2;
/** The left button in `buttons`, which counts differently from `button`. */
const LEFT_HELD = 1;
const RIGHT_HELD = 2;

interface Press {
  /** The cell under the mouse, if it is on the board. */
  readonly index: number | null;
  /** With both buttons, a press covers the cells around it too. */
  readonly isWide: boolean;
}

interface BoardProps {
  readonly game: Game;
  readonly onOpen: (index: number) => void;
  readonly onOpenAround: (index: number) => void;
  readonly onMark: (index: number) => void;
  readonly onPressChange: (isPressing: boolean) => void;
}

const Tile = memo(({ look }: { readonly look: TileLook }) => (
  <span className={styles.tile} data-look={look} style={tileStyle(look)} />
));

export const Board = ({
  game,
  onOpen,
  onOpenAround,
  onMark,
  onPressChange,
}: BoardProps) => {
  const { level } = game;
  const boardRef = useRef<HTMLDivElement>(null);
  const [press, setPress] = useState<Press | null>(null);
  const isPressing = press !== null;

  const indexAt = (event: MouseEvent | ReactMouseEvent): number | null => {
    const board = boardRef.current;
    if (!board) return null;
    const box = board.getBoundingClientRect();
    const x = Math.floor((event.clientX - box.left - board.clientLeft) / CELL);
    const y = Math.floor((event.clientY - box.top - board.clientTop) / CELL);
    const isInside = x >= 0 && x < level.columns && y >= 0 && y < level.rows;
    return isInside ? y * level.columns + x : null;
  };

  const update = (next: Press | null) => {
    setPress(next);
    if ((next !== null) !== isPressing) onPressChange(next !== null);
  };

  const pressDown = (event: ReactMouseEvent) => {
    // The middle button would start scrolling.
    if (event.button === MIDDLE) event.preventDefault();
    const index = indexAt(event);
    if (isOver(game) || index === null) return;
    const isLeftHeld = (event.buttons & LEFT_HELD) !== 0;
    const isRightHeld = (event.buttons & RIGHT_HELD) !== 0;
    if (event.button === RIGHT && !isLeftHeld) return onMark(index);
    if (![LEFT, MIDDLE, RIGHT].includes(event.button)) return;
    const isWide = event.button !== LEFT || isRightHeld || event.shiftKey;
    update({ index, isWide });
  };

  const moveTo = useEffectEvent((event: MouseEvent) => {
    const index = indexAt(event);
    if (press && index !== press.index) setPress({ ...press, index });
  });

  const release = useEffectEvent((event: MouseEvent) => {
    const index = indexAt(event);
    update(null);
    if (index === null || !press) return;
    if (press.isWide) onOpenAround(index);
    else onOpen(index);
  });

  const cancel = useEffectEvent(() => update(null));

  // On the whole page: the mouse may leave the board while it is held.
  useEffect(() => {
    if (!isPressing) return;
    const listening = new AbortController();
    const { signal } = listening;
    window.addEventListener("mousemove", (event) => moveTo(event), { signal });
    window.addEventListener("mouseup", (event) => release(event), { signal });
    window.addEventListener("blur", () => cancel(), { signal });
    return () => listening.abort();
  }, [isPressing]);

  const pressed = new Set<number>();
  if (press && press.index !== null) {
    pressed.add(press.index);
    if (press.isWide) {
      for (const index of cellsAround(level, press.index)) pressed.add(index);
    }
  }

  return (
    <div
      ref={boardRef}
      className={styles.board}
      role="application"
      aria-label="Minefield"
      style={{
        gridTemplateColumns: `repeat(${level.columns}, ${CELL}px)`,
      }}
      onMouseDown={pressDown}
    >
      {game.cells.map((cell, index) => (
        <Tile
          // biome-ignore lint/suspicious/noArrayIndexKey: cells never move.
          key={index}
          look={lookOf(game, cell, index, pressed.has(index))}
        />
      ))}
    </div>
  );
};
