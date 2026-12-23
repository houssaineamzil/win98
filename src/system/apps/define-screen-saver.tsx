import { type ComponentType, lazy } from "react";
import type { IconName } from "@/shared/icon-name";
import { screenSaver } from "@/system/screen-saver";
import type { InstalledApp } from "./define-app";

interface ScreenSaverDefinition {
  readonly id: string;
  readonly name: string;
  readonly icon: IconName;
  readonly commands?: readonly string[];
  /** Downloaded the first time it is started. */
  readonly load: () => Promise<{ readonly default: ComponentType }>;
}

/** A program without a window: it fills the screen until someone is back. */
export const defineScreenSaver = ({
  id,
  name,
  icon,
  commands = [],
  load,
}: ScreenSaverDefinition): InstalledApp => {
  const renderScreenSaver = () => {
    // A new one each time, so a failed download is tried again.
    const Content = lazy(load);
    return <Content />;
  };
  const open = () => {
    screenSaver.start(renderScreenSaver());
    return null;
  };
  return {
    id,
    name,
    icon,
    commands,
    documentTypes: [],
    renderScreenSaver,
    open,
    openDocument: open,
  };
};
