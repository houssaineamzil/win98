import { describe, expect, it, vi } from "vitest";
import { command, findCommandByShortcut, splitLabel, submenu } from "./menu";

const press = (key: string, ctrlKey = false) => ({
  key,
  ctrlKey,
  metaKey: false,
  altKey: false,
  shiftKey: false,
});

describe("menus", () => {
  it("splits a label at its access key", () => {
    expect(splitLabel("Time/&Date")).toEqual({
      before: "Time/",
      accessKey: "D",
      after: "ate",
    });
    expect(splitLabel("Links").accessKey).toBe("");
  });

  it("finds only enabled commands the browser doesn't handle", () => {
    const save = command("&Save", vi.fn(), { shortcut: "Ctrl+S" });
    const menus = [
      {
        label: "&File",
        entries: [
          save,
          command("&Print", undefined, { shortcut: "Ctrl+P" }),
          command("&Copy", vi.fn(), {
            shortcut: "Ctrl+C",
            isNativeShortcut: true,
          }),
        ],
      },
    ];
    expect(findCommandByShortcut(menus, press("s", true))).toBe(save);
    expect(findCommandByShortcut(menus, press("s"))).toBeUndefined();
    expect(findCommandByShortcut(menus, press("p", true))).toBeUndefined();
    expect(findCommandByShortcut(menus, press("c", true))).toBeUndefined();
  });

  it("finds commands inside submenus and with Alt", () => {
    const back = command("&Back", vi.fn(), { shortcut: "Alt+Left Arrow" });
    const menus = [{ label: "&Go", entries: [submenu("&More", [back])] }];
    const arrow = press("ArrowLeft");
    expect(findCommandByShortcut(menus, { ...arrow, altKey: true })).toBe(back);
    expect(findCommandByShortcut(menus, arrow)).toBeUndefined();
  });
});
