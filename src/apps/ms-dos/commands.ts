import {
  type FileEntry,
  type FilePath,
  type FileSystem,
  isSamePath,
  isSystemFolder,
  joinPath,
  nameOf,
  parentOf,
  ROOT,
} from "@/system/files";
import { hasWildcards, shortNames } from "./names";
import type { CommandLine } from "./parse";
import { CommandError, type Places } from "./places";

/** What commands can use of the prompt they run in. */
export interface Session {
  readonly disk: FileSystem;
  readonly places: Places;
  readonly folder: () => FilePath;
  readonly changeFolder: (folder: FilePath) => void;
  readonly write: (text: string) => void;
  readonly clear: () => void;
  readonly exit: () => void;
  /** Shows a question and waits for a line. */
  readonly ask: (question: string) => Promise<string>;
  readonly pause: () => Promise<void>;
  readonly isEchoOn: () => boolean;
  readonly setEcho: (isOn: boolean) => void;
  /** Starts a program, or opens a file or folder with one. */
  readonly start: (command: string, path: FilePath | null) => boolean;
  readonly openFile: (path: FilePath) => boolean;
  readonly now: () => Date;
}

type Run = (session: Session, line: CommandLine) => Promise<void> | void;

interface Command {
  readonly help: string;
  readonly run: Run;
}

const two = (value: number) => `${value}`.padStart(2, "0");
const numberFormat = new Intl.NumberFormat("en-US");

const megabytes = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatDate = (date: Date) =>
  `${two(date.getMonth() + 1)}-${two(date.getDate())}-${two(date.getFullYear() % 100)}`;
const formatTime = (date: Date) =>
  `${`${date.getHours() % 12 || 12}`.padStart(2)}:${two(date.getMinutes())}${date.getHours() < 12 ? "a" : "p"}`;

const needOne = ({ parameters }: CommandLine): string => {
  const [first] = parameters;
  if (first === undefined) throw new CommandError("Required parameter missing");
  if (parameters.length > 1) {
    throw new CommandError(`Too many parameters - ${parameters[1]}`);
  }
  return first;
};

/** Folders are often typed without quotes, also when they have spaces. */
const folderIn = ({ rest }: CommandLine): string =>
  rest.trim().replaceAll('"', "");

const isYes = (answer: string) => /^y/i.test(answer.trim());

const VOLUME =
  " Volume in drive C is WINDOWS 98\n Volume Serial Number is 1998-0625\n";

/** As big as disks were. What browsers allow is no disk size. */
const DISK_BYTES = 2_146_959_360;

const describe = (entry: FileEntry, short: string): string => {
  const date = new Date(entry.modifiedAt);
  const size =
    entry.kind === "folder"
      ? "  <DIR>       "
      : numberFormat.format(entry.size).padStart(14);
  return `${short}${size}  ${formatDate(date)}  ${formatTime(date)} ${entry.name}`;
};

const listWide = (entries: readonly FileEntry[]): string => {
  const names = shortNames(entries);
  const cells = entries.map(({ name, kind }) => {
    const short = names.get(name);
    const extension = short?.extension ? `.${short.extension}` : "";
    const text = `${short?.name ?? ""}${extension}`;
    return (kind === "folder" ? `[${text}]` : text).padEnd(16);
  });
  return Array.from({ length: Math.ceil(cells.length / 5) }, (_, row) =>
    cells
      .slice(row * 5, row * 5 + 5)
      .join("")
      .trimEnd(),
  ).join("\n");
};

const dir: Run = async ({ disk, places, folder, write }, line) => {
  const { parameters, switches } = line;
  const input = parameters.join(" ") || ".";
  const { folder: shown, entries } = await places.matching(input, folder());
  write(`\n${VOLUME} Directory of ${shown}\n\n`);
  if (entries.length === 0 && input !== ".") {
    throw new CommandError("File not found");
  }
  const listed = switches.has("AD")
    ? entries.filter(({ kind }) => kind === "folder")
    : entries;
  if (switches.has("B")) {
    write(listed.map(({ name }) => `${name}\n`).join(""));
    return;
  }
  if (switches.has("W")) write(`${listWide(listed)}\n`);
  else {
    const names = shortNames(listed);
    const rows = listed.map((entry) => {
      const short = names.get(entry.name);
      const name = short?.name.padEnd(8) ?? "";
      return describe(entry, `${name} ${short?.extension.padEnd(3) ?? ""}`);
    });
    write(rows.map((row) => `${row}\n`).join(""));
  }
  const inside = listed.filter(({ kind }) => kind === "file");
  const used = inside.reduce((total, { size }) => total + size, 0);
  const all = (await disk.list(shown)).reduce(
    (total, { size }) => total + size,
    0,
  );
  const free = Math.max(0, DISK_BYTES - all) / 1024 / 1024;
  const folders = listed.length - inside.length;
  write(
    `${numberFormat.format(inside.length).padStart(10)} file(s) ${numberFormat.format(used).padStart(14)} bytes\n` +
      `${numberFormat.format(folders).padStart(10)} dir(s)  ${megabytes.format(free).padStart(11)} MB free\n`,
  );
};

const changeFolder: Run = async (session, line) => {
  const input = folderIn(line);
  if (input === "") {
    session.write(`${session.folder()}\n`);
    return;
  }
  const path = await session.places.locate(input, session.folder());
  const entry = await session.disk.find(path);
  if (entry?.kind !== "folder") throw new CommandError("Invalid directory");
  session.changeFolder(entry.path);
};

const makeFolder: Run = async ({ disk, places, folder }, line) => {
  const input = folderIn(line);
  if (input === "") throw new CommandError("Required parameter missing");
  const path = await places.locate(input, folder());
  if (await disk.find(path)) {
    throw new CommandError("Directory already exists");
  }
  const parent = parentOf(path);
  if (!parent || !(await places.isFolder(parent))) {
    throw new CommandError("Unable to create directory");
  }
  await disk.createFolder(path);
};

const mayChange = (path: FilePath) => {
  if (isSystemFolder(path)) throw new CommandError("Access denied");
};

/** The folder someone stands in can't go away. */
const isAround = (path: FilePath, folder: FilePath): boolean =>
  isSamePath(path, folder) ||
  folder.toLowerCase().startsWith(`${path.toLowerCase()}\\`);

const removeFolder: Run = async ({ disk, places, folder }, line) => {
  const input = folderIn(line);
  if (input === "") throw new CommandError("Required parameter missing");
  const path = await places.locate(input, folder());
  mayChange(path);
  if (isAround(path, folder())) {
    throw new CommandError(
      `Attempt to remove current directory - ${nameOf(path)}`,
    );
  }
  if (!(await places.isFolder(path)) || (await disk.list(path)).length > 0) {
    throw new CommandError(
      "Invalid path, not directory,\nor directory not empty",
    );
  }
  await disk.remove(path);
};

const removeTree: Run = async (session, line) => {
  const { disk, places, folder, ask, write } = session;
  const input = folderIn(line).replace(/\/y/i, "").trim();
  if (input === "") throw new CommandError("Required parameter missing");
  const path = await places.locate(input, folder());
  const entry = await disk.find(path);
  if (!entry) throw new CommandError("File not found");
  mayChange(path);
  if (isAround(path, folder())) throw new CommandError("Access denied");
  const what = entry.kind === "folder" ? "directory" : "file";
  const isSure =
    line.switches.has("Y") ||
    isYes(
      await ask(
        `Delete ${what} "${entry.name}"${entry.kind === "folder" ? " and all its subdirectories" : ""}? [yn] `,
      ),
    );
  if (!isSure) return;
  write(`Deleting ${entry.name}...\n`);
  await disk.remove(path);
};

const remove: Run = async ({ disk, places, folder, ask }, line) => {
  const input = needOne(line);
  const { entries } = await places.matching(input, folder());
  const chosen = entries.filter(({ kind }) => kind === "file");
  if (chosen.length === 0) throw new CommandError("File not found");
  const isEverything =
    /(^|[\\/:])\*(\.\*)?$/.test(input) ||
    (!hasWildcards(input) &&
      (await places.isFolder(await places.locate(input, folder()))));
  if (isEverything) {
    const question =
      "All files in directory will be deleted!\nAre you sure (Y/N)?";
    if (!isYes(await ask(question))) return;
  }
  for (const { path } of chosen) await disk.remove(path);
};

/** Shared by COPY and MOVE: where each file goes, after asking. */
const transfer = async (
  session: Session,
  { parameters, switches }: CommandLine,
  act: (from: FileEntry, to: FilePath, exists: boolean) => Promise<void>,
): Promise<readonly FileEntry[]> => {
  const { disk, places, folder, ask } = session;
  const [from, to = "."] = parameters;
  if (from === undefined) throw new CommandError("Required parameter missing");
  if (parameters.length > 2) {
    throw new CommandError(`Too many parameters - ${parameters[2]}`);
  }
  const { entries } = await places.matching(from, folder());
  const chosen = entries.filter(({ kind }) => kind === "file");
  if (chosen.length === 0) {
    throw new CommandError(`File not found - ${from}`);
  }
  const target = await places.locate(to, folder());
  const isInto = await places.isFolder(target);
  if (!isInto && chosen.length > 1) {
    throw new CommandError(
      "Cannot copy or move multiple files to a single file",
    );
  }
  let isAll = switches.has("Y");
  const done: FileEntry[] = [];
  for (const entry of chosen) {
    const path = isInto ? joinPath(target, entry.name) : target;
    if (isSamePath(path, entry.path)) {
      throw new CommandError("File cannot be copied onto itself");
    }
    const existing = await disk.find(path);
    if (existing && !isAll) {
      const answer = await ask(`Overwrite ${path} (Yes/No/All)?`);
      isAll = /^a/i.test(answer.trim());
      if (!isAll && !isYes(answer)) continue;
    }
    await act(entry, path, existing !== null);
    done.push(entry);
  }
  return done;
};

const copy: Run = async (session, line) => {
  const { disk, write } = session;
  const copied = await transfer(session, line, async ({ path, name }, to) => {
    await disk.writeBytes(to, await disk.readBytes(path));
    if (line.parameters[0] && hasWildcards(line.parameters[0])) {
      write(`${name}\n`);
    }
  });
  write(`${`${copied.length}`.padStart(9)} file(s) copied\n`);
};

const move: Run = async (session, line) => {
  const { disk, places, folder, write } = session;
  const [from, to] = line.parameters;
  if (from && to && !hasWildcards(from)) {
    const path = await places.locate(from, folder());
    if (await places.isFolder(path)) {
      mayChange(path);
      if (isAround(path, folder())) throw new CommandError("Access denied");
      const target = await places.locate(to, folder());
      await disk.move(
        path,
        (await places.isFolder(target))
          ? joinPath(target, nameOf(path))
          : target,
      );
      write(`${path} => ${target} [ok]\n`);
      return;
    }
  }
  await transfer(session, line, async ({ path }, target, exists) => {
    if (exists) {
      // Written first, so that a problem never loses both.
      await disk.writeBytes(target, await disk.readBytes(path));
      await disk.remove(path);
    } else await disk.move(path, target);
    write(`${path} => ${target} [ok]\n`);
  });
};

const rename: Run = async ({ disk, places, folder }, { parameters }) => {
  const [from, to] = parameters;
  if (!from || !to) throw new CommandError("Required parameter missing");
  if (hasWildcards(from) || hasWildcards(to) || /[\\/:]/.test(to)) {
    throw new CommandError("Invalid parameter");
  }
  const path = await places.locate(from, folder());
  mayChange(path);
  if (isAround(path, folder())) throw new CommandError("Access denied");
  const target = joinPath(parentOf(path) ?? ROOT, to);
  const existing = await disk.find(target);
  const isTaken = existing !== null && !isSamePath(path, target);
  if (!(await disk.find(path)) || isTaken) {
    throw new CommandError("Duplicate file name or file not found");
  }
  await disk.move(path, target);
};

const type: Run = async ({ disk, places, folder, write }, line) => {
  if (line.parameters.length === 0) {
    throw new CommandError("Required parameter missing");
  }
  const path = await places.locate(line.parameters.join(" "), folder());
  const entry = await disk.find(path);
  if (!entry) throw new CommandError(`File not found - ${nameOf(path)}`);
  if (entry.kind === "folder") throw new CommandError("Access denied");
  const text = await disk.readText(path);
  write(text.endsWith("\n") ? text : `${text}\n`);
};

const LARGEST_TREE = 2000;

const tree: Run = async ({ disk, places, folder, write }, line) => {
  const { switches } = line;
  const input = line.parameters.join(" ") || ".";
  const top = await places.locate(input, folder());
  if (!(await places.isFolder(top))) throw new CommandError("Invalid path");
  const rows: string[] = [];
  const draw = async (path: FilePath, indent: string): Promise<void> => {
    const children = await disk.list(path);
    const folders = children.filter(({ kind }) => kind === "folder");
    if (switches.has("F")) {
      const line = folders.length > 0 ? "│" : " ";
      for (const { kind, name } of children) {
        if (kind === "file") rows.push(`${indent}${line}   ${name}`);
      }
    }
    for (const [index, child] of folders.entries()) {
      if (rows.length > LARGEST_TREE) return;
      const isLast = index === folders.length - 1;
      rows.push(`${indent}${isLast ? "└" : "├"}───${child.name}`);
      await draw(child.path, `${indent}${isLast ? " " : "│"}   `);
    }
  };
  await draw(top, "");
  write(
    `Directory PATH listing\nVolume Serial Number is 1998-0625\n${top}\n${rows.map((row) => `${row}\n`).join("")}`,
  );
};

const echo: Run = ({ write, isEchoOn, setEcho }, { rest }) => {
  const word = rest.trim().toLowerCase();
  if (word === "on" || word === "off") setEcho(word === "on");
  else if (rest === "") write(`ECHO is ${isEchoOn() ? "on" : "off"}\n`);
  // The sign right after it is only there to separate.
  else write(`${rest.slice(1)}\n`);
};

const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const start: Run = async (session, line) => {
  const input = line.parameters.join(" ");
  if (input === "") throw new CommandError("Required parameter missing");
  const [name = "", ...others] = line.parameters;
  const program = name.replace(/\.(exe|com|scr)$/i, "");
  const file = others.join(" ");
  const path = file
    ? await session.places.locate(file, session.folder())
    : null;
  if (session.start(program, path)) return;
  const target = await session.places.locate(input, session.folder());
  const entry = await session.disk.find(target);
  if (!entry) {
    throw new CommandError(
      `Cannot find the file '${input}' (or one of its components).`,
    );
  }
  const isOpened =
    entry.kind === "folder"
      ? session.start("explorer", entry.path)
      : session.openFile(entry.path);
  if (!isOpened) {
    throw new CommandError("There is no program to open this kind of file.");
  }
};

const nothing: Run = () => {};

const cd = {
  help: "Displays the name of or changes the current directory.\n\nCHDIR [path]\nCHDIR[..]\nCD [path]\nCD[..]",
  run: changeFolder,
};
const md = {
  help: "Creates a directory.\n\nMKDIR path\nMD path",
  run: makeFolder,
};
const rd = {
  help: "Removes (deletes) a directory.\n\nRMDIR path\nRD path",
  run: removeFolder,
};
const del = {
  help: "Deletes one or more files. They don't go to the Recycle Bin.\n\nDEL filename\nERASE filename",
  run: remove,
};
const ren = {
  help: "Renames a file or directory.\n\nRENAME filename1 filename2\nREN filename1 filename2",
  run: rename,
};

/** In the order that HELP shows them. */
export const commands: ReadonlyMap<string, Command> = new Map<string, Command>([
  ["cd", cd],
  ["chdir", cd],
  ["cls", { help: "Clears the screen.\n\nCLS", run: ({ clear }) => clear() }],
  [
    "copy",
    {
      help: "Copies one or more files to another location.\n\nCOPY source [destination] [/Y]\n\n  /Y  Doesn't ask before overwriting.",
      run: copy,
    },
  ],
  [
    "date",
    {
      help: "Displays the date.\n\nDATE",
      run: ({ now, write }) => {
        const date = now();
        write(
          `Current date is ${days[date.getDay()]} ${two(date.getMonth() + 1)}-${two(date.getDate())}-${date.getFullYear()}\n`,
        );
      },
    },
  ],
  ["del", del],
  [
    "deltree",
    {
      help: "Deletes a directory and all the subdirectories and files in it.\n\nDELTREE [/Y] path\n\n  /Y  Doesn't ask first.",
      run: removeTree,
    },
  ],
  [
    "dir",
    {
      help: "Displays a list of files and subdirectories in a directory.\n\nDIR [path][filename] [/P] [/W] [/AD] [/B]\n\n  /P   Pauses after each screenful of information.\n  /W   Uses wide list format.\n  /AD  Displays only directories.\n  /B   Uses bare format (no heading information or summary).",
      run: dir,
    },
  ],
  [
    "echo",
    {
      help: "Displays messages, or turns command-echoing on or off.\n\nECHO [ON | OFF]\nECHO [message]",
      run: echo,
    },
  ],
  ["erase", del],
  [
    "exit",
    { help: "Quits the MS-DOS Prompt.\n\nEXIT", run: ({ exit }) => exit() },
  ],
  [
    "help",
    {
      help: "Displays the commands there are.\n\nHELP",
      run: ({ write }) => {
        const names = [...commands.keys()].map((name) =>
          name.toUpperCase().padEnd(10),
        );
        const rows = Array.from(
          { length: Math.ceil(names.length / 7) },
          (_, row) =>
            names
              .slice(row * 7, row * 7 + 7)
              .join("")
              .trimEnd(),
        );
        write(
          `${rows.join("\n")}\n\nType a command with /? to read more about it.\nPrograms start by name, such as NOTEPAD, CALC, MSPAINT, WINMINE and SOL.\n`,
        );
      },
    },
  ],
  ["md", md],
  ["mkdir", md],
  [
    "move",
    {
      help: "Moves files and renames files and directories.\n\nMOVE [/Y] source destination",
      run: move,
    },
  ],
  [
    "pause",
    {
      help: "Waits for a key.\n\nPAUSE",
      run: ({ pause }) => pause(),
    },
  ],
  ["rd", rd],
  ["rem", { help: "A remark in a batch file.\n\nREM [comment]", run: nothing }],
  ["ren", ren],
  ["rename", ren],
  ["rmdir", rd],
  [
    "start",
    {
      help: "Starts a program, or opens a document or folder.\n\nSTART program [document]\nSTART document",
      run: start,
    },
  ],
  [
    "time",
    {
      help: "Displays the time.\n\nTIME",
      run: ({ now, write }) => {
        const date = now();
        write(
          `Current time is ${formatTime(date).trim().slice(0, -1)}:${two(date.getSeconds())}.${two(Math.floor(date.getMilliseconds() / 10))}${date.getHours() < 12 ? "a" : "p"}\n`,
        );
      },
    },
  ],
  [
    "tree",
    {
      help: "Graphically displays the directory structure.\n\nTREE [path] [/F]\n\n  /F  Displays the names of the files in each directory.",
      run: tree,
    },
  ],
  [
    "type",
    {
      help: "Displays the contents of a text file.\n\nTYPE filename",
      run: type,
    },
  ],
  [
    "ver",
    {
      help: "Displays the Windows version.\n\nVER",
      run: ({ write }) => write("\nWindows 98 [Version 4.10.1998]\n\n"),
    },
  ],
  [
    "vol",
    {
      help: "Displays the disk volume label and serial number.\n\nVOL",
      run: ({ write }) => write(`\n${VOLUME}\n`),
    },
  ],
]);
