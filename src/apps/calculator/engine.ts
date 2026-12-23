import {
  add,
  CalculationError,
  type Decimal,
  decimal,
  divide,
  formatDecimal,
  isZero,
  multiply,
  negate,
  one,
  PRECISION,
  parseDecimal,
  raise,
  subtract,
  toInteger,
  truncate,
  zero,
} from "./decimal";
import {
  type Angle,
  type FunctionName,
  functions,
  pi,
  type StatisticName,
  statistics,
} from "./functions";

export type Base = 2 | 8 | 10 | 16;
/** Qword, Dword, Word and Byte. */
export type WordSize = 64 | 32 | 16 | 8;
export type View = "standard" | "scientific";

export type Operator =
  | "add"
  | "subtract"
  | "multiply"
  | "divide"
  | "modulo"
  | "power"
  | "and"
  | "or"
  | "xor"
  | "shift";

export type Key =
  | { readonly kind: "digit"; readonly digit: string }
  | { readonly kind: "operator"; readonly operator: Operator }
  | { readonly kind: "function"; readonly name: FunctionName }
  | { readonly kind: "statistic"; readonly name: StatisticName }
  | {
      readonly kind:
        | "point"
        | "sign"
        | "exponent"
        | "backspace"
        | "clearEntry"
        | "clear"
        | "equals"
        | "percent"
        | "not"
        | "pi"
        | "open"
        | "close"
        | "memoryClear"
        | "memoryRecall"
        | "memoryStore"
        | "memoryAdd"
        | "notation"
        | "inverse"
        | "hyperbolic"
        | "addData";
    };

interface Pending {
  readonly value: Decimal;
  readonly operator: Operator;
  /** A root instead of a power, or a shift to the right. */
  readonly isInverse: boolean;
}

export interface Calculator {
  readonly view: View;
  readonly base: Base;
  readonly wordSize: WordSize;
  readonly angle: Angle;
  /** What is being typed, or `null` when a result is shown. */
  readonly entry: string | null;
  readonly value: Decimal;
  /** Waiting for their second number. One list for each open parenthesis. */
  readonly pending: readonly (readonly Pending[])[];
  /** An operator was just pressed: another one replaces it. */
  readonly isAfterOperator: boolean;
  /** What `=` does when it is pressed again. */
  readonly repeat: Pending | null;
  readonly memory: Decimal;
  readonly error: string | null;
  readonly isInverse: boolean;
  readonly isHyperbolic: boolean;
  readonly isExponential: boolean;
  readonly data: readonly Decimal[];
}

export const newCalculator: Calculator = {
  view: "standard",
  base: 10,
  wordSize: 64,
  angle: "degrees",
  entry: null,
  value: zero,
  pending: [[]],
  isAfterOperator: false,
  repeat: null,
  memory: zero,
  error: null,
  isInverse: false,
  isHyperbolic: false,
  isExponential: false,
  data: [],
};

/** Windows allows 25. */
const MOST_PARENTHESES = 25;
const MOST_DATA = 1000;

const priorities: Readonly<Record<Operator, number>> = {
  or: 1,
  xor: 2,
  and: 3,
  add: 4,
  subtract: 4,
  multiply: 5,
  divide: 5,
  modulo: 5,
  shift: 5,
  power: 6,
};

/** Other bases than 10 only have whole numbers of a limited size. */
const toWord = (
  value: Decimal,
  { base, wordSize }: Pick<Calculator, "base" | "wordSize">,
): Decimal =>
  base === 10 ? value : decimal(BigInt.asUintN(wordSize, toInteger(value)));

const onIntegers =
  (work: (a: bigint, b: bigint) => bigint) =>
  (a: Decimal, b: Decimal): Decimal =>
    decimal(work(toInteger(a), toInteger(b)));

const LARGEST_SHIFT = 1024;

const shift = (a: Decimal, b: Decimal, isRight: boolean): Decimal => {
  const places = toInteger(b);
  if (places < 0n || places > LARGEST_SHIFT) {
    throw new CalculationError("Invalid input for function.");
  }
  const value = toInteger(a);
  return decimal(isRight ? value >> places : value << places);
};

const operate = (
  { value: a, operator, isInverse }: Pending,
  b: Decimal,
): Decimal => {
  switch (operator) {
    case "add":
      return add(a, b);
    case "subtract":
      return subtract(a, b);
    case "multiply":
      return multiply(a, b);
    case "divide":
      return divide(a, b);
    case "modulo":
      return subtract(a, multiply(truncate(divide(a, b)), b));
    case "power":
      return raise(a, isInverse ? divide(one, b) : b);
    case "and":
      return onIntegers((x, y) => x & y)(a, b);
    case "or":
      return onIntegers((x, y) => x | y)(a, b);
    case "xor":
      return onIntegers((x, y) => x ^ y)(a, b);
    case "shift":
      return shift(a, b, isInverse);
  }
};

/** Works through what is waiting, down to the given priority. */
const settle = (
  calculator: Calculator,
  waiting: readonly Pending[],
  lowest: number,
): { readonly value: Decimal; readonly waiting: readonly Pending[] } => {
  let { value } = calculator;
  const left = [...waiting];
  for (let last = left.at(-1); last; last = left.at(-1)) {
    // The simple view works from left to right, without priorities.
    const isDue =
      calculator.view === "standard" || priorities[last.operator] >= lowest;
    if (!isDue) break;
    value = toWord(operate(last, value), calculator);
    left.pop();
  }
  return { value, waiting: left };
};

const showing = (calculator: Calculator, value: Decimal): Calculator => ({
  ...calculator,
  value: toWord(value, calculator),
  entry: null,
  isAfterOperator: false,
});

const typing = (calculator: Calculator, entry: string): Calculator => {
  const { base } = calculator;
  const value =
    base === 10
      ? parseDecimal(entry)
      : decimal(
          [...entry].reduce(
            (total, digit) =>
              total * BigInt(base) + BigInt(Number.parseInt(digit, base)),
            0n,
          ),
        );
  return { ...calculator, entry, value, isAfterOperator: false };
};

const isAllowedDigit = (digit: string, base: Base): boolean =>
  !Number.isNaN(Number.parseInt(digit, base));

const typeDigit = (calculator: Calculator, digit: string): Calculator => {
  const { base, entry, wordSize } = calculator;
  if (!isAllowedDigit(digit, base)) return calculator;
  if (entry?.includes("e")) {
    const [mantissa = "", exponent = ""] = entry.split("e");
    const sign = exponent.slice(0, 1);
    // Like a car's counter: the first digit falls out.
    const digits = `${exponent.slice(1)}${digit}`.slice(-4);
    return typing(calculator, `${mantissa}e${sign}${digits}`);
  }
  const next = entry === null || entry === "0" ? digit : `${entry}${digit}`;
  if (base === 10) {
    const size = next.replace(/[-.]/g, "").length;
    return size > PRECISION ? calculator : typing(calculator, next);
  }
  const typed = typing(calculator, next);
  return toInteger(typed.value) >= 1n << BigInt(wordSize) ? calculator : typed;
};

const backspace = (calculator: Calculator): Calculator => {
  const { entry } = calculator;
  if (entry === null) return calculator;
  if (/e[+-]0?$/.test(entry)) {
    return typing(calculator, entry.slice(0, entry.indexOf("e")));
  }
  const shorter = entry.slice(0, -1);
  if (/e[+-]$/.test(shorter)) return typing(calculator, `${shorter}0`);
  return typing(calculator, /\d|[A-F]/.test(shorter) ? shorter : "0");
};

const changeSign = (calculator: Calculator): Calculator => {
  const { base, entry, value } = calculator;
  if (base !== 10 || entry === null) return showing(calculator, negate(value));
  if (entry.includes("e")) {
    const swapped = entry.replace(/e([+-])/, (_, sign: string) =>
      sign === "+" ? "e-" : "e+",
    );
    return typing(calculator, swapped);
  }
  if (isZero(value)) return calculator;
  return typing(
    calculator,
    entry.startsWith("-") ? entry.slice(1) : `-${entry}`,
  );
};

const chooseOperator = (
  calculator: Calculator,
  operator: Operator,
): Calculator => {
  const { isInverse } = calculator;
  const levels = calculator.pending.slice(0, -1);
  const current = calculator.pending.at(-1) ?? [];
  const kept = calculator.isAfterOperator ? current.slice(0, -1) : current;
  const start = calculator.isAfterOperator
    ? { ...calculator, value: current.at(-1)?.value ?? calculator.value }
    : calculator;
  const { value, waiting } = settle(start, kept, priorities[operator]);
  return {
    ...showing(calculator, value),
    pending: [...levels, [...waiting, { value, operator, isInverse }]],
    isInverse: false,
    isAfterOperator: true,
    repeat: null,
  };
};

const closeParenthesis = (calculator: Calculator): Calculator => {
  const { pending } = calculator;
  if (pending.length < 2) return calculator;
  const { value } = settle(calculator, pending.at(-1) ?? [], 0);
  return { ...showing(calculator, value), pending: pending.slice(0, -1) };
};

const calculate = (calculator: Calculator): Calculator => {
  const { pending, repeat, value } = calculator;
  const isIdle = pending.every((level) => level.length === 0);
  if (isIdle && pending.length === 1) {
    if (!repeat) return showing(calculator, value);
    const again = operate({ ...repeat, value }, repeat.value);
    return showing(calculator, again);
  }
  const last = pending.at(-1)?.at(-1);
  let result = calculator;
  while (result.pending.length > 1) result = closeParenthesis(result);
  const settled = settle(result, result.pending[0] ?? [], 0);
  return {
    ...showing(calculator, settled.value),
    pending: [[]],
    repeat: last ? { ...last, value } : null,
  };
};

const isStillWaiting = ({ pending }: Calculator) => pending.at(-1)?.at(-1);

const run = (calculator: Calculator, key: Key): Calculator => {
  const { base, entry, value, memory, isInverse, isHyperbolic, angle, data } =
    calculator;
  switch (key.kind) {
    case "digit":
      return typeDigit(calculator, key.digit);
    case "point":
      if (base !== 10 || entry?.includes(".") || entry?.includes("e")) {
        return calculator;
      }
      return typing(calculator, `${entry ?? "0"}.`);
    case "sign":
      return changeSign(calculator);
    case "exponent":
      if (base !== 10 || entry?.includes("e")) return calculator;
      return typing(
        calculator,
        `${entry ?? "0"}${entry?.includes(".") ? "" : "."}e+0`,
      );
    case "backspace":
      return backspace(calculator);
    case "clearEntry":
      return showing(calculator, zero);
    case "operator":
      return chooseOperator(calculator, key.operator);
    case "function":
      return showing(
        { ...calculator, isInverse: false, isHyperbolic: false },
        functions[key.name](value, { angle, isInverse, isHyperbolic }),
      );
    case "statistic":
      if (data.length === 0) return calculator;
      return showing(
        { ...calculator, isInverse: false },
        statistics[key.name](data, isInverse),
      );
    case "addData":
      if (data.length >= MOST_DATA) return calculator;
      return { ...showing(calculator, value), data: [...data, value] };
    case "percent": {
      const of = isStillWaiting(calculator)?.value ?? zero;
      return showing(calculator, divide(multiply(of, value), decimal(100n)));
    }
    case "not":
      return showing(
        calculator,
        base === 10 ? decimal(~toInteger(value)) : decimal(~toInteger(value)),
      );
    case "pi":
      return showing(
        { ...calculator, isInverse: false },
        isInverse ? multiply(pi, decimal(2n)) : pi,
      );
    case "equals":
      return calculate(calculator);
    case "open":
      if (calculator.pending.length > MOST_PARENTHESES) return calculator;
      return {
        ...showing(calculator, zero),
        pending: [...calculator.pending, []],
      };
    case "close":
      return closeParenthesis(calculator);
    case "memoryClear":
      return { ...calculator, memory: zero };
    case "memoryRecall":
      return showing(calculator, memory);
    case "memoryStore":
      return { ...showing(calculator, value), memory: value };
    case "memoryAdd":
      return { ...showing(calculator, value), memory: add(memory, value) };
    case "notation":
      return {
        ...showing(calculator, value),
        isExponential: !calculator.isExponential,
      };
    case "inverse":
      return { ...calculator, isInverse: !isInverse };
    case "hyperbolic":
      return { ...calculator, isHyperbolic: !isHyperbolic };
    case "clear":
      return calculator;
  }
};

/** What the calculator is after pressing a key. */
export const press = (calculator: Calculator, key: Key): Calculator => {
  if (key.kind === "clear") {
    const { entry, value, pending, repeat, isAfterOperator, error } =
      newCalculator;
    return {
      ...calculator,
      ...{ entry, value, pending, repeat, isAfterOperator, error },
    };
  }
  // Only clearing helps after a mistake.
  if (calculator.error) return calculator;
  try {
    return run(calculator, key);
  } catch (problem) {
    if (!(problem instanceof CalculationError)) throw problem;
    return { ...calculator, entry: null, error: problem.message };
  }
};

const LONGEST_NUMBER = 100;

/** Takes over a number that was copied, or `null` when it isn't one. */
export const enterNumber = (
  calculator: Calculator,
  text: string,
): Calculator | null => {
  const number = text.trim().replaceAll(",", "");
  const isNumber =
    number.length <= LONGEST_NUMBER &&
    /^-?(\d+\.?\d*|\.\d+)(e[+-]?\d{1,4})?$/i.test(number);
  if (!isNumber || calculator.base !== 10 || calculator.error) return null;
  try {
    return showing(calculator, parseDecimal(number));
  } catch {
    return null;
  }
};

type Setting = Partial<Pick<Calculator, "base" | "wordSize" | "angle">>;

export const configure = (
  calculator: Calculator,
  setting: Setting,
): Calculator => {
  const next = { ...calculator, ...setting };
  // Leaving out what doesn't fit, but keeping the sum that was started.
  return { ...next, value: toWord(calculator.value, next), entry: null };
};

/** Starts over, with the memory kept. */
export const changeView = ({ memory }: Calculator, view: View): Calculator => ({
  ...newCalculator,
  view,
  memory,
});

export const displayOf = (calculator: Calculator): string => {
  const { base, entry, error, isExponential, value, wordSize } = calculator;
  if (error) return error;
  if (base !== 10) {
    return BigInt.asUintN(wordSize, toInteger(value))
      .toString(base)
      .toUpperCase();
  }
  if (entry === null) return formatDecimal(value, isExponential);
  return entry.includes(".") || entry.includes("e") ? entry : `${entry}.`;
};
