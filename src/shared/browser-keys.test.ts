import { describe, expect, it } from "vitest";
import { isBrowserKey, type KeyPress, letterOf } from "./browser-keys";

const press = (keys: string, isAltGraph = false): KeyPress => {
  const parts = keys.split("+");
  const key = parts.at(-1) ?? "";
  return {
    key,
    code: `Key${key.toUpperCase()}`,
    ctrlKey: parts.includes("Ctrl"),
    metaKey: parts.includes("Meta"),
    altKey: parts.includes("Alt"),
    shiftKey: parts.includes("Shift"),
    getModifierState: () => isAltGraph,
  };
};
const desk = { isInText: false, isMac: false };

describe("isBrowserKey", () => {
  it.each([
    "Ctrl+s",
    "Ctrl+p",
    "Ctrl+w",
    "Ctrl+a",
    "F1",
    "F5",
    "Alt+f",
    "Alt+ArrowLeft",
    "/",
  ])("keeps %s inside", (keys) =>
    expect(isBrowserKey(press(keys), desk)).toBe(true),
  );
  it.each([
    "Ctrl+c",
    "Ctrl+v",
    "Ctrl+z",
    "Ctrl+0",
    "Ctrl+Shift+r",
    "Ctrl+F5",
    "F2",
    "F11",
    "F12",
    "a",
    "Enter",
    "Alt+Tab",
  ])("leaves %s alone", (keys) =>
    expect(isBrowserKey(press(keys), desk)).toBe(false),
  );
  it("lets people type", () => {
    const text = { isInText: true, isMac: false };
    expect(isBrowserKey(press("Ctrl+a"), text)).toBe(false);
    expect(isBrowserKey(press("/"), text)).toBe(false);
    expect(isBrowserKey(press("Ctrl+Alt+e", true), text)).toBe(false);
  });
  it("knows Command from Control on a Mac", () => {
    const mac = { isInText: true, isMac: true };
    expect(isBrowserKey(press("Meta+s"), mac)).toBe(true);
    expect(isBrowserKey(press("Ctrl+e"), mac)).toBe(false);
    expect(isBrowserKey(press("Alt+ArrowLeft"), mac)).toBe(false);
  });
  it("reads letters of other alphabets by their key", () => {
    expect(letterOf({ key: "ы", code: "KeyS" })).toBe("s");
    expect(letterOf({ key: "å", code: "KeyA" })).toBeNull();
  });
});
