import { clsx } from "clsx";
import styles from "./wallpaper.module.scss";

interface WallpaperProps {
  /** The address of a picture. Without one, the plain desktop shows. */
  readonly image: string | null;
  readonly style: "stretch" | "center" | "tile";
}

/** Fills whatever it is in. */
export const Wallpaper = ({ image, style }: WallpaperProps) => {
  if (!image) return null;
  return style === "stretch" ? (
    <img className={styles.root} src={image} alt="" />
  ) : (
    <div
      className={clsx(styles.root, styles[style])}
      style={{ backgroundImage: `url("${image}")` }}
    />
  );
};
