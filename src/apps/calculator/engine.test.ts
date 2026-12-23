import { describe, expect, it } from "vitest";
import {
  type Calculator,
  changeView,
  configure,
  displayOf,
  enterNumber,
  newCalculator,
  press,
} from "./engine";
import { keysIn } from "./keys";

const type = (calculator: Calculator, keys: string): Calculator =>
  keysIn(keys, calculator.view).reduce(press, calculator);

const simple = (keys: string) => displayOf(type(newCalculator, keys));
const scientific = changeView(newCalculator, "scientific");
const smart = (keys: string) => displayOf(type(scientific, keys));

describe("the simple calculator", () => {
  it.each([
    ["", "0."],
    ["007", "7."],
    ["1.5.2", "1.52"],
    ["0.1+0.2=", "0.3"],
    // From left to right, without priorities.
    ["2+3*4=", "20."],
    ["5+-*2=", "10."],
    ["5+=", "10."],
    ["2*3===", "54."],
    ["200+10%", "20."],
    ["200+10%=", "220."],
    ["1/3=", "0.33333333333333333333333333333333"],
    ["1/3*3=", "0.99999999999999999999999999999999"],
    ["2@", "1.4142135623730950488016887242097"],
    ["8r", "0.125"],
    ["12\b", "1."],
    ["1\b\b", "0."],
    ["5+3\u007f4=", "9."],
    [
      "12345678901234567890*98765432109876543210=",
      "1.2193263113702179522374638011113e+39",
    ],
  ])("%s shows %s", (keys, display) => {
    expect(simple(keys)).toBe(display);
  });

  it("stays stopped after a mistake until it is cleared", () => {
    expect(simple("5/0=")).toBe("Cannot divide by zero.");
    expect(simple("5/0=7+1=")).toBe("Cannot divide by zero.");
    expect(simple("5/0=\u001b7+1=")).toBe("8.");
    expect(simple("1-2=@")).toBe("Invalid input for function.");
  });

  it("types at most 32 digits", () => {
    expect(simple("9".repeat(40))).toBe(`${"9".repeat(32)}.`);
  });

  it("changes the sign, and remembers a number", () => {
    const start = type(newCalculator, "5");
    const stored = press(press(start, { kind: "sign" }), {
      kind: "memoryStore",
    });
    expect(displayOf(stored)).toBe("-5.");
    const added = press(type(stored, "3"), { kind: "memoryAdd" });
    const cleared = type(added, "\u001b");
    expect(displayOf(press(cleared, { kind: "memoryRecall" }))).toBe("-2.");
  });
});

describe("pasting", () => {
  it("takes whole numbers, and refuses other text", () => {
    const paste = (text: string) => {
      const pasted = enterNumber(newCalculator, text);
      return pasted && displayOf(pasted);
    };
    expect(paste(" -1,234.50\n")).toBe("-1234.5");
    expect(paste("1.5E+40")).toBe("1.5e+40");
    expect(paste("1+1")).toBeNull();
    expect(paste("9e9999")).toBe("9.e+9999");
    expect(paste("99e9999")).toBeNull();
    expect(paste("1".repeat(1_000_000))).toBeNull();
  });
});

describe("the scientific calculator", () => {
  it.each([
    ["2+3*4=", "14."],
    ["(2+3)*4=", "20."],
    ["2*(3+4", "4."],
    ["2*(3+4=", "14."],
    ["2y10=", "1024."],
    ["2*3y2+1=", "19."],
    ["8iy3=", "2."],
    ["17%5=", "2."],
    ["1-8=%3=", "-1."],
    ["30s", "0.5"],
    ["180s", "0."],
    ["90o", "0."],
    ["90t", "Invalid input for function."],
    ["0.5is", "30."],
    ["100l", "2."],
    ["2il", "100."],
    ["1n", "0."],
    ["20!", "2432902008176640000."],
    ["9999!", "The result is too large."],
    ["3#", "27."],
    ["1.5m", "1.3"],
    ["1.3im", "1.5"],
    ["7.25;", "7."],
    ["7.25i;", "0.25"],
    ["1x3+2=", "1002."],
    ["12v", "1.2e+1"],
    ["p", "3.1415926535897932384626433832795"],
    ["6&3=", "2."],
    ["6|3=", "7."],
    ["6^3=", "5."],
    ["1<10=", "1024."],
    ["1024i<3=", "128."],
    ["5~", "-6."],
  ])("%s shows %s", (keys, display) => {
    expect(smart(keys)).toBe(display);
  });

  it("knows other angles", () => {
    const radians = configure(scientific, { angle: "radians" });
    expect(displayOf(type(radians, "ps"))).toBe("0.");
    const gradients = configure(scientific, { angle: "gradients" });
    expect(displayOf(type(gradients, "100s"))).toBe("1.");
  });

  it("counts in other bases, with a limited size", () => {
    const hex = configure(type(scientific, "255.9"), { base: 16 });
    expect(displayOf(hex)).toBe("FF");
    expect(displayOf(type(hex, "+1="))).toBe("100");
    expect(displayOf(configure(type(hex, "+1="), { wordSize: 8 }))).toBe("0");
    expect(displayOf(type(hex, "\u001bab/2="))).toBe("55");

    const byte = configure(hex, { wordSize: 8 });
    expect(displayOf(type(byte, "~"))).toBe("0");
    expect(displayOf(type(byte, "\u001b0-1="))).toBe("FF");
    expect(displayOf(type(byte, "\u001b123"))).toBe("12");

    const binary = configure(type(scientific, "5"), { base: 2 });
    expect(displayOf(binary)).toBe("101");
    expect(displayOf(type(binary, "\u001b1210"))).toBe("110");
  });

  it("works out statistics", () => {
    const add = (calculator: Calculator, keys: string) =>
      press(type(calculator, keys), { kind: "addData" });
    const filled = ["2", "4", "4", "6"].reduce(add, scientific);
    const show = (name: "sum" | "average" | "deviation") =>
      displayOf(press(filled, { kind: "statistic", name }));
    expect(show("sum")).toBe("16.");
    expect(show("average")).toBe("4.");
    expect(show("deviation")).toBe("1.6329931618554520654648560498039");
  });
});
