import { clsx } from "clsx";
import {
  type CSSProperties,
  memo,
  type PointerEvent,
  type ReactNode,
  useRef,
} from "react";
import type { Point } from "@/shared/geometry";
import { type Card, cardName } from "./cards";
import { canMove, canRedeal, type Game, openCards, type Pile } from "./game";
import styles from "./solitaire.module.scss";
import {
  backAt,
  CARD,
  circlePlace,
  crossPlace,
  emptyPlace,
  faceAt,
  pictureStyle,
} from "./sprite";
import { type Drag, type DropPile, pileKey, useDrag } from "./use-drag";

/** How far each card shows from under the next one. */
const FACE_UP_STEP = 15;
const FACE_DOWN_STEP = 3;
const FAN = { x: 14, y: 1 };
const STOCK_LAYER = { x: 2, y: 1 };
const STOCK_LAYERS = 3;

interface CardViewProps {
  readonly name: string;
  readonly picture: Point;
  readonly left?: number;
  readonly top?: number;
  /** How far a held card was dragged. */
  readonly draggedBy?: Point | undefined;
  readonly onPointerDown?: (event: PointerEvent) => void;
  readonly onClick?: () => void;
  readonly onDoubleClick?: () => void;
}

const CardView = ({
  name,
  picture,
  left = 0,
  top = 0,
  draggedBy,
  ...events
}: CardViewProps) => (
  <div
    className={styles.card}
    data-card={name}
    style={{
      ...pictureStyle(picture),
      left,
      top,
      ...(draggedBy && { translate: `${draggedBy.x}px ${draggedBy.y}px` }),
    }}
    {...events}
  />
);

interface PlaceProps {
  readonly pile: Pile;
  readonly hasHeldCards: boolean;
  readonly picture?: Point;
  readonly children: ReactNode;
}

const Place = ({ pile, hasHeldCards, picture, children }: PlaceProps) => (
  <div
    className={clsx(
      styles.place,
      picture && styles.pictured,
      hasHeldCards && styles.onTop,
    )}
    data-pile={pileKey(pile)}
    style={picture && pictureStyle(picture)}
  >
    {children}
  </div>
);

interface StockProps {
  readonly count: number;
  readonly back: number;
  readonly canRedeal: boolean;
  readonly onDraw: () => void;
}

const Stock = memo(({ count, back, canRedeal, onDraw }: StockProps) => (
  <button
    type="button"
    className={clsx(styles.place, styles.pictured, styles.stock)}
    aria-label="Deck"
    data-count={count}
    style={pictureStyle(canRedeal ? circlePlace : crossPlace)}
    onClick={onDraw}
  >
    {Array.from({ length: Math.min(count, STOCK_LAYERS) }, (_, layer) => (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: all of them look alike.
        key={layer}
        className={styles.card}
        style={{
          ...pictureStyle(backAt(back)),
          left: layer * STOCK_LAYER.x,
          top: layer * STOCK_LAYER.y,
        }}
      />
    ))}
  </button>
));

interface TableProps {
  readonly game: Game;
  readonly back: number;
  readonly hasOutlineDragging: boolean;
  readonly onDraw: () => void;
  readonly onTurn: (column: number) => void;
  readonly onMove: (from: Pile, count: number, to: DropPile) => void;
  readonly onSendHome: (from: Pile) => void;
  readonly onSendAllHome: () => void;
  readonly children?: ReactNode;
}

const isSamePile = (a: Pile, b: Pile): boolean => pileKey(a) === pileKey(b);

const outlineStyle = (drag: Drag, table: DOMRect): CSSProperties => ({
  left: drag.start.x - table.x + drag.by.x,
  top: drag.start.y - table.y + drag.by.y,
  width: CARD.width,
  height: CARD.height + (drag.count - 1) * FACE_UP_STEP,
});

export const Table = ({
  game,
  back,
  hasOutlineDragging,
  onDraw,
  onTurn,
  onMove,
  onSendHome,
  onSendAllHome,
  children,
}: TableProps) => {
  const tableRef = useRef<HTMLDivElement>(null);
  const { drag, pickUp } = useDrag({
    tableRef,
    canDrop: ({ from, count }, to) => canMove(game, from, count, to),
    onDrop: ({ from, count }, to) => onMove(from, count, to),
  });

  const heldFrom = (pile: Pile): number =>
    drag && !hasOutlineDragging && isSamePile(drag.from, pile) ? drag.count : 0;

  /** A card that is face up. `above` is how many cards lie on it. */
  const openCard = (
    pile: Pile,
    card: Card,
    above: number,
    position: { readonly left?: number; readonly top?: number } = {},
  ) => (
    <CardView
      key={card}
      name={cardName(card)}
      picture={faceAt(card)}
      draggedBy={above < heldFrom(pile) ? drag?.by : undefined}
      {...position}
      {...(above < openCards(game, pile).length && {
        onPointerDown: (event) => pickUp(event, pile, above + 1),
      })}
      {...(above === 0 && { onDoubleClick: () => onSendHome(pile) })}
    />
  );

  const waste: Pile = { kind: "waste" };
  // One more than what shows, for when the top one is being dragged.
  const wasteCards = game.waste.slice(-game.fanned - 1);
  const underFan = wasteCards.length - game.fanned;
  const table = tableRef.current?.getBoundingClientRect();

  return (
    <div
      ref={tableRef}
      className={styles.table}
      onContextMenu={() => !drag && onSendAllHome()}
    >
      <div className={styles.row}>
        <Stock
          count={game.stock.length}
          back={back}
          canRedeal={canRedeal(game)}
          onDraw={onDraw}
        />
        <Place pile={waste} hasHeldCards={heldFrom(waste) > 0}>
          {wasteCards.map((card, index) => {
            const step = Math.max(0, index - underFan);
            return openCard(waste, card, wasteCards.length - 1 - index, {
              left: step * FAN.x,
              top: step * FAN.y,
            });
          })}
        </Place>
        <div className={styles.place} />
        {game.foundations.map((cards, index) => {
          const pile: Pile = { kind: "foundation", index };
          const visible = cards.slice(-2);
          return (
            <Place
              key={pileKey(pile)}
              pile={pile}
              hasHeldCards={heldFrom(pile) > 0}
              picture={emptyPlace}
            >
              {visible.map((card, place) =>
                openCard(pile, card, visible.length - 1 - place),
              )}
            </Place>
          );
        })}
      </div>
      <div className={styles.row}>
        {game.columns.map(({ faceDown, faceUp }, index) => {
          const pile: Pile = { kind: "column", index };
          const top = faceDown.length * FACE_DOWN_STEP;
          return (
            <Place
              key={pileKey(pile)}
              pile={pile}
              hasHeldCards={heldFrom(pile) > 0}
            >
              {faceDown.map((card, place) => (
                <CardView
                  key={card}
                  name="face down"
                  picture={backAt(back)}
                  top={place * FACE_DOWN_STEP}
                  onClick={() => onTurn(index)}
                />
              ))}
              {faceUp.map((card, place) =>
                openCard(pile, card, faceUp.length - 1 - place, {
                  top: top + place * FACE_UP_STEP,
                }),
              )}
            </Place>
          );
        })}
      </div>
      {drag && table && hasOutlineDragging && (
        <div className={styles.outline} style={outlineStyle(drag, table)} />
      )}
      {children}
    </div>
  );
};
