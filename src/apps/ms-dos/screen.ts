export const COLUMNS = 80;
export const ROWS = 25;
const TAB = 8;

/** The last row is where writing goes on. There is no way to scroll back. */
export type Screen = readonly string[];

export const emptyScreen: Screen = [""];

// Text can come from any file: nothing invisible, and no text direction.
const UNPRINTABLE = /[^\P{C}\n\t]/gu;

/** No more than this can still be seen afterwards. */
const LONGEST_VISIBLE = (COLUMNS + 1) * ROWS;

/** Adds text at the end, the way a terminal does. */
export const writeTo = (screen: Screen, text: string): Screen => {
  const clean = text
    .slice(-LONGEST_VISIBLE)
    .replaceAll("\r\n", "\n")
    .replace(UNPRINTABLE, ".");
  const rows = [...screen];
  let row = rows.pop() ?? "";
  for (const letter of clean) {
    if (letter === "\n") {
      rows.push(row);
      row = "";
      continue;
    }
    if (row.length >= COLUMNS) {
      rows.push(row);
      row = "";
    }
    row += letter === "\t" ? " ".repeat(TAB - (row.length % TAB)) : letter;
  }
  rows.push(row);
  return rows.slice(-ROWS);
};

/** Cuts text into pieces that fit on the screen, with room for a question. */
export const pagesOf = (text: string): readonly string[] => {
  const rows = text
    .replaceAll("\r\n", "\n")
    .split("\n")
    .flatMap((line) =>
      line.length <= COLUMNS
        ? [line]
        : Array.from({ length: Math.ceil(line.length / COLUMNS) }, (_, part) =>
            line.slice(part * COLUMNS, (part + 1) * COLUMNS),
          ),
    );
  const size = ROWS - 1;
  return Array.from({ length: Math.ceil(rows.length / size) }, (_, page) =>
    rows.slice(page * size, (page + 1) * size).join("\n"),
  );
};
