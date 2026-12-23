import { useEffect, useEffectEvent, useRef } from "react";
import type { Point } from "@/shared/geometry";
import { KING } from "./cards";
import type { Game } from "./game";
import styles from "./solitaire.module.scss";
import { CARD, emptyPlace, faceAt, SHEET } from "./sprite";

const STEPS_PER_SECOND = 120;
/** After a pause, don't catch up on everything at once. */
const MOST_STEPS = 12;
const GRAVITY = 0.4;
const BOUNCE = 0.8;

interface FlyingCard {
  readonly picture: Point;
  readonly x: number;
  readonly y: number;
  readonly speedX: number;
  readonly speedY: number;
}

const between = (low: number, high: number) =>
  low + Math.random() * (high - low);

const step = (card: FlyingCard, floor: number): FlyingCard => {
  const speedY = card.speedY + GRAVITY;
  const y = card.y + speedY;
  const moved = { ...card, x: card.x + card.speedX };
  return y < floor
    ? { ...moved, y, speedY }
    : { ...moved, y: floor, speedY: -speedY * BOUNCE };
};

const prefersNoMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface CascadeProps {
  readonly foundations: Game["foundations"];
  /** When the last card is gone, or someone clicks or presses a key. */
  readonly onDone: () => void;
}

/** The cards that jump off the table after a win, and leave a trail. */
export const Cascade = ({ foundations, onDone }: CascadeProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stopRef = useRef<() => void>(null);
  const finish = useEffectEvent(onDone);
  const readFoundations = useEffectEvent(() => foundations);

  useEffect(() => {
    const canvas = canvasRef.current;
    const table = canvas?.parentElement;
    const context = canvas?.getContext("2d");
    if (!canvas || !table || !context) return;
    canvas.width = table.clientWidth;
    canvas.height = table.clientHeight;
    canvas.focus();

    const tableBox = table.getBoundingClientRect();
    const homes = [...table.querySelectorAll('[data-pile^="foundation"]')].map(
      (place) => {
        const box = place.getBoundingClientRect();
        return { x: box.x - tableBox.x, y: box.y - tableBox.y };
      },
    );
    const piles = readFoundations();
    // King by king, then queen by queen...
    const waiting = Array.from({ length: KING }, (_, place) => KING - 1 - place)
      .flatMap((rank) => homes.map((home, index) => ({ rank, home, index })))
      .values();

    const sheet = new Image();
    const draw = (from: Point, { x, y }: Point) =>
      context.drawImage(
        sheet,
        from.x,
        from.y,
        CARD.width,
        CARD.height,
        Math.round(x),
        Math.round(y),
        CARD.width,
        CARD.height,
      );

    let frame = 0;
    let isDone = false;
    const stop = () => {
      if (isDone) return;
      isDone = true;
      cancelAnimationFrame(frame);
      finish();
    };
    stopRef.current = stop;

    const launch = (): FlyingCard | null => {
      const next = waiting.next();
      if (next.done) return null;
      const { rank, home, index } = next.value;
      const card = piles[index]?.[rank];
      if (card === undefined) return null;
      // What was under it shows from now on.
      const under = piles[index]?.[rank - 1];
      context.clearRect(home.x, home.y, CARD.width, CARD.height);
      context.fillStyle = "green";
      context.fillRect(home.x, home.y, CARD.width, CARD.height);
      draw(under === undefined ? emptyPlace : faceAt(under), home);
      const speed = between(1, 4);
      return {
        ...home,
        picture: faceAt(card),
        speedX: Math.random() < 0.7 ? -speed : speed,
        speedY: between(-4, 1),
      };
    };

    let flying: FlyingCard | null = null;
    let last = performance.now();
    const animate = (now: number) => {
      const due = Math.floor(((now - last) / 1000) * STEPS_PER_SECOND);
      if (due > 0) last = now;
      const floor = canvas.height - CARD.height;
      for (let count = Math.min(due, MOST_STEPS); count > 0; count -= 1) {
        flying ??= launch();
        if (!flying) return stop();
        flying = step(flying, floor);
        draw(flying.picture, flying);
        const isGone = flying.x < -CARD.width || flying.x > canvas.width;
        if (isGone) flying = null;
      }
      frame = requestAnimationFrame(animate);
    };

    if (prefersNoMotion()) {
      stop();
    } else {
      sheet.onload = () => {
        if (!isDone) frame = requestAnimationFrame(animate);
      };
      sheet.onerror = stop;
      sheet.src = SHEET;
    }
    return () => {
      isDone = true;
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={styles.cascade}
      tabIndex={-1}
      aria-label="You won"
      onPointerDown={() => stopRef.current?.()}
      onKeyDown={() => stopRef.current?.()}
    />
  );
};
