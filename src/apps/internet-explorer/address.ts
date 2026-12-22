const ARCHIVE = "https://web.archive.org/web/1998/";

export const HOME_PAGE = `${ARCHIVE}https://www.google.com/`;
export const MSN = `${ARCHIVE}https://www.msn.com/`;

/** Turns what someone typed into an address: a website, or else a search. */
export const toAddress = (input: string): string | null => {
  const text = input.trim();
  if (text === "") return null;
  if (/^https?:\/\//i.test(text)) return URL.canParse(text) ? text : null;

  const looksLikeWebsite = text.includes(".") && !/\s/.test(text);
  const website = `https://${text}`;
  return looksLikeWebsite && URL.canParse(website)
    ? website
    : `${HOME_PAGE}?q=${encodeURIComponent(text)}`;
};
