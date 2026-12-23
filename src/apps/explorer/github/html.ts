/** A page made on this computer: a file on the disk, or drawn from data. */
export interface HtmlPage {
  readonly address: string;
  readonly html: string;
}

/** A piece of a page. Only `html` and `trusted` make one. */
export interface Html {
  readonly markup: string;
}

type Part =
  Html | string | number | boolean | null | undefined | readonly Html[];

const symbols = new Map([
  ["&", "&amp;"],
  ["<", "&lt;"],
  [">", "&gt;"],
  ['"', "&quot;"],
  ["'", "&#39;"],
]);

const isList = (part: Part): part is readonly Html[] => Array.isArray(part);

const toMarkup = (part: Part): string => {
  if (part === null || part === undefined || typeof part === "boolean") {
    return "";
  }
  if (isList(part)) return part.map(({ markup }) => markup).join("");
  if (typeof part === "object") return part.markup;
  return String(part).replace(
    /[&<>"']/g,
    (symbol) => symbols.get(symbol) ?? "",
  );
};

/** Puts values into HTML as text, so nothing people typed can be markup. */
export const html = (
  strings: TemplateStringsArray,
  ...parts: readonly Part[]
): Html => ({
  markup: strings.map((text, index) => text + toMarkup(parts[index])).join(""),
});

/** For HTML that GitHub has already cleaned. */
export const trusted = (markup: string): Html => ({ markup });
