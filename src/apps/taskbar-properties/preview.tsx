import type { TaskbarOptions } from "@/system/taskbar";
import { Icon } from "@/ui";
import styles from "./preview.module.scss";

/** A corner of the desktop that shows what the options do. */
export const Preview = ({
  isOnTop,
  isAutoHidden,
  hasSmallIcons,
  hasClock,
}: TaskbarOptions) => {
  const size = hasSmallIcons ? 16 : 32;
  return (
    <div className={styles.root} aria-hidden="true">
      <div className={styles.window} data-over={!isOnTop}>
        <div className={styles.title}>
          <Icon name="write_wordpad-0" size={16} />
          WordPad
        </div>
        <div className={styles.page} />
      </div>
      <div className={styles.menu}>
        <span>
          <Icon name="help_book_cool-1" size={size} />
          Help
        </span>
        <span>
          <Icon name="executable-1" size={size} />
          Run...
        </span>
        <hr />
        <span>
          <Icon name="shut_down_normal-1" size={size} />
          Shut Down...
        </span>
      </div>
      <div className={styles.taskbar} data-hidden={isAutoHidden}>
        <span className={styles.start}>
          <Icon name="windows-3" size={16} />
          <b>Start</b>
        </span>
        {hasClock && <span className={styles.clock}>1:23 PM</span>}
      </div>
    </div>
  );
};
