import { createStore } from "zustand";
import { emptyScreen, type Screen, writeTo } from "./screen";
import { Interrupted, type Terminal } from "./shell";

/** `line` is for text, `key` for any key, and `null` while something runs. */
type Waiting = "line" | "key" | null;

interface TerminalState {
  readonly screen: Screen;
  readonly waiting: Waiting;
  /** The line so far. */
  readonly typed: string;
  readonly cursor: number;
}

interface Waiter {
  readonly resolve: (text: string) => void;
  readonly reject: (reason: Interrupted) => void;
}

/** What the keyboard buffer of MS-DOS could hold. */
export const LONGEST_LINE = 127;
const LONGEST_HISTORY = 50;
const EDITING_KEYS = [
  "Enter",
  "Backspace",
  "ArrowUp",
  "ArrowDown",
  "F3",
  "Escape",
];

export const isLineKey = (key: string): boolean =>
  key.length === 1 || EDITING_KEYS.includes(key);

/** What is on the screen, what is typed, and who waits for the keyboard. */
export const createTerminal = () => {
  const store = createStore<TerminalState>()(() => ({
    screen: emptyScreen,
    waiting: null,
    typed: "",
    cursor: 0,
  }));
  let waiter: Waiter | null = null;
  let isInterrupted = false;
  let history: readonly string[] = [];
  let place = 0;
  /** Keys pressed while something runs, for when it's done. */
  let buffer: string[] = [];

  const write = (text: string) =>
    store.setState(({ screen }) => ({ screen: writeTo(screen, text) }));

  const type = (typed: string, cursor = typed.length) =>
    store.setState({ typed, cursor });

  const answer = (text: string) => {
    const current = waiter;
    waiter = null;
    store.setState({ waiting: null });
    current?.resolve(text);
  };

  const recall = (step: number) => {
    const next = place + step;
    if (next < 0 || next > history.length) return;
    place = next;
    type(history[next] ?? "");
  };

  const press = (key: string) => {
    const { waiting, typed } = store.getState();
    if (waiting === null) {
      if (buffer.length < LONGEST_LINE) buffer.push(key);
    } else if (waiting === "key") answer("");
    else if (key === "Enter") {
      type("");
      answer(typed);
    } else if (key === "ArrowUp") recall(-1);
    else if (key === "ArrowDown") recall(1);
    else if (key === "F3") type(history.at(-1) ?? typed);
    else if (key === "Escape") type("");
    else if (key === "Backspace") type(typed.slice(0, -1));
    else type((typed + key).slice(0, LONGEST_LINE));
  };

  const wait = (waiting: Exclude<Waiting, null>): Promise<string> =>
    new Promise((resolve, reject) => {
      waiter = { resolve, reject };
      isInterrupted = false;
      store.setState({ waiting });
      while (waiter) {
        const key = buffer.shift();
        if (key === undefined) break;
        press(key);
      }
    });

  const terminal: Terminal = {
    write,
    clear: () => store.setState({ screen: emptyScreen }),
    readLine: async () => {
      const text = await wait("line");
      write(`${text}\n`);
      if (text.trim() !== "") {
        history = [...history, text].slice(-LONGEST_HISTORY);
      }
      place = history.length;
      return text;
    },
    readKey: async () => {
      await wait("key");
    },
    checkInterrupt: () => {
      if (!isInterrupted) return;
      isInterrupted = false;
      throw new Interrupted();
    },
  };

  return {
    store,
    terminal,
    type,
    press,
    interrupt: () => {
      buffer = [];
      type("");
      const current = waiter;
      if (!current) {
        isInterrupted = true;
        return;
      }
      waiter = null;
      store.setState({ waiting: null });
      current.reject(new Interrupted());
    },
  };
};
