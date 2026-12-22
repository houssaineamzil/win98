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
