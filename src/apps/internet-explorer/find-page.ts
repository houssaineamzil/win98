import { HOME_PAGE, MSN, SEARCH } from "./address";

export interface Page {
  /** What the address bar shows. */
  readonly address: string;
  /** Where the page is really loaded from. */
  readonly source: string;
}

const LOOKUP_TIMEOUT_MS = 6000;

/** When each address was saved in 1998, or `null` if it wasn't. */
const copies = new Map<string, string | null>([
  // Known ones open without waiting for a lookup.
  [HOME_PAGE, "19981111184551"],
  [MSN, "19980126192413"],
]);

/** Finds the saved copy in the archive's answer, if it is from 1998. */
export const readCopyDate = (answer: string): string | null =>
  /"timestamp":\s*"(1998\d{10})"/.exec(answer)?.[1] ?? null;

const findCopyDate = async (
  address: string,
  signal: AbortSignal,
): Promise<string | null> => {
  const known = copies.get(address);
  if (known !== undefined) return known;

  const query = new URLSearchParams({ url: address, timestamp: "19980701" });
  const response = await fetch(
    `https://archive.org/wayback/available?${query}`,
    {
      signal: AbortSignal.any([signal, AbortSignal.timeout(LOOKUP_TIMEOUT_MS)]),
    },
  );
  if (!response.ok) return null;
  const date = readCopyDate(await response.text());
  copies.set(address, date);
  return date;
};

const livePage = (address: string): Page => {
  const live = address.replace(/^http:/i, "https:");
  return { address: live, source: live };
};

/** The website as it was in 1998 if a copy exists, otherwise the live one. */
export const findPage = async (
  address: string,
  signal: AbortSignal,
): Promise<Page> => {
  if (address.startsWith(SEARCH)) return livePage(address);
  try {
    const date = await findCopyDate(address, signal);
    if (!date) return livePage(address);
    // `if_` asks for the page without the archive's own toolbar.
    const source = `https://web.archive.org/web/${date}if_/${address}`;
    return { address, source };
  } catch {
    // The archive is slow, down or offline.
    return livePage(address);
  }
};
