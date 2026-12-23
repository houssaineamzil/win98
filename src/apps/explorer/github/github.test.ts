import { afterEach, describe, expect, it, vi } from "vitest";
import type { TreeEntry } from "./api";
import { html, trusted } from "./html";
import { findOnGitHub } from "./index";
import { ago } from "./parts";
import { entriesIn, splitPlace, withPictures } from "./tree";

describe("html", () => {
  it("shows what people typed as text", () => {
    const typed = `<img src=x onerror="alert('1')">&`;
    expect(html`<b title="${typed}">${typed}</b>`.markup).toBe(
      '<b title="&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;">&lt;img src=x onerror=&quot;alert(&#39;1&#39;)&quot;&gt;&amp;</b>',
    );
  });

  it("puts pieces inside each other, and leaves out what is missing", () => {
    const items = ["a", "<"].map((name) => html`<li>${name}</li>`);
    expect(html`<ul>${items}</ul>${null}${false}${0}`.markup).toBe(
      "<ul><li>a</li><li>&lt;</li></ul>0",
    );
    expect(html`${trusted("<i>ok</i>")}`.markup).toBe("<i>ok</i>");
  });
});

describe("places in a project", () => {
  const branches = ["main", "release", "release/1.0"];
  it.each([
    ["", { ref: "main", path: "" }],
    ["HEAD/docs/a.md", { ref: "main", path: "docs/a.md" }],
    ["release/1.0/src/a.c", { ref: "release/1.0", path: "src/a.c" }],
    ["release/2/a.c", { ref: "release", path: "2/a.c" }],
    ["v1.2/a.c", { ref: "v1.2", path: "a.c" }],
  ])("splits %j", (text, place) => {
    expect(splitPlace(text, branches, "main")).toEqual(place);
  });

  it("lists a folder, folders first", () => {
    const tree: readonly TreeEntry[] = [
      { path: "a.txt", type: "blob" },
      { path: "src", type: "tree" },
      { path: "src/z.ts", type: "blob" },
      { path: "src/lib", type: "tree" },
      { path: "src/lib/deep.ts", type: "blob" },
      { path: "srcs", type: "blob" },
    ];
    const names = (folder: string) =>
      entriesIn(tree, folder).map(({ path }) => path);
    expect(names("")).toEqual(["src", "a.txt", "srcs"]);
    expect(names("src")).toEqual(["src/lib", "src/z.ts"]);
  });

  it("finds the pictures of a readme", () => {
    const place = { ref: "main", path: "docs/README.md" };
    const raw = "https://raw.githubusercontent.com/me/it/main/";
    const show = (source: string) =>
      withPictures(`<img alt="" src="${source}">`, "me/it", place);
    expect(show("a.png")).toBe(`<img alt="" src="${raw}docs/a.png">`);
    expect(show("../a.png")).toBe(`<img alt="" src="${raw}a.png">`);
    expect(show("/a.png")).toBe(`<img alt="" src="${raw}a.png">`);
    expect(show("https://x.org/a.png")).toContain('src="https://x.org/a.png"');
  });

  it("stays quick with a strange readme", () => {
    const start = performance.now();
    withPictures("<img ".repeat(50_000), "me/it", { ref: "main", path: "" });
    expect(performance.now() - start).toBeLessThan(1500);
  });
});

it("tells how long ago something was", () => {
  const now = Date.parse("2026-12-23T12:00:00Z");
  expect(ago("2026-12-23T11:59:50Z", now)).toBe("just now");
  expect(ago("2026-12-23T09:00:00Z", now)).toBe("3 hours ago");
  expect(ago("2026-09-01T00:00:00Z", now)).toBe("3 months ago");
  expect(ago(null, now)).toBe("");
});

describe("addresses", () => {
  const find = (address: string) =>
    findOnGitHub(address, new AbortController().signal);
  afterEach(() => vi.unstubAllGlobals());

  it("leaves other websites alone", async () => {
    expect(await find("https://example.com/github.com/a")).toBeNull();
    expect(await find("https://github.com.example.com/a")).toBeNull();
  });

  it.each([
    "https://github.com/a/..%2Fusers",
    "https://github.com/%/x",
    "https://github.com/a b/c",
  ])("never asks GitHub about %s", async (address) => {
    const ask = vi.fn();
    vi.stubGlobal("fetch", ask);
    expect((await find(address))?.html).toContain("cannot be displayed");
    expect(ask).not.toHaveBeenCalled();
  });

  it("tells when GitHub answers again", async () => {
    vi.stubGlobal("fetch", async () => {
      const headers = {
        "x-ratelimit-remaining": "0",
        "x-ratelimit-reset": "1798043857",
      };
      return new Response("", { status: 403, headers });
    });
    expect((await find("https://github.com/someone"))?.html).toMatch(
      /answers again at \d+:\d\d/,
    );
  });
});
