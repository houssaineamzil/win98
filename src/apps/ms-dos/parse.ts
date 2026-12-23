export interface CommandLine {
  readonly name: string;
  /** Everything after the name, as it was typed. */
  readonly rest: string;
  /** Without the switches and quotes. */
  readonly parameters: readonly string[];
  /** Like `/P`, in capitals and without the slash. */
  readonly switches: ReadonlySet<string>;
  /** Where the text goes instead of to the screen. */
  readonly target: { readonly path: string; readonly isAdding: boolean } | null;
  /** Shown one page at a time. */
  readonly hasPages: boolean;
}

/** The place of a sign outside quotes, or -1. */
const findOutsideQuotes = (text: string, sign: string): number => {
  let isQuoted = false;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '"') isQuoted = !isQuoted;
    else if (!isQuoted && text[index] === sign) return index;
  }
  return -1;
};

/** `null` when it asks for something MS-DOS can't do. */
export const parseCommandLine = (line: string): CommandLine | null => {
  let text = line.trim();
  const pipe = findOutsideQuotes(text, "|");
  const hasPages = pipe >= 0;
  if (hasPages) {
    if (!/^more$/i.test(text.slice(pipe + 1).trim())) return null;
    text = text.slice(0, pipe).trim();
  }

  let target: CommandLine["target"] = null;
  const arrow = findOutsideQuotes(text, ">");
  if (arrow >= 0) {
    const isAdding = text[arrow + 1] === ">";
    const path = text.slice(arrow + (isAdding ? 2 : 1)).trim();
    if (path === "") return null;
    target = { path, isAdding };
    text = text.slice(0, arrow).trimEnd();
  }

  // Also without a space, like `cd..`, `dir/w` and `echo.`
  const [, name = ""] =
    /^(cd|chdir|md|mkdir|rd|rmdir|dir|echo|cls|type|del)(?=[.\\/])/i.exec(
      text,
    ) ??
    /^"([^"]*)"/.exec(text) ??
    /^([^\s/]*)/.exec(text) ??
    [];
  const rest = text.slice(name.length + (text.startsWith('"') ? 2 : 0));
  const words = rest.match(/"[^"]*"?|\/[^\s/"]*|[^\s/"]+(?:"[^"]*"?)?/g) ?? [];
  return {
    name: name.toLowerCase(),
    rest,
    parameters: words
      .filter((word) => !word.startsWith("/"))
      .map((word) => word.replaceAll('"', "")),
    switches: new Set(
      words
        .filter((word) => word.startsWith("/"))
        .map((word) => word.slice(1).toUpperCase()),
    ),
    target,
    hasPages,
  };
};
