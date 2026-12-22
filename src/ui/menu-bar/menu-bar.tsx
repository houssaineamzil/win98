import { clsx } from "clsx";
import { useEffect, useRef, useState } from "react";
import { isEnabled, type Menu, type MenuEntry } from "@/shared/menu";
import { AccessLabel } from "./access-label";
import styles from "./menu-bar.module.scss";

interface EntryProps {
  readonly entry: MenuEntry;
  readonly onDone: () => void;
}

const Entry = ({ entry, onDone }: EntryProps) => {
  if (entry.kind === "separator") return <hr className={styles.menuDivider} />;
  return (
    <button
      type="button"
      role="menuitem"
      className={styles.menuItem}
      disabled={!isEnabled(entry)}
      onClick={() => {
        onDone();
        entry.onSelect?.();
      }}
    >
      <span className={styles.menuItemLabel}>
        <AccessLabel label={entry.label} />
      </span>
      {entry.shortcut && (
        <span className={styles.shortcut}>{entry.shortcut}</span>
      )}
    </button>
  );
};

export const MenuBar = ({ menus }: { readonly menus: readonly Menu[] }) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [openLabel, setOpenLabel] = useState<string | null>(null);
  const isOpen = openLabel !== null;
  const close = () => setOpenLabel(null);

  useEffect(() => {
    if (!isOpen) return;
    const closeFromOutside = (event: MouseEvent) => {
      const isInside =
        event.target instanceof Node && rootRef.current?.contains(event.target);
      if (!isInside) setOpenLabel(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenLabel(null);
    };
    document.addEventListener("mousedown", closeFromOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeFromOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isOpen]);

  return (
    <div ref={rootRef} className={styles.windowMenu} onMouseLeave={close}>
      <div className={styles.menuBar} role="menubar">
        {menus.map(({ label, entries }) => (
          <div key={label} className={styles.menuContainer}>
            <button
              type="button"
              className={clsx(
                styles.menuButton,
                openLabel === label && styles.active,
              )}
              onClick={() => setOpenLabel(openLabel === label ? null : label)}
              onMouseEnter={() => isOpen && setOpenLabel(label)}
              aria-expanded={openLabel === label}
              aria-haspopup="menu"
            >
              <AccessLabel label={label} />
            </button>
            {openLabel === label && (
              <div className={styles.menuDropdown} role="menu">
                {entries.map((entry, index) => (
                  <Entry
                    key={
                      entry.kind === "command" ? entry.label : `line-${index}`
                    }
                    entry={entry}
                    onDone={close}
                  />
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
