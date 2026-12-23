import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createFileSystem, type FileSystem } from "@/system/files";
import { createDatabase } from "@/system/storage";
import { matchesPattern, shortNames } from "./names";
import { COLUMNS, emptyScreen, pagesOf, ROWS, writeTo } from "./screen";
import { createShell, Interrupted } from "./shell";

let disk: FileSystem;
let databases = 0;
let output = "";
let answers: string[] = [];
let keys = 0;
let isInterrupted = false;
const start = vi.fn((command: string) => command === "notepad");
const openFile = vi.fn(() => true);
const exit = vi.fn();
let shell: ReturnType<typeof createShell>;

/** Runs lines, and returns what the last one showed. */
const run = async (...lines: readonly string[]): Promise<string> => {
  for (const line of lines) {
    output = "";
    await shell.run(line);
  }
  return output;
};

beforeEach(async () => {
  databases += 1;
  disk = createFileSystem(createDatabase(`dos-${databases}`));
  answers = [];
  keys = 0;
  isInterrupted = false;
  vi.clearAllMocks();
  shell = createShell(
    disk,
    {
      write: (text) => {
        output += text;
      },
      clear: () => {
        output = "";
      },
      readLine: async () => {
        const answer = answers.shift();
        if (answer === undefined) throw new Interrupted();
        return answer;
      },
      readKey: async () => {
        keys += 1;
      },
      checkInterrupt: () => {
        if (isInterrupted) throw new Interrupted();
      },
    },
    { start, openFile, exit },
    () => new Date(1998, 5, 25, 14, 5, 9, 870),
  );
  await disk.createFolder("C:\\Games");
  await disk.writeText("C:\\Games\\one.txt", "first\r\nsecond\r\n");
  await disk.writeText("C:\\Games\\two.txt", "2");
  await disk.writeText("C:\\Games\\A long name.text", "long");
});

describe("moving around", () => {
  it.each([
    ["cd games", "C:\\Games>"],
    ["CD \\GAMES", "C:\\Games>"],
    ["cd my documents", "C:\\My Documents>"],
    ['cd "My Documents"', "C:\\My Documents>"],
    ["cd MYDOCU~1", "C:\\My Documents>"],
    ["cd c:games", "C:\\Games>"],
    ["cd..", "C:\\>"],
  ])("%s", async (line, prompt) => {
    expect(await run(line)).toBe("");
    expect(shell.prompt()).toBe(prompt);
  });

  it("goes up, but never out of the disk", async () => {
    await run("md games\\a", "cd games\\a", "cd...");
    expect(shell.prompt()).toBe("C:\\>");
    await run("cd games\\..\\..\\..\\games");
    expect(shell.prompt()).toBe("C:\\Games>");
  });

  it("says when there is no such place", async () => {
    expect(await run("cd nowhere")).toBe("Invalid directory\n");
    expect(await run("cd games\\one.txt")).toBe("Invalid directory\n");
    expect(await run("dir a:")).toBe("Invalid drive specification\n");
    expect(await run("d:")).toBe("Invalid drive specification\n");
    expect(await run("nothing")).toBe("Bad command or file name\n");
  });
});

describe("lists", () => {
  it("shows files with their short and long names", async () => {
    const list = await run("cd games", "dir");
    expect(list).toContain("Directory of C:\\Games\n");
    expect(list).toMatch(/^ONE {6}TXT {12}15 {2}\d\d-\d\d-\d\d .* one\.txt$/m);
    expect(list).toMatch(/^ALONGN~1 TEX .* A long name\.text$/m);
    expect(list).toContain("3 file(s)             20 bytes");
  });

  it("knows patterns, and the wide and bare forms", async () => {
    expect(await run("dir games\\t*.txt /b")).toContain("\n\ntwo.txt\n");
    expect(await run("dir/w games")).toContain("ALONGN~1.TEX    ONE.TXT");
    expect(await run("dir games\\*.exe")).toContain("File not found");
    expect(await run("tree /f games")).toContain("    one.txt\n");
  });

  it("waits after each page", async () => {
    for (let index = 0; index < 60; index += 1) {
      await disk.writeText(`C:\\Games\\file${index}.txt`, "");
    }
    await run("dir games /p");
    expect(keys).toBe(2);
    await run("dir games | more");
    expect(keys).toBe(4);
  });
});

describe("files", () => {
  it("copies, asking before it overwrites", async () => {
    await run("cd games");
    expect(await run("copy one.txt three.txt")).toContain("1 file(s) copied");
    answers = ["n"];
    expect(await run("copy two.txt three.txt")).toContain("0 file(s) copied");
    expect(await disk.readText("C:\\Games\\three.txt")).toContain("first");
    answers = ["a"];
    await run("md sub", "copy *.txt sub", "copy *.txt sub");
    expect(await disk.list("C:\\Games\\sub")).toHaveLength(3);
    expect(await run("copy one.txt one.txt")).toContain("onto itself");
  });

  it("moves and renames", async () => {
    await run("cd games", "ren one.txt first.txt", "md sub", "move *.txt sub");
    expect((await disk.list("C:\\Games\\sub")).map(({ name }) => name)).toEqual(
      ["first.txt", "two.txt"],
    );
    expect(await run("ren sub\\first.txt two.txt")).toContain("Duplicate");
    await run("move sub \\");
    expect(await disk.find("C:\\sub\\two.txt")).not.toBeNull();
  });

  it("deletes, asking before it deletes everything", async () => {
    await run("cd games", "del one.txt");
    expect(await disk.find("C:\\Games\\one.txt")).toBeNull();
    answers = ["n"];
    expect(await run("del *.*")).toContain("Are you sure");
    expect(await disk.list("C:\\Games")).toHaveLength(2);
    answers = ["y"];
    await run("del .");
    expect(await disk.list("C:\\Games")).toHaveLength(0);
  });

  it("protects what Windows needs and where someone stands", async () => {
    expect(await run('rd "My Documents"')).toBe("Access denied\n");
    expect(await run("deltree /y \\")).toBe("Access denied\n");
    expect(await run('ren "My Pictures" x')).toBe("Access denied\n");
    expect(await run("rd games")).toContain("directory not empty");
    expect(await run("cd games", "deltree /y \\games")).toBe("Access denied\n");
    answers = ["n"];
    await run("cd \\", "deltree games");
    expect(await disk.find("C:\\Games")).not.toBeNull();
    await run("deltree /y games");
    expect(await disk.find("C:\\Games")).toBeNull();
  });

  it("writes what a command shows to a file", async () => {
    await run("echo hello > a.txt", "echo again>>a.txt");
    expect(await disk.readText("C:\\a.txt")).toBe("hello\r\nagain\r\n");
    expect(await run("type a.txt")).toBe("hello\r\nagain\r\n");
    expect(await run("echo x > games")).toBe("Access denied\n");
    expect(await run("type nothing.txt")).toBe(
      "File not found - nothing.txt\n",
    );
  });
});

describe("programs", () => {
  it("starts them with a file", async () => {
    await run("notepad");
    expect(start).toHaveBeenLastCalledWith("notepad", null);
    await run("cd games", "NOTEPAD.EXE A long name.text");
    expect(start).toHaveBeenLastCalledWith(
      "notepad",
      "C:\\Games\\A long name.text",
    );
    await run("start one.txt");
    expect(openFile).toHaveBeenLastCalledWith("C:\\Games\\one.txt");
    await run("exit");
    expect(exit).toHaveBeenCalledOnce();
  });

  it("runs batch files, and stops ones that never end", async () => {
    await disk.writeText("C:\\hi.bat", "@echo off\r\necho one\r\necho two");
    expect(await run("hi")).toBe("one\ntwo\n");
    expect(await run("echo")).toBe("ECHO is on\n");
    await disk.writeText("C:\\loop.bat", "@loop");
    expect(await run("loop")).toBe("Batch file nested too deeply\n");
    isInterrupted = true;
    expect(await run("hi")).toBe("^C\n");
  });

  it("tells the date, the time and about itself", async () => {
    expect(await run("date")).toBe("Current date is Thu 06-25-1998\n");
    expect(await run("time")).toBe("Current time is 2:05:09.87p\n");
    expect(await run("ver")).toContain("Windows 98");
    expect(await run("copy /?")).toContain("COPY source [destination]");
    expect(await run("help")).toContain("DELTREE");
    expect(await run("dir | sort")).toBe("Syntax error\n");
  });
});

describe("names", () => {
  it("matches patterns, quickly", () => {
    expect(matchesPattern("Notes.TXT", "*.txt")).toBe(true);
    expect(matchesPattern("notes", "*.*")).toBe(true);
    expect(matchesPattern("notes.txt", "n?tes.*")).toBe(true);
    expect(matchesPattern("notes.txt", "n?es.*")).toBe(false);
    expect(matchesPattern("a".repeat(255), `${"*a".repeat(60)}b`)).toBe(false);
  });

  it("gives every file its own short name", () => {
    const entries = ["Program Files", "Program Data", "PROGRA~1", "a.b.c"];
    const names = [...shortNames(entries.map((name) => ({ name }))).values()];
    expect(new Set(names.map(({ name }) => name)).size).toBe(4);
  });
});

describe("the screen", () => {
  it("wraps long lines and forgets old ones", () => {
    const wide = writeTo(emptyScreen, "x".repeat(COLUMNS + 1));
    expect(wide.map((row) => row.length)).toEqual([COLUMNS, 1]);
    const long = writeTo(emptyScreen, "a\n".repeat(5_000_000));
    expect(long).toHaveLength(ROWS);
    expect(writeTo(["ab"], "\tc\u202e\u0000")).toEqual(["ab      c.."]);
    expect(pagesOf("a\n".repeat(ROWS))).toHaveLength(2);
  });
});
