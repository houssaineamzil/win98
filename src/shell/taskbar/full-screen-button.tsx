import { useSyncExternalStore } from "react";
import {
  canBeFullScreen,
  toggleFullScreen,
  useFullScreen,
} from "@/system/full-screen";
import { Icon, Tooltip } from "@/ui";

const neverChanges = () => () => {};

/** Also gives Windows the keys that browsers keep for themselves. */
export const FullScreenButton = () => {
  const { isOn } = useFullScreen();
  const isPossible = useSyncExternalStore(
    neverChanges,
    canBeFullScreen,
    () => false,
  );
  if (!isPossible) return null;
  const name = isOn ? "Exit Full Screen" : "Full Screen";
  return (
    <Tooltip content={`${name} (F11)`}>
      <button
        type="button"
        aria-label={name}
        aria-pressed={isOn}
        onClick={() => void toggleFullScreen()}
      >
        <Icon name="monitor_blue_grad-1" size={16} />
      </button>
    </Tooltip>
  );
};
