import { useEffect, useEffectEvent, useRef } from "react";
import { type Peak, peaksOf, type Samples, type Sound } from "./sound";
import styles from "./sound-recorder.module.scss";

/** How much of the sound shows, with the current place in the middle. */
const VISIBLE_SECONDS = 1;

interface WaveDisplayProps {
  readonly sound: Sound;
  readonly position: number;
  /** What the microphone hears, while recording. */
  readonly readLive: () => Samples | null;
}

/** The green line that shows the sound around the current place. */
export const WaveDisplay = ({
  sound,
  position,
  readLive,
}: WaveDisplayProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const readPeaks = (width: number): readonly Peak[] => {
    const live = readLive();
    if (live) return peaksOf(live, 0, live.length, width);
    const middle = position * sound.rate;
    const reach = (VISIBLE_SECONDS / 2) * sound.rate;
    const [first] = sound.channels;
    return first ? peaksOf(first, middle - reach, middle + reach, width) : [];
  };

  const draw = useEffectEvent(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context) return;
    const { clientWidth: width, clientHeight: height } = canvas;
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context.fillStyle = "black";
    context.fillRect(0, 0, width, height);
    context.fillStyle = "lime";
    const middle = Math.floor(height / 2);
    readPeaks(width).forEach(({ low, high }, x) => {
      const top = Math.round(middle - high * middle);
      const bottom = Math.round(middle - low * middle);
      context.fillRect(x, top, 1, bottom - top + 1);
    });
  });

  // While recording, the position changes with every frame.
  // biome-ignore lint/correctness/useExhaustiveDependencies: what is drawn.
  useEffect(() => draw(), [sound, position]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const observer = new ResizeObserver(() => draw());
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  return (
    <div className={styles.wave}>
      <canvas ref={canvasRef} role="img" aria-label="Wave" />
    </div>
  );
};
