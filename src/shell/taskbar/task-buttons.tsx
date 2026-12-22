import { clsx } from "clsx";
import { useShallow } from "zustand/react/shallow";
import {
  useIsActiveWindow,
  useWindows,
  type WindowId,
  windows,
} from "@/system/windows";
import { Icon } from "@/ui";
import { taskButtonId } from "./task-button-id";
import styles from "./taskbar.module.scss";

const TaskButton = ({ id }: { readonly id: WindowId }) => {
  const title = useWindows((state) => state.windows[id]?.title);
  const icon = useWindows((state) => state.windows[id]?.icon);
  const isActive = useIsActiveWindow(id);
  if (!title || !icon) return null;

  return (
    <button
      type="button"
      id={taskButtonId(id)}
      className={clsx(styles.task, isActive && styles.active)}
      aria-pressed={isActive}
      onClick={() => (isActive ? windows.minimize(id) : windows.focus(id))}
    >
      <Icon size={16} name={icon} className={styles.icon} />
      <span className={styles.title}>{title}</span>
    </button>
  );
};

export const TaskButtons = () => {
  const ids = useWindows(
    useShallow((state) => Object.values(state.windows).map(({ id }) => id)),
  );
  return (
    <div className={styles.tasks}>
      {ids.map((id) => (
        <TaskButton key={id} id={id} />
      ))}
    </div>
  );
};
