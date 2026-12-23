import type { ReactNode } from "react";
import type { Rect, Size } from "@/shared/geometry";
import type { IconName } from "@/shared/icon-name";
import type { Menu } from "@/shared/menu";
import type { FilePath } from "@/system/files";

export type WindowId = `window-${number}`;

/** Resolves to `false` to keep the window open. */
export type CloseGuard = () => Promise<boolean>;

export type OpenFiles = (paths: readonly FilePath[]) => void;

export interface WindowFeatures {
  readonly minSize: Size;
  readonly resizable: boolean;
  readonly minimizable: boolean;
  readonly maximizable: boolean;
  /** The program draws its own windows, anywhere on the desktop. */
  readonly isFrameless?: boolean;
  /** Has no button on the taskbar, like the Properties of something. */
  readonly isOffTaskbar?: boolean;
}

export interface WindowRecord {
  readonly id: WindowId;
  readonly appId: string;
  readonly title: string;
  readonly icon: IconName;
  /** Where the window sits when it isn't maximized. */
  readonly frame: Rect;
  /** For windows that are exactly as big as what is in them. */
  readonly contentSize: Size | null;
  readonly isMaximized: boolean;
  readonly isMinimized: boolean;
  readonly features: WindowFeatures;
  readonly content: ReactNode;
  readonly menus: readonly Menu[];
  /** The app shows the menus itself, in a bar that can be moved. */
  readonly drawsOwnMenus: boolean;
  readonly hasUnsavedChanges: boolean;
  readonly closeGuard: CloseGuard | null;
  /** Opens files that are dropped on it. `null` when it can't. */
  readonly openFiles: OpenFiles | null;
  /** How many dialogs are open on top of this window. */
  readonly dialogCount: number;
}

export type ArrangementKind = "Cascade" | "Tile" | "Minimize All";

/** How the windows were before they were all arranged at once. */
export interface Arrangement {
  readonly kind: ArrangementKind;
  readonly windows: WindowsState["windows"];
  readonly stack: readonly WindowId[];
}

export interface WindowsState {
  readonly windows: Readonly<Record<WindowId, WindowRecord>>;
  /** Bottom to top. The only source of truth for stacking and focus. */
  readonly stack: readonly WindowId[];
  /** Whether the desktop has the keyboard, and no window is active. */
  readonly isDesktopActive: boolean;
  /** The space windows can use: the screen without the taskbar. */
  readonly area: Size | null;
  /** The last arrangement, for as long as it can be undone. */
  readonly undoable: Arrangement | null;
}
