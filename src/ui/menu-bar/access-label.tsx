import { splitLabel } from "@/shared/menu";
import styles from "./menu-bar.module.scss";

/** Draws `"Save &As..."` with the A underlined. */
export const AccessLabel = ({ label }: { readonly label: string }) => {
  const { before, accessKey, after } = splitLabel(label);
  return (
    <span data-access-key={accessKey.toLowerCase() || undefined}>
      {before}
      {accessKey && <span className={styles.hotkey}>{accessKey}</span>}
      {after}
    </span>
  );
};
