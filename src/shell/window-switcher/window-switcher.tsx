import { clsx } from "clsx";
import { useEffect, useState } from "react";
import { useWindows, type WindowRecord, windows } from "@/system/windows";
import { Icon } from "@/ui";
import styles from "./window-switcher.module.scss";

interface Switching {
  readonly choices: readonly WindowRecord[];
  readonly selected: number;
}

// Browsers can't see Alt+Tab when the computer uses it, hence the others.
const isSwitchKey = (event: KeyboardEvent) =>
  event.altKey &&
  (event.key === "Tab" || event.code === "Backquote" || event.key === "1");

const openWindowsTopFirst = (): WindowRecord[] => {
  const { stack, windows: records } = useWindows.getState();
  return stack.toReversed().flatMap((id) => records[id] ?? []);
};

export const WindowSwitcher = () => {
  const [switching, setSwitching] = useState<Switching | null>(null);

  useEffect(() => {
    const step = (current: Switching, backwards: boolean): Switching => {
      const count = current.choices.length;
      const next = current.selected + (backwards ? count - 1 : 1);
      return { ...current, selected: next % count };
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (isSwitchKey(event)) {
        event.preventDefault();
        const current = switching ?? {
          choices: openWindowsTopFirst(),
          selected: 0,
        };
        const [only] = current.choices;
        if (current.choices.length > 1) {
          setSwitching(step(current, event.shiftKey));
        } else if (only) {
          windows.focus(only.id);
        }
      } else if (event.key === "Escape") {
        setSwitching(null);
      }
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.key !== "Alt" || !switching) return;
      event.preventDefault();
      const chosen = switching.choices[switching.selected];
      if (chosen) windows.focus(chosen.id);
      setSwitching(null);
    };

    const cancel = () => setSwitching(null);
    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("blur", cancel);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("blur", cancel);
    };
  }, [switching]);

  if (!switching) return null;
  return (
    <div className={styles.switcher} role="dialog" aria-label="Switch window">
      <ul className={styles.list}>
        {switching.choices.map(({ id, icon }, index) => (
          <li
            key={id}
            className={clsx(
              styles.item,
              index === switching.selected && styles.active,
            )}
          >
            <Icon name={icon} size={32} className={styles.icon} />
          </li>
        ))}
      </ul>
      <div className={styles.windowName}>
        {switching.choices[switching.selected]?.title}
      </div>
    </div>
  );
};
