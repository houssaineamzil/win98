import { type ComponentType, type ReactNode, use } from "react";
import type { Size } from "@/shared/geometry";
import type { IconName } from "@/shared/icon-name";
import { retryable } from "@/shared/retryable";
import type { FilePath } from "@/system/files";
import {
  useWindows,
  type WindowFeatures,
  type WindowId,
  windows,
} from "@/system/windows";

export interface AppProps<Args> {
  readonly args: Args;
}

interface AppModule<Args> {
  readonly default: ComponentType<AppProps<Args>>;
}

/** Files that a program opens, by the end of their name. */
export interface DocumentType {
  /** In lower case. An empty one is for names without any. */
  readonly extensions: readonly string[];
  readonly icon: IconName;
}

export interface AppDefinition<Args> {
  readonly id: string;
  readonly name: string;
  readonly icon: IconName;
  /** What starts it in the MS-DOS Prompt, like `notepad`. */
  readonly commands?: readonly string[];
  /** What the app starts with when nothing specific is opened. */
  readonly defaultArgs: Args;
  readonly window: Partial<WindowFeatures> & { readonly size: Size };
  /** Opening it again goes to the window that is there already. */
  readonly isSingle?: boolean;
  /** Downloaded the first time the app is opened. */
  readonly load: () => Promise<AppModule<Args>>;
  readonly documents?: {
    readonly types: readonly DocumentType[];
    readonly toArgs: (path: FilePath) => Args;
  };
}

/** What the rest of the system needs to know about any app. */
export interface InstalledApp {
  readonly id: string;
  readonly name: string;
  readonly icon: IconName;
  readonly commands: readonly string[];
  readonly documentTypes: readonly DocumentType[];
  /** What it shows on any screen, when it is a screen saver. */
  readonly renderScreenSaver: (() => ReactNode) | null;
  /** `null` when it runs without a window, like a screen saver. */
  open(): WindowId | null;
  openDocument(path: FilePath): WindowId | null;
}

export interface App<Args> extends InstalledApp {
  launch(
    args: Args,
    overrides?: { readonly title?: string; readonly icon?: IconName },
  ): WindowId;
}

const defaultFeatures: WindowFeatures = {
  minSize: { width: 200, height: 120 },
  resizable: true,
  minimizable: true,
  maximizable: true,
};

interface AppContentProps<Args> extends AppProps<Args> {
  /** One download per window: a new promise on each render would never end. */
  readonly module: Promise<AppModule<Args>>;
}

function AppContent<Args>({ module, args }: AppContentProps<Args>) {
  const { default: Component } = use(module);
  return <Component args={args} />;
}

export const defineApp = <Args,>(
  definition: AppDefinition<Args>,
): App<Args> => {
  const { id, name, icon, defaultArgs, documents } = definition;
  const { size, ...features } = definition.window;

  let module: Promise<AppModule<Args>> | null = null;
  const loadOnce = () => {
    // After a failed download, the next launch tries again.
    module ??= retryable(definition.load(), () => {
      module = null;
    });
    return module;
  };

  const launch: App<Args>["launch"] = (args, overrides) => {
    const content = <AppContent module={loadOnce()} args={args} />;
    const running =
      definition.isSingle &&
      Object.values(useWindows.getState().windows).find(
        ({ appId }) => appId === id,
      );
    if (running) {
      windows.update(running.id, { content });
      windows.focus(running.id);
      return running.id;
    }
    return windows.open({
      appId: id,
      title: overrides?.title ?? name,
      icon: overrides?.icon ?? icon,
      size,
      features: { ...defaultFeatures, ...features },
      content,
    });
  };

  return {
    id,
    name,
    icon,
    commands: definition.commands ?? [],
    documentTypes: documents?.types ?? [],
    renderScreenSaver: null,
    launch,
    open: () => launch(defaultArgs),
    openDocument: (path) =>
      launch(documents ? documents.toArgs(path) : defaultArgs),
  };
};
