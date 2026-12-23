import { useEffect, useRef } from "react";
import { createDrawing } from "./drawing";
import styles from "./flower-box.module.scss";
import { poseAt } from "./motion";

const FlowerBox = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const draw = canvas && createDrawing(canvas);
    if (!draw) return;
    // Somewhere else each time.
    const start = performance.now() - Math.random() * 60_000;
    let frame = 0;
    const update = (now: number) => {
      frame = requestAnimationFrame(update);
      const { clientWidth: width, clientHeight: height } = canvas;
      if (width === 0 || height === 0) return;
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;
      draw(poseAt((now - start) / 1000, width / height));
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <canvas
      ref={canvasRef}
      className={styles.root}
      role="img"
      aria-label="3D Flower Box"
    />
  );
};

export default FlowerBox;
