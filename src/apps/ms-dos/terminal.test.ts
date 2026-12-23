import { expect, test } from "vitest";
import { createTerminal } from "./terminal";

const pressAll = (
  { press }: ReturnType<typeof createTerminal>,
  ...keys: string[]
) => {
  for (const key of keys) press(key);
};

test("keys pressed while a command runs come after it", async () => {
  const dos = createTerminal();
  pressAll(dos, "c", "l", "z", "Backspace", "s", "Enter", "d", "i");
  expect(await dos.terminal.readLine()).toBe("cls");
  const next = dos.terminal.readLine();
  expect(dos.store.getState().typed).toBe("di");
  pressAll(dos, "r", "Enter");
  expect(await next).toBe("dir");
});

test("any key goes on, and uses up only that key", async () => {
  const dos = createTerminal();
  pressAll(dos, " ", "d", "i", "r", "Enter");
  await dos.terminal.readKey();
  expect(await dos.terminal.readLine()).toBe("dir");
});

test("the arrows go through earlier lines", async () => {
  const dos = createTerminal();
  pressAll(dos, "a", "Enter", "b", "Enter");
  await dos.terminal.readLine();
  await dos.terminal.readLine();
  void dos.terminal.readLine();
  pressAll(dos, "ArrowUp", "ArrowUp", "ArrowUp");
  expect(dos.store.getState().typed).toBe("a");
  pressAll(dos, "ArrowDown");
  expect(dos.store.getState().typed).toBe("b");
  pressAll(dos, "ArrowDown");
  expect(dos.store.getState().typed).toBe("");
});

test("interrupting forgets what was typed ahead", async () => {
  const dos = createTerminal();
  pressAll(dos, "x", "Enter");
  dos.interrupt();
  const line = dos.terminal.readLine();
  expect(dos.store.getState().typed).toBe("");
  pressAll(dos, "y", "Enter");
  expect(await line).toBe("y");
});
