import { create } from "zustand";
import { type FilePath, isSamePath } from "@/system/files";
import { registry, registryReader } from "@/system/registry";

export interface TaskbarOptions {
  readonly isOnTop: boolean;
  readonly isAutoHidden: boolean;
  /** In the Start menu. */
  readonly hasSmallIcons: boolean;
  readonly hasClock: boolean;
}

export type BuiltInToolbar = "links" | "address" | "desktop" | "quickLaunch";

interface TaskbarState extends TaskbarOptions {
  readonly toolbars: Readonly<Record<BuiltInToolbar, boolean>>;
  /** Folders that are shown as a toolbar. */
  readonly folders: readonly FilePath[];
}

const KEY = "taskbar";
/** More would leave no room for the windows. */
const MOST_FOLDERS = 5;
/** Can't be part of a name. */
const BETWEEN_FOLDERS = "|";

const defaults: TaskbarState = {
  isOnTop: true,
  isAutoHidden: false,
  hasSmallIcons: false,
  hasClock: true,
  toolbars: { links: false, address: false, desktop: false, quickLaunch: true },
  folders: [],
};

export const useTaskbar = create<TaskbarState>()(() => defaults);

const isFilePath = (text: string): text is FilePath => text.startsWith("C:\\");

export const loadTaskbar = async (): Promise<void> => {
  const { isOn, text } = registryReader(await registry.read(KEY));
  const { toolbars } = defaults;
  useTaskbar.setState({
    isOnTop: isOn("isOnTop", defaults.isOnTop),
    isAutoHidden: isOn("isAutoHidden", defaults.isAutoHidden),
    hasSmallIcons: isOn("hasSmallIcons", defaults.hasSmallIcons),
    hasClock: isOn("hasClock", defaults.hasClock),
    toolbars: {
      links: isOn("links", toolbars.links),
      address: isOn("address", toolbars.address),
      desktop: isOn("desktop", toolbars.desktop),
      quickLaunch: isOn("quickLaunch", toolbars.quickLaunch),
    },
    folders: text("folders", "")
      .split(BETWEEN_FOLDERS)
      .filter(isFilePath)
      .slice(0, MOST_FOLDERS),
  });
};

const change = (changes: Partial<TaskbarState>): void => {
  useTaskbar.setState(changes);
  const { toolbars, folders, ...options } = useTaskbar.getState();
  void registry.write(KEY, {
    ...options,
    ...toolbars,
    folders: folders.join(BETWEEN_FOLDERS),
  });
};

const without = (folder: FilePath) =>
  useTaskbar.getState().folders.filter((other) => !isSamePath(other, folder));

export const taskbar = {
  setOptions: (options: TaskbarOptions): void => change(options),
  toggleToolbar: (name: BuiltInToolbar): void => {
    const { toolbars } = useTaskbar.getState();
    change({ toolbars: { ...toolbars, [name]: !toolbars[name] } });
  },
  /** The oldest one makes room when there are too many. */
  addFolder: (folder: FilePath): void =>
    change({ folders: [...without(folder), folder].slice(-MOST_FOLDERS) }),
  removeFolder: (folder: FilePath): void =>
    change({ folders: without(folder) }),
};
