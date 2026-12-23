import { useState } from "react";
import { useStore } from "zustand";
import { useWindowId, type WindowId, windows } from "@/system/windows";
import { Button } from "@/ui";
import styles from "./calculator.module.scss";
import { displayOf, newCalculator } from "./engine";
import type { CalculatorStore } from "./store";

interface StatisticsBoxProps {
  readonly store: CalculatorStore;
  readonly calculatorId: WindowId;
}

const StatisticsBox = ({ store, calculatorId }: StatisticsBoxProps) => {
  const windowId = useWindowId();
  const data = useStore(store, (calculator) => calculator.data);
  const [chosen, setChosen] = useState(0);
  const selected = Math.min(chosen, data.length - 1);

  const load = () => {
    const value = data[selected];
    if (value) store.setState({ value, entry: null, isAfterOperator: false });
  };
  const remove = () =>
    store.setState({ data: data.filter((_, index) => index !== selected) });

  return (
    <div className={styles.statistics}>
      <div className={styles.data} role="listbox" aria-label="Data">
        {data.map((value, index) => (
          <button
            // biome-ignore lint/suspicious/noArrayIndexKey: the same number can be there twice.
            key={index}
            type="button"
            role="option"
            aria-selected={index === selected}
            onClick={() => setChosen(index)}
            onDoubleClick={load}
          >
            {displayOf({ ...newCalculator, value })}
          </button>
        ))}
      </div>
      <div className={styles.dataActions}>
        <Button onClick={() => windows.focus(calculatorId)}>RET</Button>
        <Button onClick={load} disabled={data.length === 0}>
          LOAD
        </Button>
        <Button onClick={remove} disabled={data.length === 0}>
          CD
        </Button>
        <Button onClick={() => store.setState({ data: [] })}>CAD</Button>
      </div>
      <output>n={data.length}</output>
      <Button onClick={() => void windows.requestClose(windowId)}>Close</Button>
    </div>
  );
};

/** A small window of its own, so the calculator can be used beside it. */
export const openStatisticsBox = (props: StatisticsBoxProps): WindowId =>
  windows.open({
    appId: "calculator",
    title: "Statistics Box",
    icon: "calculator-1",
    size: { width: 240, height: 190 },
    features: {
      minSize: { width: 240, height: 190 },
      resizable: false,
      minimizable: true,
      maximizable: false,
    },
    content: <StatisticsBox {...props} />,
  });
