import type { Key, View } from "./engine";

const operators = new Map<string, Key>([
  ["+", { kind: "operator", operator: "add" }],
  ["-", { kind: "operator", operator: "subtract" }],
  ["*", { kind: "operator", operator: "multiply" }],
  ["/", { kind: "operator", operator: "divide" }],
]);

/** What each character does, on the keyboard and when pasting. */
const characters = new Map<string, Key>([
  ...operators,
  [".", { kind: "point" }],
  [",", { kind: "point" }],
  ["=", { kind: "equals" }],
  ["%", { kind: "percent" }],
  ["\b", { kind: "backspace" }],
  ["\u007f", { kind: "clearEntry" }],
  ["\u001b", { kind: "clear" }],
  ["r", { kind: "function", name: "reciprocal" }],
]);

const simpleCharacters = new Map<string, Key>([
  ...characters,
  ["@", { kind: "function", name: "squareRoot" }],
]);

const scientificCharacters = new Map<string, Key>([
  ...characters,
  ["@", { kind: "function", name: "square" }],
  ["%", { kind: "operator", operator: "modulo" }],
  ["&", { kind: "operator", operator: "and" }],
  ["|", { kind: "operator", operator: "or" }],
  ["^", { kind: "operator", operator: "xor" }],
  ["<", { kind: "operator", operator: "shift" }],
  ["y", { kind: "operator", operator: "power" }],
  ["~", { kind: "not" }],
  ["(", { kind: "open" }],
  [")", { kind: "close" }],
  ["#", { kind: "function", name: "cube" }],
  ["!", { kind: "function", name: "factorial" }],
  [";", { kind: "function", name: "integer" }],
  ["s", { kind: "function", name: "sin" }],
  ["o", { kind: "function", name: "cos" }],
  ["t", { kind: "function", name: "tan" }],
  ["n", { kind: "function", name: "ln" }],
  ["l", { kind: "function", name: "log" }],
  ["m", { kind: "function", name: "dms" }],
  ["p", { kind: "pi" }],
  ["x", { kind: "exponent" }],
  ["v", { kind: "notation" }],
  ["i", { kind: "inverse" }],
  ["h", { kind: "hyperbolic" }],
]);

/** What a character does, or `null` when it does nothing. */
export const keyFor = (character: string, view: View): Key | null => {
  if (/^[0-9a-f]$/i.test(character)) {
    return { kind: "digit", digit: character.toUpperCase() };
  }
  const table = view === "standard" ? simpleCharacters : scientificCharacters;
  return table.get(character.toLowerCase()) ?? null;
};

export const keysIn = (text: string, view: View): readonly Key[] =>
  [...text].flatMap((character) => keyFor(character, view) ?? []);

/** Keys that aren't characters. */
const namedKeys = new Map([
  ["Enter", "="],
  ["Backspace", "\b"],
  ["Delete", "\u007f"],
  ["Escape", "\u001b"],
]);

const memoryKeys = new Map<string, Key>([
  ["l", { kind: "memoryClear" }],
  ["r", { kind: "memoryRecall" }],
  ["m", { kind: "memoryStore" }],
  ["p", { kind: "memoryAdd" }],
]);

type KeyPress = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey">;

export const keyForPress = (press: KeyPress, view: View): Key | null => {
  if (press.altKey || press.metaKey) return null;
  if (press.ctrlKey) return memoryKeys.get(press.key.toLowerCase()) ?? null;
  if (press.key === "F9") return { kind: "sign" };
  return keyFor(namedKeys.get(press.key) ?? press.key, view);
};
