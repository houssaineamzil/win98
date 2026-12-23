import { clsx } from "clsx";
import { use, useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "zustand";
import {
  useContentSize,
  useWindowId,
  useWindowKeys,
  useWindowMenus,
  useWindows,
  type WindowId,
  windows,
} from "@/system/windows";
import { Button, Checkbox, Radio } from "@/ui";
import styles from "./calculator.module.scss";
import {
  type Base,
  type Calculator as CalculatorState,
  changeView,
  configure,
  displayOf,
  enterNumber,
  type Key,
  press,
  type WordSize,
} from "./engine";
import type { Angle } from "./functions";
import {
  isUsable,
  type KeypadButton,
  scientificButtons,
  standardButtons,
} from "./keypad";
import { keyForPress, keysIn } from "./keys";
import { createCalculatorMenus } from "./menus";
import { openStatisticsBox } from "./statistics-box";
import { createCalculatorStore, savedView, saveView } from "./store";

const sizes = {
  standard: { width: 256, height: 209 },
  scientific: { width: 467, height: 284 },
} as const;

const LONGEST_PASTE = 1000;

/** F5 to F8, like in Windows. */
const bases: readonly (readonly [Base, string, string])[] = [
  [16, "Hex", "F5"],
  [10, "Dec", "F6"],
  [8, "Oct", "F7"],
  [2, "Bin", "F8"],
];
const angles: readonly (readonly [Angle, string])[] = [
  ["degrees", "Degrees"],
  ["radians", "Radians"],
  ["gradients", "Gradients"],
];
const wordSizes: readonly (readonly [WordSize, string])[] = [
  [64, "Qword"],
  [32, "Dword"],
  [16, "Word"],
  [8, "Byte"],
];

interface ChoiceProps<Value> {
  readonly name: string;
  readonly choices: readonly (readonly [Value, string, ...string[]])[];
  readonly value: Value;
  readonly onChange: (value: Value) => void;
}

function Choice<Value extends string | number>({
  name,
  choices,
  value,
  onChange,
}: ChoiceProps<Value>) {
  const windowId = useWindowId();
  return (
    <div className={styles.group} role="radiogroup" aria-label={name}>
      {choices.map(([choice, label]) => (
        <label key={choice}>
          <Radio
            name={`${name} ${windowId}`}
            checked={choice === value}
            onChange={() => onChange(choice)}
          />
          {label}
        </label>
      ))}
    </div>
  );
}

const Calculator = () => {
  const windowId = useWindowId();
  const view = use(savedView);
  const [store] = useState(() => createCalculatorStore(view));
  const calculator = useStore(store);
  const rootRef = useRef<HTMLDivElement>(null);
  const statisticsRef = useRef<WindowId | null>(null);
  const isScientific = calculator.view === "scientific";

  const change = (next: CalculatorState) => store.setState(next);
  const pressKey = (key: Key) => change(press(store.getState(), key));

  const showStatistics = () => {
    const open = statisticsRef.current;
    if (open && useWindows.getState().windows[open]) windows.focus(open);
    else {
      statisticsRef.current = openStatisticsBox({
        store,
        calculatorId: windowId,
      });
    }
  };
  useEffect(
    () => () => {
      if (statisticsRef.current) {
        void windows.requestClose(statisticsRef.current);
      }
    },
    [],
  );

  useContentSize(sizes[calculator.view]);
  useWindowMenus(
    useMemo(
      () =>
        createCalculatorMenus(windowId, calculator.view, {
          copy: () => {
            const text = displayOf(store.getState()).replace(/\.$/, "");
            // Rejected when the browser doesn't allow it.
            void navigator.clipboard.writeText(text).catch(() => {});
          },
          paste: async () => {
            const text = await navigator.clipboard.readText().catch(() => "");
            const current = store.getState();
            store.setState(
              enterNumber(current, text) ??
                keysIn(text.slice(0, LONGEST_PASTE), current.view).reduce(
                  press,
                  current,
                ),
            );
          },
          changeView: (next) => {
            store.setState(changeView(store.getState(), next));
            saveView(next);
          },
        }),
      [windowId, store, calculator.view],
    ),
  );

  useWindowKeys(rootRef, (event) => {
    const base = isScientific && bases.find(([, , name]) => name === event.key);
    if (base) change(configure(store.getState(), { base: base[0] }));
    const key = keyForPress(event, calculator.view);
    if (key) pressKey(key);
    // Otherwise Enter also clicks the last button, and F5 starts over.
    if (base || key) event.preventDefault();
  });

  const depth = calculator.pending.length - 1;
  const hasMemory = calculator.memory.digits !== 0n;
  const buttons = isScientific ? scientificButtons : standardButtons;

  const pressButton = ({ key }: KeypadButton) =>
    key === "statistics" ? showStatistics() : pressKey(key);

  return (
    <div
      ref={rootRef}
      className={clsx(styles.root, isScientific && styles.scientific)}
    >
      <output className={styles.display} aria-label="Display">
        {displayOf(calculator)}
      </output>
      {isScientific && (
        <div className={styles.settings}>
          <Choice
            name="Number system"
            choices={bases}
            value={calculator.base}
            onChange={(base) => change(configure(calculator, { base }))}
          />
          {calculator.base === 10 ? (
            <Choice
              name="Angle"
              choices={angles}
              value={calculator.angle}
              onChange={(angle) => change(configure(calculator, { angle }))}
            />
          ) : (
            <Choice
              name="Size"
              choices={wordSizes}
              value={calculator.wordSize}
              onChange={(wordSize) =>
                change(configure(calculator, { wordSize }))
              }
            />
          )}
        </div>
      )}
      <div className={styles.editing}>
        {isScientific && (
          <>
            <div className={styles.group}>
              <label>
                <Checkbox
                  checked={calculator.isInverse}
                  onChange={() => pressKey({ kind: "inverse" })}
                />
                Inv
              </label>
              <label>
                <Checkbox
                  checked={calculator.isHyperbolic}
                  onChange={() => pressKey({ kind: "hyperbolic" })}
                />
                Hyp
              </label>
            </div>
            <output className={styles.indicator} aria-label="Parentheses">
              {depth > 0 && `(=${depth}`}
            </output>
          </>
        )}
        <output className={styles.indicator} aria-label="Memory">
          {hasMemory && "M"}
        </output>
        <Button onClick={() => pressKey({ kind: "backspace" })}>
          Backspace
        </Button>
        <Button onClick={() => pressKey({ kind: "clearEntry" })}>CE</Button>
        <Button onClick={() => pressKey({ kind: "clear" })}>C</Button>
      </div>
      <div className={styles.keys}>
        {buttons.map((button) => (
          <Button
            key={button.label}
            className={styles[button.color]}
            style={{ gridColumn: button.column, gridRow: button.row }}
            aria-label={button.name}
            disabled={
              !isUsable(button.key, calculator.base, calculator.data.length > 0)
            }
            onClick={() => pressButton(button)}
          >
            {button.label}
          </Button>
        ))}
      </div>
    </div>
  );
};

export default Calculator;
