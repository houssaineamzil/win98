import { clsx } from "clsx";
import { useCallback, useEffect, useRef, useState } from "react";
import { type Menu, submenu } from "@/shared/menu";
import { OverflowButton } from "../toolbar/overflow-button";
import { useOverflow } from "../toolbar/use-overflow";
import { AccessLabel } from "./access-label";
import styles from "./menu-bar.module.scss";
import { type Describe, MenuPopup } from "./menu-popup";
import { useDismiss } from "./use-dismiss";

interface MenuBarProps {
  readonly menus: readonly Menu[];
  /** Told what the entry under the mouse does. */
  readonly onDescribe?: Describe;
}

export const MenuBar = ({ menus, onDescribe }: MenuBarProps) => {
  const [openLabel, setOpenLabel] = useState<string | null>(null);
  const isOpen = openLabel !== null;
  const close = useCallback(() => setOpenLabel(null), []);
  const { barRef, fitting } = useOverflow(
    menus.map(({ label }) => label).join(),
  );
  const menusRef = useRef<HTMLDivElement>(null);
  useDismiss(menusRef, isOpen, close);
  const hidden = menus.slice(fitting);

  useEffect(() => {
    if (!isOpen) onDescribe?.(null);
  }, [isOpen, onDescribe]);

  return (
    <div ref={menusRef} className={styles.menuBar}>
      <div ref={barRef} className={styles.menus} role="menubar">
        {menus.map(({ label, entries }, index) => (
          <div
            key={label}
            data-bar-item
            className={clsx(
              styles.menuContainer,
              index >= fitting && styles.hidden,
            )}
          >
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
              <MenuPopup
                entries={entries}
                onDone={close}
                onDescribe={onDescribe}
              />
            )}
          </div>
        ))}
      </div>
      {hidden.length > 0 && (
        <OverflowButton>
          {(closeOverflow) => (
            <MenuPopup
              align="right"
              entries={hidden.map(({ label, entries }) =>
                submenu(label, entries),
              )}
              onDone={closeOverflow}
            />
          )}
        </OverflowButton>
      )}
    </div>
  );
};
