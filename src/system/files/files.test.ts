import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { createDatabase } from "@/system/storage";
import { createFileSystem, type FileSystem } from "./file-system";
import { DOCUMENTS, joinPath, parentOf, ROOT, resolvePath } from "./path";

let files: FileSystem;
let databases = 0;

const names = async (folder = DOCUMENTS) =>
  (await files.list(folder)).map((entry) => entry.name);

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
    expect(await names(ROOT)).toEqual(["My Documents", "Notes.txt"]);
    expect(await files.readText("C:\\notes.txt")).toBe("two");
  });

  it("moves a folder with everything in it", async () => {
    await files.move("C:\\My Documents\\Lyrics", "C:\\Songs");
    expect(await names(ROOT)).toEqual(["My Documents", "Songs"]);
    expect(await files.readText("C:\\Songs\\sunscreen.txt")).toBe(
      "Wear sunscreen...",
    );
    expect(await names()).toEqual(["ASCII Art"]);
  });

  it("renames a file when only the case changes", async () => {
    await files.writeText("C:\\a.txt", "x");
    await files.move("C:\\a.txt", "C:\\A.txt");
    expect(await names(ROOT)).toEqual(["My Documents", "A.txt"]);
    expect(await files.readText("C:\\A.txt")).toBe("x");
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
