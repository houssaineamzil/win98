/** `digits` × 10^`exponent`, so that 0.1 + 0.2 is exactly 0.3. */
export interface Decimal {
  readonly digits: bigint;
  readonly exponent: number;
}

/** How many digits a number has, like in Windows 98. */
export const PRECISION = 32;
const LARGEST_EXPONENT = 9999;

export class CalculationError extends Error {
  override readonly name = "CalculationError";
}

const power10 = (exponent: number): bigint => 10n ** BigInt(exponent);
const absolute = (value: bigint): bigint => (value < 0n ? -value : value);
const lengthOf = (digits: bigint): number => absolute(digits).toString().length;

/** Divides, and rounds halves away from zero. */
const divideRounded = (value: bigint, by: bigint): bigint => {
  const half = absolute(by) / 2n;
  return value < 0n === by < 0n
    ? (absolute(value) + half) / absolute(by)
    : -((absolute(value) + half) / absolute(by));
};

/** Rounds to the precision and drops the zeros at the end. */
export const decimal = (digits: bigint, exponent = 0): Decimal => {
  if (digits === 0n) return zero;
  let kept = digits;
  let place = exponent;
  const extra = lengthOf(kept) - PRECISION;
  if (extra > 0) {
    kept = divideRounded(kept, power10(extra));
    place += extra;
  }
  while (kept % 10n === 0n) {
    kept /= 10n;
    place += 1;
  }
  const power = lengthOf(kept) + place - 1;
  if (power > LARGEST_EXPONENT) {
    throw new CalculationError("The result is too large.");
  }
  return power < -LARGEST_EXPONENT ? zero : { digits: kept, exponent: place };
};

export const zero: Decimal = { digits: 0n, exponent: 0 };
export const one: Decimal = { digits: 1n, exponent: 0 };

/** Reads text like `-12.5e+3`. Only for text we made ourselves. */
export const parseDecimal = (text: string): Decimal => {
  const [mantissa = "0", exponent = "0"] = text.toLowerCase().split("e");
  const [whole = "", fraction = ""] = mantissa.split(".");
  const digits = BigInt(`${whole.replace(/^[+-]/, "")}${fraction}` || "0");
  return decimal(
    mantissa.startsWith("-") ? -digits : digits,
    Number(exponent || "0") - fraction.length,
  );
};

/** The browser's own functions are right to about 15 digits. */
const TRUSTED_DIGITS = 15;

export const fromNumber = (value: number): Decimal => {
  if (Number.isNaN(value)) {
    throw new CalculationError("Invalid input for function.");
  }
  if (!Number.isFinite(value)) {
    throw new CalculationError("The result is too large.");
  }
  return parseDecimal(value.toPrecision(TRUSTED_DIGITS));
};

export const toNumber = ({ digits, exponent }: Decimal): number =>
  Number(`${digits}e${exponent}`);

export const negate = ({ digits, exponent }: Decimal): Decimal => ({
  digits: -digits,
  exponent,
});

export const isZero = ({ digits }: Decimal): boolean => digits === 0n;

export const add = (a: Decimal, b: Decimal): Decimal => {
  if (isZero(a)) return b;
  if (isZero(b)) return a;
  const [high, low] = a.exponent >= b.exponent ? [a, b] : [b, a];
  const gap = high.exponent - low.exponent;
  // Too far apart to change any digit that is kept.
  if (gap > PRECISION * 3) return high;
  return decimal(high.digits * power10(gap) + low.digits, low.exponent);
};

export const subtract = (a: Decimal, b: Decimal): Decimal => add(a, negate(b));

export const multiply = (a: Decimal, b: Decimal): Decimal =>
  decimal(a.digits * b.digits, a.exponent + b.exponent);

export const divide = (a: Decimal, b: Decimal): Decimal => {
  if (isZero(b)) throw new CalculationError("Cannot divide by zero.");
  const extra = PRECISION * 2;
  return decimal(
    divideRounded(a.digits * power10(extra), b.digits),
    a.exponent - b.exponent - extra,
  );
};

/** Drops what is behind the decimal point. */
export const toInteger = ({ digits, exponent }: Decimal): bigint =>
  exponent >= 0 ? digits * power10(exponent) : digits / power10(-exponent);

export const truncate = (value: Decimal): Decimal =>
  value.exponent >= 0 ? value : decimal(toInteger(value));

const squareRootOf = (value: bigint): bigint => {
  let root = power10(Math.ceil(lengthOf(value) / 2));
  for (;;) {
    const next = (root + value / root) / 2n;
    if (next >= root) return root;
    root = next;
  }
};

export const squareRoot = (value: Decimal): Decimal => {
  if (value.digits < 0n) {
    throw new CalculationError("Invalid input for function.");
  }
  if (isZero(value)) return zero;
  // The exponent must be even to be cut in half.
  const extra = PRECISION * 2 + (Math.abs(value.exponent) % 2);
  return decimal(
    squareRootOf(value.digits * power10(extra)),
    (value.exponent - extra) / 2,
  );
};

const LARGEST_EXACT_POWER = 100_000n;

export const raise = (base: Decimal, power: Decimal): Decimal => {
  if (isZero(power)) return one;
  if (isZero(base)) {
    if (power.digits < 0n) throw new CalculationError("Cannot divide by zero.");
    return zero;
  }
  const isWhole = power.exponent >= 0;
  if (!isWhole || absolute(toInteger(power)) > LARGEST_EXACT_POWER) {
    return fromNumber(toNumber(base) ** toNumber(power));
  }
  let left = absolute(toInteger(power));
  let factor = base;
  let result = one;
  while (left > 0n) {
    if (left % 2n === 1n) result = multiply(result, factor);
    left /= 2n;
    if (left > 0n) factor = multiply(factor, factor);
  }
  return power.digits < 0n ? divide(one, result) : result;
};

/** Larger ones don't fit any more. */
const LARGEST_FACTORIAL = 3248;

export const factorial = (value: Decimal): Decimal => {
  if (value.digits < 0n || value.exponent < 0) {
    throw new CalculationError("Invalid input for function.");
  }
  const count = toNumber(value);
  if (count > LARGEST_FACTORIAL) {
    throw new CalculationError("The result is too large.");
  }
  let result = one;
  for (let factor = 2; factor <= count; factor += 1) {
    result = multiply(result, decimal(BigInt(factor)));
  }
  return result;
};

/** Windows always shows the decimal point: `5.` */
export const formatDecimal = (value: Decimal, isScientific = false): string => {
  const sign = value.digits < 0n ? "-" : "";
  const digits = absolute(value.digits).toString();
  const point = digits.length + value.exponent;
  const decimals = Math.max(0, -value.exponent);
  if (!isScientific && point <= PRECISION && decimals <= PRECISION) {
    const padded = digits
      .padEnd(point, "0")
      .padStart(Math.max(point, decimals + 1), "0");
    const whole = padded.slice(0, padded.length - decimals);
    return `${sign}${whole}.${padded.slice(padded.length - decimals)}`;
  }
  const power = isZero(value) ? 0 : point - 1;
  const powerSign = power < 0 ? "-" : "+";
  return `${sign}${digits.slice(0, 1)}.${digits.slice(1)}e${powerSign}${Math.abs(power)}`;
};
