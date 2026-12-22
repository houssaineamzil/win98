import { describe, expect, it } from "vitest";
import { HOME_PAGE, toAddress } from "./address";
import {
  browse,
  canGoBack,
  canGoForward,
  currentAddress,
  startHistory,
} from "./history";

describe("address bar", () => {
  it.each([
    ["example.com", "https://example.com"],
    ["http://example.com/a", "http://example.com/a"],
    ["cute cats", `${HOME_PAGE}?q=cute%20cats`],
    ["javascript:alert(1)", `${HOME_PAGE}?q=javascript%3Aalert(1)`],
    ["  ", null],
    ["https://", null],
  ])("turns %j into %j", (input, address) => {
    expect(toAddress(input)).toBe(address);
  });
});

describe("history", () => {
  it("goes back, forward, and forgets what was ahead on a new visit", () => {
    const visited = ["b", "c"].reduce(
      (history, address) => browse(history, { type: "visit", address }),
      startHistory("a"),
    );
    const back = browse(visited, { type: "back" });
    expect(currentAddress(back)).toBe("b");
    expect(canGoForward(back)).toBe(true);
    expect(currentAddress(browse(back, { type: "forward" }))).toBe("c");

    const elsewhere = browse(back, { type: "visit", address: "d" });
    expect(elsewhere.addresses).toEqual(["a", "b", "d"]);
    expect(canGoForward(elsewhere)).toBe(false);
    expect(canGoBack(startHistory("a"))).toBe(false);
  });

  it("loads the page again on refresh", () => {
    const start = browse(startHistory("a"), { type: "loaded" });
    const refreshed = browse(start, { type: "refresh" });
    expect(refreshed.visit).not.toBe(start.visit);
    expect(refreshed.status).toBe("loading");
  });
});
