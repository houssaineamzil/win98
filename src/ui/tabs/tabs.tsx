import { clsx } from "clsx";
import { type ReactNode, useId, useState } from "react";
import styles from "./tabs.module.scss";

interface Tab {
  readonly label: string;
  readonly content: ReactNode;
}

/** Pages with their names on top, as in every Properties window. */
export const Tabs = ({ tabs }: { readonly tabs: readonly Tab[] }) => {
  const id = useId();
  const [selected, setSelected] = useState(0);

  return (
    <div className={styles.root}>
      <div
        role="tablist"
        className={styles.list}
        onKeyDown={(event) => {
          const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
          if (!step) return;
          const next = (selected + step + tabs.length) % tabs.length;
          setSelected(next);
          document.getElementById(`${id}-${next}`)?.focus();
        }}
      >
        {tabs.map(({ label }, index) => (
          <button
            key={label}
            id={`${id}-${index}`}
            type="button"
            role="tab"
            aria-selected={index === selected}
            tabIndex={index === selected ? 0 : -1}
            className={clsx(styles.tab, index === selected && styles.selected)}
            onClick={() => setSelected(index)}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        aria-labelledby={`${id}-${selected}`}
        className={styles.panel}
      >
        {tabs[selected]?.content}
      </div>
    </div>
  );
};
