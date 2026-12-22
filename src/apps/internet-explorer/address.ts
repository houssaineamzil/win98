export const HOME_PAGE = "http://www.google.com/";
export const MSN = "http://www.msn.com/";
/** Live: a saved page can't search, and Bing allows being embedded. */
export const SEARCH = "https://www.bing.com/search?q=";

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
