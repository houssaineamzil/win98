import type { FilePath } from "@/system/files";

export const HOME_PAGE = "http://www.google.com/";
export const MSN = "http://www.msn.com/";
/** Live: a saved page can't search, and Bing allows being embedded. */
export const SEARCH = "https://www.bing.com/search?q=";

export const SEARCH_PAGE = "https://www.bing.com/";

/** One level up: the folder, then the website. `null` at the top. */
export const parentAddress = (address: string): string | null => {
  if (!URL.canParse(address)) return null;
  const { origin, pathname, search } = new URL(address);
  if (search) return origin + pathname;
  const parent = pathname.replace(/[^/]*\/?$/, "");
  return pathname === "/" ? null : origin + parent;
};

/** Turns what someone typed into an address: a website, or else a search. */
export const toAddress = (input: string): string | null => {
  const text = input.trim();
  if (text === "") return null;
  if (/^https?:\/\//i.test(text)) return URL.canParse(text) ? text : null;

  const looksLikeWebsite = text.includes(".") && !/\s/.test(text);
  const website = `http://${text}`;
  return looksLikeWebsite && URL.canParse(website)
    ? website
    : SEARCH + encodeURIComponent(text);
};

/** Web pages on the disk. */
export const pageExtensions: readonly string[] = ["html", "htm"];

const DISK = "file:///C:/";

export const toPageAddress = (path: FilePath): string =>
  DISK +
  path.slice("C:\\".length).split("\\").map(encodeURIComponent).join("/");

/** Where a page is on the disk, or `null` when it's on the Internet. */
export const pagePath = (address: string): FilePath | null =>
  address.startsWith(DISK)
    ? `C:\\${address.slice(DISK.length).split("/").map(decodeURIComponent).join("\\")}`
    : null;
