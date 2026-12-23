import "fake-indexeddb/auto";
import { openDB } from "idb";
import { beforeEach, describe, expect, it } from "vitest";
import { createDatabase, type ShortcutTarget } from "@/system/storage";
import { createFileSystem, type FileSystem } from "./file-system";
import {
  DOCUMENTS,
  isSystemFolder,
  joinPath,
  parentOf,
  ROOT,
  resolvePath,
} from "./path";
import { readShortcut, shortcutText } from "./shortcut";

let files: FileSystem;
let databases = 0;

const names = async (folder = DOCUMENTS) =>
  (await files.list(folder)).map((entry) => entry.name);

/** What's on the disk besides the folders Windows itself needs. */
const ownNames = async () =>
  (await files.list(ROOT))
    .filter(({ path }) => !isSystemFolder(path))
    .map((entry) => entry.name);

beforeEach(() => {
  databases += 1;
  files = createFileSystem(createDatabase(`test-${databases}`));
});

describe("paths", () => {
  it("resolves names and absolute paths", () => {
    expect(resolvePath("a.txt", DOCUMENTS)).toBe("C:\\My Documents\\a.txt");
    expect(resolvePath("c:/Games\\x.sav", DOCUMENTS)).toBe("C:\\Games\\x.sav");
    expect(parentOf("C:\\a")).toBe(ROOT);
    expect(parentOf(ROOT)).toBeNull();
  });

  it.each([
    "",
    "  ",
    "..",
    "a/b",
    "a:b",
    "a\u0000",
    "a\u202Eb",
    "x".repeat(256),
  ])("rejects the name %j", (name) => {
    expect(() => joinPath(ROOT, name)).toThrow("A name cannot be empty");
  });
});

describe("shortcuts", () => {
  const read = (text: string, name = "a.lnk") =>
    readShortcut(name, new TextEncoder().encode(text));

  it.each<ShortcutTarget>([
    { kind: "program", id: "notepad" },
    { kind: "folder", path: ROOT },
    { kind: "folder", path: DOCUMENTS },
    { kind: "file", path: "C:\\a.txt" },
  ])("reads what it wrote: %j", (target) => {
    expect(read(shortcutText(target))).toEqual(target);
  });

  it.each([
    "",
    "hello",
    "program:../x",
    "javascript:alert(1)",
    "C:\\a*b",
    // Would go round in circles.
    "C:\\a.lnk",
    `C:\\${"x".repeat(9000)}`,
  ])("is an ordinary file with %j inside", (text) => {
    expect(read(text)).toBeUndefined();
  });

  it("stays a shortcut when copied and moved, but not under another name", async () => {
    const target = { kind: "folder", path: DOCUMENTS } as const;
    await files.writeText("C:\\a.lnk", shortcutText(target));
    await files.copy("C:\\a.lnk", "C:\\b.lnk");
    const moved = await files.move("C:\\a.lnk", "C:\\My Documents\\c.lnk");
    expect(moved.target).toEqual(target);
    expect((await files.find("C:\\b.lnk"))?.target).toEqual(target);
    const renamed = await files.move("C:\\b.lnk", "C:\\b.txt");
    expect(renamed.target).toBeUndefined();
    expect(renamed.size).toBe(16);
  });
});

describe("file system", () => {
  it("starts with the sample documents", async () => {
    expect(await names()).toEqual(["ASCII Art", "Lyrics"]);
    expect(
      await files.readText("C:\\My Documents\\ASCII Art\\facepalm.txt"),
    ).toBe("*facepalm*");
  });

  it("creates samples once, so deleted ones stay deleted", async () => {
    const name = "seed-once";
    await createFileSystem(createDatabase(name)).remove(
      "C:\\My Documents\\Lyrics",
    );
    files = createFileSystem(createDatabase(name));
    expect(await names()).toEqual(["ASCII Art"]);
  });

  it("saves and reads text", async () => {
    await files.writeText("C:\\My Documents\\é.txt", "héllo\n✓");
    expect(await files.readText("C:\\My Documents\\é.txt")).toBe("héllo\n✓");
  });

  it("ignores case when replacing a file and keeps its name", async () => {
    await files.writeText("C:\\Notes.txt", "one");
    await files.writeText("C:\\NOTES.TXT", "two");
    expect(await ownNames()).toEqual(["Notes.txt"]);
    expect(await files.readText("C:\\notes.txt")).toBe("two");
  });

  it("moves a folder with everything in it", async () => {
    await files.move("C:\\My Documents\\Lyrics", "C:\\Songs");
    expect(await ownNames()).toEqual(["Songs"]);
    expect(await files.readText("C:\\Songs\\sunscreen.txt")).toBe(
      "Wear sunscreen...",
    );
    expect(await names()).toEqual(["ASCII Art"]);
  });

  it("renames a file when only the case changes", async () => {
    await files.writeText("C:\\a.txt", "x");
    await files.move("C:\\a.txt", "C:\\A.txt");
    expect(await ownNames()).toEqual(["A.txt"]);
    expect(await files.readText("C:\\A.txt")).toBe("x");
  });

  it("copies a folder with everything in it", async () => {
    await files.copy("C:\\My Documents\\Lyrics", "C:\\Songs");
    expect(await names("C:\\Songs")).toEqual(
      await names("C:\\My Documents\\Lyrics"),
    );
    expect(await files.readText("C:\\Songs\\sunscreen.txt")).toBe(
      "Wear sunscreen...",
    );
    await expect(
      files.copy("C:\\Songs", "C:\\Songs\\Again"),
    ).rejects.toMatchObject({ code: "invalid-move" });
    await expect(files.copy("C:\\Songs", DOCUMENTS)).rejects.toMatchObject({
      code: "already-exists",
    });
  });

  it("tells who is watching about changes, and only about changes", async () => {
    let changes = 0;
    const stop = files.onChange(() => {
      changes += 1;
    });
    await files.writeText("C:\\a.txt", "x");
    await files.readText("C:\\a.txt");
    await files.remove("C:\\nope.txt").catch(() => {});
    expect(changes).toBe(1);
    stop();
    await files.remove("C:\\a.txt");
    expect(changes).toBe(1);
  });

  it("remembers where something was while it's in the Recycle Bin", async () => {
    const from = "C:\\My Documents\\Lyrics";
    await files.move(from, "C:\\Recycled\\Lyrics");
    const [deleted] = await files.list("C:\\Recycled");
    expect(deleted?.deleted?.from).toBe(from);
    // Another name in there changes nothing.
    const renamed = await files.move(
      "C:\\Recycled\\Lyrics",
      "C:\\Recycled\\Songs",
    );
    expect(renamed.deleted).toEqual(deleted?.deleted);
    const back = await files.move("C:\\Recycled\\Songs", from);
    expect(back.deleted).toBeUndefined();
    expect((await files.find(from))?.deleted).toBeUndefined();
    expect(await files.list(from)).toHaveLength(2);
  });

  it("adds the new folders to a disk from before they existed", async () => {
    const old = await openDB("old-disk", 1, {
      upgrade(database) {
        database
          .createObjectStore("entries", { keyPath: "key" })
          .createIndex("parent", "parentKey");
        database.createObjectStore("contents");
        database.createObjectStore("settings");
      },
    });
    await old.put("entries", {
      key: "c:\\",
      parentKey: "",
      path: "C:\\",
      name: "C:",
      kind: "folder",
      size: 0,
      modifiedAt: 0,
    });
    await old.put("entries", {
      key: "c:\\mine.txt",
      parentKey: "c:\\",
      path: "C:\\mine.txt",
      name: "mine.txt",
      kind: "file",
      size: 0,
      modifiedAt: 0,
    });
    old.close();
    files = createFileSystem(createDatabase("old-disk"));
    expect(await names(ROOT)).toEqual([
      "My Pictures",
      "Network Neighborhood",
      "Recycled",
      "Windows",
      "mine.txt",
    ]);
  });

  it("reports what went wrong", async () => {
    const code = (expected: string) => ({ code: expected });
    await expect(files.readText("C:\\nope.txt")).rejects.toMatchObject(
      code("not-found"),
    );
    await expect(files.writeText("C:\\no\\a.txt", "")).rejects.toMatchObject(
      code("not-found"),
    );
    await expect(files.writeText(DOCUMENTS, "")).rejects.toMatchObject(
      code("not-a-file"),
    );
    await expect(files.createFolder(DOCUMENTS)).rejects.toMatchObject(
      code("already-exists"),
    );
    await expect(
      files.move(DOCUMENTS, "C:\\My Documents\\Lyrics\\x"),
    ).rejects.toMatchObject(code("invalid-move"));
    await expect(files.remove(ROOT)).rejects.toMatchObject(
      code("invalid-move"),
    );
  });

  it("reports blocked storage", async () => {
    files = createFileSystem(() => Promise.reject(new Error("blocked")));
    await expect(files.list(ROOT)).rejects.toMatchObject({
      code: "unavailable",
    });
  });
});
