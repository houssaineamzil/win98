import { useShallow } from "zustand/react/shallow";
import { useWindows, type WindowId } from "@/system/windows";
import { DialogHost } from "../dialogs/dialog-host";
import { WindowHost } from "./window-host";

const useOpenWindowIds = (): readonly WindowId[] =>
  useWindows(
    // In the order they were opened, so focusing never remounts a window.
    useShallow((state) => Object.values(state.windows).map(({ id }) => id)),
  );

/** Every open window and dialog. */
export const OpenWindows = () => {
  const windowIds = useOpenWindowIds();
  return (
    <>
      {windowIds.map((id) => (
        <WindowHost key={id} id={id} />
      ))}
      <DialogHost />
    </>
  );
};
