import { clsx } from "clsx";
import { useCallback, useEffect, useRef, useState } from "react";
import { type Menu, submenu } from "@/shared/menu";
import { OverflowButton } from "../toolbar/overflow-button";
import { useOverflow } from "../toolbar/use-overflow";
import { AccessLabel } from "./access-label";
import styles from "./menu-bar.module.scss";
import { handleMenuKeys } from "./menu-keys";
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
  const { barRef, fitting } = useOverflow(
    menus.map(({ label }) => label).join(),
  );
  const menusRef = useRef<HTMLDivElement>(null);
  /** What had the keyboard before the menus. */
  const returnTo = useRef<HTMLElement | null>(null);
  const isInMenus = (element: Element | null) =>
    menusRef.current?.contains(element) === true;
  const rememberFocus = () => {
    const { activeElement } = document;
    if (activeElement instanceof HTMLElement && !isInMenus(activeElement)) {
      returnTo.current = activeElement;
    }
  };
  const close = useCallback(() => {
    setOpenLabel(null);
    // Something else may have taken the keyboard already.
    const { activeElement } = document;
    if (
      activeElement instanceof HTMLElement &&
      menusRef.current?.contains(activeElement)
    ) {
      if (returnTo.current) returnTo.current.focus();
      else activeElement.blur();
    }
    returnTo.current = null;
  }, []);
  useDismiss(menusRef, isOpen, close);
  const hidden = menus.slice(fitting);

  useEffect(() => {
    if (!isOpen) onDescribe?.(null);
  }, [isOpen, onDescribe]);

  return (
    <div
      ref={menusRef}
      role="presentation"
      className={styles.menuBar}
      onMouseDownCapture={rememberFocus}
      onFocus={({ relatedTarget }) => {
        if (relatedTarget instanceof HTMLElement && !isInMenus(relatedTarget)) {
          returnTo.current = relatedTarget;
        }
      }}
      onKeyDown={(event) => {
        // An open menu closes by itself.
        if (event.key === "Escape" && !isOpen) close();
        else handleMenuKeys(event);
      }}
    >
      <div ref={barRef} className={styles.menus} role="menubar" data-menu="bar">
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
              onClick={() => {
                rememberFocus();
                if (openLabel === label) close();
                else setOpenLabel(label);
              }}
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
