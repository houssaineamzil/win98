import { afterEach, describe, expect, it, vi } from "vitest";
import { findPage } from "./find-page";
import {
  browse,
  canGoBack,
  canGoForward,
  currentAddress,
  startHistory,
} from "./history";
import { parentLocation, titleOf } from "./location";
import {
  pagePath,
  parentAddress,
  SEARCH,
  toAddress,
  toPageAddress,
} from "./web-address";

describe("address bar", () => {
  it.each([
    ["example.com", "http://example.com"],
    ["http://example.com/a", "http://example.com/a"],
    ["cute cats", `${SEARCH}cute%20cats`],
    ["javascript:alert(1)", `${SEARCH}javascript%3Aalert(1)`],
    ["  ", null],
    ["https://", null],
  ])("turns %j into %j", (input, address) => {
    expect(toAddress(input)).toBe(address);
  });
});

describe("up one level", () => {
  it.each([
    ["http://old.com/a/b.html", "http://old.com/a/"],
    ["http://old.com/a/", "http://old.com/"],
    ["http://old.com/a?q=1", "http://old.com/a"],
    ["http://old.com/", null],
    ["http://old.com", null],
  ])("from %s goes to %s", (from, to) => {
    expect(parentAddress(from)).toBe(to);
  });
});

describe("finding a page", () => {
  const answer = (timestamp: string) =>
    `{"archived_snapshots": {"closest": {"timestamp": "${timestamp}"}}, "timestamp": "19980701"}`;
  const find = (address: string) =>
    findPage(address, new AbortController().signal);

  afterEach(() => vi.unstubAllGlobals());

  it("opens the 1998 copy and keeps showing the original address", async () => {
    const lookUp = vi.fn(async () => new Response(answer("19980615101112")));
    vi.stubGlobal("fetch", lookUp);
    const page = {
      address: "http://old.com",
      source: "https://web.archive.org/web/1998/http://old.com",
    };
    expect(await find("http://old.com")).toEqual(page);
    expect(await find("http://old.com")).toEqual(page);
    expect(lookUp).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      "the copy is from another year",
      async () => new Response(answer("20020120142510")),
    ],
    [
      "there is no copy",
      async () => new Response('{"archived_snapshots": {}}'),
    ],
    [
      "the archive has a problem",
      async () => new Response("", { status: 503 }),
    ],
    ["the archive can't be reached", () => Promise.reject(new TypeError())],
  ])("opens the live site when %s", async (reason, lookUp) => {
    vi.stubGlobal("fetch", lookUp);
    const host = reason.replaceAll(/\W/g, "");
    const live = `https://${host}.com`;
    expect(await find(`http://${host}.com`)).toEqual({
      address: live,
      source: live,
    });
  });
});

describe("history", () => {
  it("goes back, forward, and forgets what was ahead on a new visit", () => {
    const visited = ["b", "c"].reduce(
      (history, address) => browse(history, { type: "visit", address }),
      startHistory<string>("a"),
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

describe("pages on the disk", () => {
  it("keeps any file name intact in its address", () => {
    const path = "C:\\My Documents\\50% off #1 café?.html";
    expect(pagePath(toPageAddress(path))).toBe(path);
    expect(titleOf(toPageAddress(path))).toBe(path);
    expect(parentLocation(toPageAddress(path))).toBe("C:\\My Documents");
  });

  it("doesn't take a website for a file", () => {
    expect(pagePath("http://www.google.com/")).toBeNull();
  });
});
