import { type FilePath, files } from "@/system/files";
import { HOME_PAGE, MSN, SEARCH, SEARCH_PAGE } from "./web-address";

export interface Page {
  /** What the address bar shows. */
  readonly address: string;
  /** Where the page is really loaded from. */
  readonly source: string;
}

/** A page that is a file on the disk. */
export interface DiskPage {
  readonly address: string;
  readonly html: string;
}

/** Pages can't show the browser's own right-click menu here. */
const NO_BROWSER_MENU =
  '<script>addEventListener("contextmenu",(e)=>e.preventDefault())</script>';

export const readPage = async (
  address: string,
  path: FilePath,
): Promise<DiskPage> => ({
  address,
  html: (await files.readText(path)) + NO_BROWSER_MENU,
});

const ARCHIVE = "https://web.archive.org/web/1998/";
const LOOKUP_TIMEOUT_MS = 6000;

/** Whether each address was saved in 1998. */
const copies = new Map<string, boolean>([
  // Known ones open without waiting for a lookup.
  [HOME_PAGE, true],
  [MSN, true],
]);

const hasCopy = async (
  address: string,
  signal: AbortSignal,
): Promise<boolean> => {
  const known = copies.get(address);
  if (known !== undefined) return known;

  const query = new URLSearchParams({ url: address, timestamp: "19980701" });
  const response = await fetch(
    `https://archive.org/wayback/available?${query}`,
    {
      signal: AbortSignal.any([signal, AbortSignal.timeout(LOOKUP_TIMEOUT_MS)]),
    },
  );
  if (!response.ok) return false;
  const isFrom1998 = /"timestamp":\s*"1998\d{10}"/.test(await response.text());
  copies.set(address, isFrom1998);
  return isFrom1998;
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
  if (address.startsWith(SEARCH) || address === SEARCH_PAGE)
    return livePage(address);
  try {
    return (await hasCopy(address, signal))
      ? { address, source: ARCHIVE + address }
      : livePage(address);
  } catch {
    // The archive is slow, down or offline.
    return livePage(address);
  }
};
