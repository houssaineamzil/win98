/**
 * What JS Paint and Windows say to each other. JS Paint is plain JavaScript in
 * its own page, and tools/jspaint/page/src/connect.js is its side of this.
 */
import type { FilePath } from "@/system/files";

export interface PaintFormat {
  readonly formatID: string;
  readonly name: string;
  readonly extensions: readonly string[];
}

export interface PaintMenuItem {
  readonly label: string;
  readonly shortcutLabel?: string;
  readonly description?: string;
  readonly enabled?: boolean | (() => boolean);
  readonly action?: () => void;
  readonly checkbox?: {
    readonly check?: () => boolean;
    readonly toggle: () => void;
  };
  readonly submenu?: readonly PaintMenuEntry[];
}

export type PaintMenuEntry = PaintMenuItem | "MENU_DIVIDER";

export type PaintMenus = Readonly<Record<string, readonly PaintMenuEntry[]>>;

/** What Windows can ask of JS Paint. */
export interface PaintPage {
  readonly menus: PaintMenus;
  /** Shows text in the status bar, or the usual text for `null`. */
  describe(text: string | null): void;
  /** Resolves to `false` when nothing was saved. */
  save(): Promise<boolean>;
  /** Asks first when the picture has changes. */
  open(file: PaintFile): void;
}

export interface PaintFile {
  readonly path: FilePath;
  readonly name: string;
  /** The kind of picture, or empty when the name doesn't say. */
  readonly type: string;
  readonly bytes: Uint8Array<ArrayBuffer>;
}

export interface PaintMessage {
  readonly message: string;
  readonly icon?: string;
  readonly buttons?: readonly {
    readonly label: string;
    readonly value: string;
  }[];
}

export interface PaintSaveRequest {
  readonly formats: readonly PaintFormat[];
  readonly name: string;
  readonly path: FilePath | null;
  readonly formatId: string;
}

/** What JS Paint can ask of Windows. */
export interface PaintHost {
  readonly initialPath: FilePath | null;
  onReady(page: PaintPage): void;
  onDocumentChange(document: PaintDocument): void;
  /** Returns `null` when JS Paint has to show the message itself. */
  showMessage(message: PaintMessage): Promise<string> | null;
  chooseFileToOpen(formats: readonly PaintFormat[]): Promise<PaintFile | null>;
  chooseFileToSave(request: PaintSaveRequest): Promise<{
    readonly path: FilePath;
    readonly formatId: string;
  } | null>;
  readFile(path: FilePath): Promise<PaintFile | null>;
  writeFile(
    path: FilePath,
    content: ArrayBuffer,
  ): Promise<Pick<PaintFile, "path" | "name"> | null>;
  setWallpaper(image: string, style: "center" | "tile"): void;
}

export interface PaintDocument {
  readonly name: string;
  readonly isEdited: boolean;
}

declare global {
  interface HTMLIFrameElement {
    /** Where JS Paint looks for Windows. */
    paintHost?: PaintHost;
  }
}
