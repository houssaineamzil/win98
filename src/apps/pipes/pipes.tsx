import styles from "./pipes.module.scss";

/** The page is made by `tools/pipes/import.ts`. */
const Pipes = () => (
  <iframe
    src="/programs/pipes/index.html"
    className={styles.root}
    title="3D Pipes"
    tabIndex={-1}
  />
);

export default Pipes;
