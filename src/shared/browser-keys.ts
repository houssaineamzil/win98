export type KeyPress = Pick<
  KeyboardEvent,
  | "key"
  | "code"
  | "ctrlKey"
  | "metaKey"
  | "altKey"
  | "shiftKey"
  | "getModifierState"
>;

interface Place {
  /** Whether someone is typing in a text field. */
  readonly isInText: boolean;
  /** Macs use Command, and type characters with Option. */
  readonly isMac: boolean;
}

/** The letter on the key, also with a Cyrillic or Greek keyboard. */
export const letterOf = ({
  key,
  code,
}: Pick<KeyPress, "key" | "code">): string | null => {
  if (/^[a-z]$/i.test(key)) return key.toLowerCase();
  // An accented letter was typed on purpose, for example with Option on a Mac.
  if (!/^[\p{sc=Cyrillic}\p{sc=Greek}\p{sc=Hebrew}\p{sc=Arabic}]$/u.test(key)) {
    return null;
  }
  return /^Key([A-Z])$/.exec(code)?.[1]?.toLowerCase() ?? null;
};

/** Undo, Redo, Cut, Copy and Paste: the browser does these for us. */
const EDITING = new Set(["c", "v", "x", "y", "z"]);
const FUNCTION_KEYS = new Set(["F1", "F3", "F5", "F6", "F7", "F10"]);
const ALT_KEYS = new Set(["ArrowLeft", "ArrowRight", "Home"]);
/** Firefox searches the page with these. */
const SEARCH_KEYS = new Set(["/", "'"]);

/**
 * Whether the browser would do something of its own, like saving the page.
 * With Shift, keys stay the browser's: Ctrl+Shift+R still reloads. So do zoom,
 * the tab numbers, and F11 and F12.
 */
export const isBrowserKey = (
  press: KeyPress,
  { isInText, isMac }: Place,
): boolean => {
  if (press.shiftKey || press.getModifierState("AltGraph")) return false;
  const isCommand = isMac ? press.metaKey : press.ctrlKey;
  if (press.ctrlKey || press.metaKey) {
    const letter = letterOf(press);
    if (!isCommand || press.altKey || !letter) return false;
    if (letter === "a") return !isInText;
    return !EDITING.has(letter);
  }
  if (press.altKey) {
    return !isMac && (ALT_KEYS.has(press.key) || letterOf(press) !== null);
  }
  return (
    FUNCTION_KEYS.has(press.key) || (!isInText && SEARCH_KEYS.has(press.key))
  );
};
