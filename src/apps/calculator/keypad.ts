import type { Base, Key } from "./engine";

export type Color = "red" | "blue" | "purple";

export interface KeypadButton {
  readonly label: string;
  /** For labels that are only signs. */
  readonly name?: string;
  readonly color: Color;
  readonly key: Key | "statistics";
  /** The place in the grid, from 1. */
  readonly column: number;
  readonly row: number;
}

const button = (
  column: number,
  row: number,
  color: Color,
  label: string,
  key: KeypadButton["key"],
  name?: string,
): KeypadButton => ({ column, row, color, label, key, ...(name && { name }) });

const digits = (first: number): readonly KeypadButton[] => [
  button(first, 4, "blue", "0", { kind: "digit", digit: "0" }),
  ...Array.from({ length: 9 }, (_, index) =>
    button(
      first + (index % 3),
      3 - Math.floor(index / 3),
      "blue",
      `${index + 1}`,
      { kind: "digit", digit: `${index + 1}` },
    ),
  ),
];

const common = (first: number): readonly KeypadButton[] => [
  ...digits(first),
  button(first + 1, 4, "blue", "+/-", { kind: "sign" }, "Negate"),
  button(first + 2, 4, "blue", ".", { kind: "point" }, "Decimal point"),
  button(first + 3, 1, "red", "/", operator("divide"), "Divide"),
  button(first + 3, 2, "red", "*", operator("multiply"), "Multiply"),
  button(first + 3, 3, "red", "-", operator("subtract"), "Subtract"),
  button(first + 3, 4, "red", "+", operator("add"), "Add"),
];

function operator(name: Extract<Key, { kind: "operator" }>["operator"]): Key {
  return { kind: "operator", operator: name };
}

const memory = (column: number): readonly KeypadButton[] => [
  button(column, 1, "red", "MC", { kind: "memoryClear" }),
  button(column, 2, "red", "MR", { kind: "memoryRecall" }),
  button(column, 3, "red", "MS", { kind: "memoryStore" }),
  button(column, 4, "red", "M+", { kind: "memoryAdd" }),
];

const calculate = (
  label: string,
  name: Extract<Key, { kind: "function" }>["name"],
): readonly [string, Key] => [label, { kind: "function", name }];

/** Column 2 is the space beside the memory buttons. */
export const standardButtons: readonly KeypadButton[] = [
  ...memory(1),
  ...common(3),
  button(7, 1, "blue", ...calculate("sqrt", "squareRoot")),
  button(7, 2, "blue", "%", { kind: "percent" }, "Percent"),
  button(7, 3, "blue", ...calculate("1/x", "reciprocal")),
  button(7, 4, "red", "=", { kind: "equals" }, "Equals"),
];

/** Columns 2, 6 and 8 are spaces. */
export const scientificButtons: readonly KeypadButton[] = [
  button(1, 1, "blue", "Sta", "statistics"),
  button(1, 2, "blue", "Ave", { kind: "statistic", name: "average" }),
  button(1, 3, "blue", "Sum", { kind: "statistic", name: "sum" }),
  button(1, 4, "blue", "s", { kind: "statistic", name: "deviation" }),
  button(1, 5, "blue", "Dat", { kind: "addData" }),
  button(3, 1, "purple", "F-E", { kind: "notation" }),
  button(4, 1, "purple", "(", { kind: "open" }, "Open parenthesis"),
  button(5, 1, "purple", ")", { kind: "close" }, "Close parenthesis"),
  button(3, 2, "purple", ...calculate("dms", "dms")),
  button(4, 2, "purple", "Exp", { kind: "exponent" }),
  button(5, 2, "purple", ...calculate("ln", "ln")),
  button(3, 3, "purple", ...calculate("sin", "sin")),
  button(4, 3, "purple", "x^y", operator("power")),
  button(5, 3, "purple", ...calculate("log", "log")),
  button(3, 4, "purple", ...calculate("cos", "cos")),
  button(4, 4, "purple", ...calculate("x^3", "cube")),
  button(5, 4, "purple", ...calculate("n!", "factorial")),
  button(3, 5, "purple", ...calculate("tan", "tan")),
  button(4, 5, "purple", ...calculate("x^2", "square")),
  button(5, 5, "purple", ...calculate("1/x", "reciprocal")),
  ...memory(7),
  button(7, 5, "blue", "PI", { kind: "pi" }),
  ...common(9),
  button(13, 1, "red", "Mod", operator("modulo")),
  button(13, 2, "red", "Or", operator("or")),
  button(13, 3, "red", "Lsh", operator("shift")),
  button(13, 4, "red", "=", { kind: "equals" }, "Equals"),
  button(14, 1, "red", "And", operator("and")),
  button(14, 2, "red", "Xor", operator("xor")),
  button(14, 3, "red", "Not", { kind: "not" }),
  button(14, 4, "red", ...calculate("Int", "integer")),
  ...[..."ABCDEF"].map((digit, index) =>
    button(9 + index, 5, "blue", digit, { kind: "digit", digit }),
  ),
];

/** Some keys only make sense for decimal numbers, or with data. */
export const isUsable = (
  key: KeypadButton["key"],
  base: Base,
  hasData: boolean,
): boolean => {
  if (key === "statistics") return true;
  switch (key.kind) {
    case "digit":
      return !Number.isNaN(Number.parseInt(key.digit, base));
    case "point":
    case "exponent":
    case "pi":
    case "notation":
      return base === 10;
    case "function":
      return base === 10 || !["sin", "cos", "tan", "dms"].includes(key.name);
    case "statistic":
      return hasData;
    default:
      return true;
  }
};
