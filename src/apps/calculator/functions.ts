import {
  add,
  CalculationError,
  type Decimal,
  decimal,
  divide,
  factorial,
  fromNumber,
  multiply,
  negate,
  one,
  parseDecimal,
  raise,
  squareRoot,
  subtract,
  toNumber,
  truncate,
} from "./decimal";

export type Angle = "degrees" | "radians" | "gradients";

export type FunctionName =
  | "sin"
  | "cos"
  | "tan"
  | "ln"
  | "log"
  | "square"
  | "cube"
  | "factorial"
  | "reciprocal"
  | "squareRoot"
  | "integer"
  | "dms";

export interface FunctionOptions {
  readonly angle: Angle;
  /** Does the opposite, like the arc sine. */
  readonly isInverse: boolean;
  readonly isHyperbolic: boolean;
}

export const pi = parseDecimal("3.1415926535897932384626433832795");
const halfTurns = { degrees: 180, radians: Math.PI, gradients: 200 } as const;

/** Smaller results are only rounding: the sine of 180 degrees is 0. */
const NOTHING = 1e-15;
const cleaned = (value: number) => (Math.abs(value) < NOTHING ? 0 : value);

type Trigonometric = "sin" | "cos" | "tan";

const straight = {
  sin: Math.sin,
  cos: Math.cos,
  tan: (radians: number) => {
    if (cleaned(Math.cos(radians)) === 0) {
      throw new CalculationError("Invalid input for function.");
    }
    return Math.tan(radians);
  },
} as const;
const inverse = { sin: Math.asin, cos: Math.acos, tan: Math.atan } as const;
const hyperbolic = { sin: Math.sinh, cos: Math.cosh, tan: Math.tanh } as const;
const inverseHyperbolic = {
  sin: Math.asinh,
  cos: Math.acosh,
  tan: Math.atanh,
} as const;

const trigonometric =
  (name: Trigonometric) =>
  (value: Decimal, options: FunctionOptions): Decimal => {
    const input = toNumber(value);
    if (options.isHyperbolic) {
      const table = options.isInverse ? inverseHyperbolic : hyperbolic;
      return fromNumber(table[name](input));
    }
    const halfTurn = halfTurns[options.angle];
    if (options.isInverse) {
      return fromNumber((inverse[name](input) * halfTurn) / Math.PI);
    }
    // Whole turns first: they would cost precision.
    const angle = input % (halfTurn * 2);
    return fromNumber(cleaned(straight[name]((angle / halfTurn) * Math.PI)));
  };

const logarithm =
  (calculate: (value: number) => number, base: Decimal) =>
  (value: Decimal, { isInverse }: FunctionOptions): Decimal => {
    if (isInverse) return raise(base, value);
    if (value.digits <= 0n) {
      throw new CalculationError("Invalid input for function.");
    }
    return fromNumber(calculate(toNumber(value)));
  };

const e = parseDecimal("2.7182818284590452353602874713527");
const three = decimal(3n);
const sixty = decimal(60n);
const hundred = decimal(100n);

/** 1.5 hours are 1.30: one hour and 30 minutes. */
const toMinutesAndSeconds = (value: Decimal): Decimal => {
  const whole = truncate(value);
  const minutes = multiply(subtract(value, whole), sixty);
  const wholeMinutes = truncate(minutes);
  const seconds = multiply(subtract(minutes, wholeMinutes), sixty);
  return add(
    whole,
    divide(add(wholeMinutes, divide(seconds, hundred)), hundred),
  );
};

const fromMinutesAndSeconds = (value: Decimal): Decimal => {
  const whole = truncate(value);
  const minutes = multiply(subtract(value, whole), hundred);
  const wholeMinutes = truncate(minutes);
  const seconds = multiply(subtract(minutes, wholeMinutes), hundred);
  return add(whole, divide(add(wholeMinutes, divide(seconds, sixty)), sixty));
};

const cubeRoot = (value: Decimal): Decimal =>
  fromNumber(Math.cbrt(toNumber(value)));

export const functions: Readonly<
  Record<FunctionName, (value: Decimal, options: FunctionOptions) => Decimal>
> = {
  sin: trigonometric("sin"),
  cos: trigonometric("cos"),
  tan: trigonometric("tan"),
  ln: logarithm(Math.log, e),
  log: logarithm(Math.log10, decimal(10n)),
  square: (value, { isInverse }) =>
    isInverse ? squareRoot(value) : multiply(value, value),
  cube: (value, { isInverse }) =>
    isInverse ? cubeRoot(value) : raise(value, three),
  factorial,
  reciprocal: (value) => divide(one, value),
  squareRoot,
  integer: (value, { isInverse }) =>
    isInverse ? subtract(value, truncate(value)) : truncate(value),
  dms: (value, { isInverse }) =>
    isInverse ? fromMinutesAndSeconds(value) : toMinutesAndSeconds(value),
};

export type StatisticName = "average" | "sum" | "deviation";

export const statistics: Readonly<
  Record<
    StatisticName,
    (data: readonly Decimal[], isInverse: boolean) => Decimal
  >
> = {
  /** Inverse: of the squares. */
  sum: (data, isInverse) =>
    data
      .map((value) => (isInverse ? multiply(value, value) : value))
      .reduce(add, decimal(0n)),
  average: (data, isInverse) =>
    divide(statistics.sum(data, isInverse), decimal(BigInt(data.length))),
  /** Inverse: of the whole population, not a sample. */
  deviation: (data, isInverse) => {
    const mean = negate(statistics.average(data, false));
    const differences = data.map((value) => add(value, mean));
    const count = data.length - (isInverse ? 0 : 1);
    return squareRoot(
      divide(statistics.sum(differences, true), decimal(BigInt(count))),
    );
  },
};
