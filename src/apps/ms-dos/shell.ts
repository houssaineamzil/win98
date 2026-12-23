import {
  extensionOf,
  FileError,
  type FilePath,
  type FileSystem,
  ROOT,
} from "@/system/files";
import { commands, type Session } from "./commands";
import { type CommandLine, parseCommandLine } from "./parse";
import { CommandError, createPlaces } from "./places";
import { pagesOf } from "./screen";

export const GREETING =
  "\nMicrosoft(R) Windows 98\n   (C)Copyright Microsoft Corp 1981-1998.\n";

/** The window around the shell. */
export interface Terminal {
  readonly write: (text: string) => void;
  readonly clear: () => void;
  /** Rejects with `Interrupted` after Ctrl+C. */
  readonly readLine: () => Promise<string>;
  readonly readKey: () => Promise<void>;
  /** Throws `Interrupted` after Ctrl+C. */
  readonly checkInterrupt: () => void;
}

export interface Programs {
  readonly start: Session["start"];
  readonly openFile: Session["openFile"];
  readonly exit: () => void;
}

/** Ctrl+C. */
export class Interrupted extends Error {
  override readonly name = "Interrupted";
}

/** Batch files that start each other have to end somewhere. */
const DEEPEST_BATCH = 16;
const LONGEST_BATCH = 10_000;

export const createShell = (
  disk: FileSystem,
  terminal: Terminal,
  programs: Programs,
  now: () => Date = () => new Date(),
) => {
  const places = createPlaces(disk);
  let folder: FilePath = ROOT;
  let isEchoOn = true;
  let depth = 0;

  const pause = async (question: string) => {
    terminal.write(question);
    await terminal.readKey();
    terminal.write("\n");
  };

  const createSession = (write: Session["write"]): Session => ({
    disk,
    places,
    folder: () => folder,
    changeFolder: (next) => {
      folder = next;
    },
    write,
    clear: terminal.clear,
    exit: programs.exit,
    ask: async (question) => {
      terminal.write(question);
      return terminal.readLine();
    },
    pause: () => pause("Press any key to continue . . ."),
    isEchoOn: () => isEchoOn,
    setEcho: (isOn) => {
      isEchoOn = isOn;
    },
    start: programs.start,
    openFile: programs.openFile,
    now,
  });

  const writePages = async (text: string) => {
    const pages = pagesOf(text.replace(/\n$/, ""));
    for (const [index, page] of pages.entries()) {
      terminal.write(`${page}\n`);
      if (index < pages.length - 1) {
        await pause("Press any key to continue . . .");
      }
    }
  };

  const runBatch = async (path: FilePath): Promise<void> => {
    if (depth >= DEEPEST_BATCH) {
      throw new CommandError("Batch file nested too deeply");
    }
    const lines = (await disk.readText(path)).split(/\r?\n/);
    const wasEchoOn = isEchoOn;
    depth += 1;
    try {
      for (const text of lines.slice(0, LONGEST_BATCH)) {
        terminal.checkInterrupt();
        const isQuiet = text.trimStart().startsWith("@");
        const line = isQuiet ? text.trimStart().slice(1) : text;
        if (line.trim() === "") continue;
        if (isEchoOn && !isQuiet) terminal.write(`\n${prompt()}${line}\n`);
        await run(line);
      }
    } finally {
      depth -= 1;
      isEchoOn = wasEchoOn;
    }
  };

  /** Runs a program or batch file that is not one of our commands. */
  const runProgram = async (session: Session, line: CommandLine) => {
    const { name, parameters } = line;
    const file = parameters.join(" ");
    const program = name.replace(/\.(exe|com|scr)$/, "");
    const document = file ? await places.locate(file, folder) : null;
    if (session.start(program, document)) return;

    const batch = extensionOf(name) === "bat" ? name : `${name}.bat`;
    const path = await places.locate(batch, folder).catch(() => null);
    const entry = path && (await disk.find(path));
    if (entry?.kind !== "file") {
      throw new CommandError("Bad command or file name");
    }
    await runBatch(entry.path);
  };

  const save = async (
    { path, isAdding }: NonNullable<CommandLine["target"]>,
    text: string,
  ) => {
    // Nothing is ever kept there.
    if (/^nul$/i.test(path)) return;
    const target = await places.locate(path, folder);
    const isKept = isAdding && (await disk.find(target))?.kind === "file";
    const before = isKept ? await disk.readText(target) : "";
    await disk.writeText(target, before + text.replace(/\r?\n/g, "\r\n"));
  };

  const execute = async (line: CommandLine): Promise<void> => {
    const { name, switches, target } = line;
    const hasPages = line.hasPages || (name === "dir" && switches.has("P"));
    const isKept = target !== null || hasPages;
    let kept = "";
    const session = createSession((text) => {
      if (isKept) kept += text;
      else terminal.write(text);
    });

    const command = commands.get(name);
    let problem: string | null = null;
    try {
      if (command && switches.has("?")) session.write(`${command.help}\n`);
      else if (command) await command.run(session, line);
      else await runProgram(session, line);
    } catch (error) {
      if (error instanceof CommandError) problem = error.message;
      else if (error instanceof FileError) problem = messageOf(error);
      else throw error;
    }
    if (target) await save(target, kept);
    else if (hasPages) await writePages(kept);
    if (problem) terminal.write(`${problem}\n`);
  };

  const run = async (text: string): Promise<void> => {
    if (text.trim() === "") return;
    if (/^[a-z]:$/i.test(text.trim())) {
      if (!/^c/i.test(text.trim())) {
        terminal.write("Invalid drive specification\n");
      }
      return;
    }
    const line = parseCommandLine(text);
    if (!line) {
      terminal.write("Syntax error\n");
      return;
    }
    try {
      await execute(line);
    } catch (error) {
      if (error instanceof FileError) {
        terminal.write(`${messageOf(error)}\n`);
      } else if (error instanceof CommandError) {
        terminal.write(`${error.message}\n`);
      } else throw error;
    }
  };

  const prompt = () => `${folder}>`;

  return {
    prompt,
    /** Runs one line, and always comes back. */
    run: async (text: string): Promise<void> => {
      try {
        await run(text);
      } catch (error) {
        if (!(error instanceof Interrupted)) throw error;
        terminal.write("^C\n");
      }
    },
  };
};

const messages: Readonly<Partial<Record<FileError["code"], string>>> = {
  "not-found": "File not found",
  "already-exists": "Duplicate file name or file not found",
  "not-a-folder": "Path not found",
  "not-a-file": "Access denied",
  "invalid-name": "Invalid file name",
  "invalid-move": "Access denied",
  "storage-full": "Insufficient disk space",
};

const messageOf = ({ code, message }: FileError): string =>
  messages[code] ?? message;
