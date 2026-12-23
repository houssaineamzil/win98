/** What `tools/pinball/page/page.js` and this program know of each other. */

export type PinballKey = "F2" | "F3" | "F5" | "F6" | "F8";
/** Where to click in the game's own menus, one after the other. */
export type MenuPath = readonly (readonly [x: number, y: number])[];

export interface PinballGame {
  readonly press: (key: PinballKey) => Promise<void>;
  readonly choose: (path: MenuPath) => Promise<void>;
  readonly focus: () => void;
}

export interface PinballHost {
  /** Options and high scores of the last time. */
  readonly settings: string;
  readonly onReady: (game: PinballGame) => void;
  readonly onFail: () => void;
  readonly onSettings: (settings: string) => void;
}

declare global {
  interface HTMLIFrameElement {
    /** Where the Pinball page looks for Windows. */
    pinballHost?: PinballHost;
  }
}
