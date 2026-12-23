import { clsx } from "clsx";
import {
  Fragment,
  type SyntheticEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  isEnabled,
  type MenuCommand,
  type MenuEntry,
  type Submenu,
} from "@/shared/menu";
import { Icon } from "../icon/icon";
import { AccessLabel } from "./access-label";
import styles from "./menu-bar.module.scss";

/** Told what an entry does, or `null` once no menu is open. */
export type Describe = (description: string | null) => void;

interface PopupOptions {
  /** `right` lines up the right edges, and opens submenus to the left. */
  readonly align?: "left" | "right";
  readonly onDescribe?: Describe | undefined;
}

const roles = {
  none: "menuitem",
  check: "menuitemcheckbox",
  bullet: "menuitemradio",
} as const;

const CommandItem = ({
  entry,
  onDone,
}: {
  readonly entry: MenuCommand;
  readonly onDone: () => void;
}) => (
  <button
    type="button"
    role={roles[entry.mark ?? "none"]}
    aria-checked={entry.mark ? true : undefined}
    className={clsx(
      styles.menuItem,
      entry.mark && styles[entry.mark],
      entry.isDefault && styles.default,
    )}
    disabled={!isEnabled(entry)}
    onClick={() => {
      onDone();
      entry.onSelect?.();
    }}
  >
    {entry.icon && (
      <Icon name={entry.icon} size={16} className={styles.menuIcon} />
    )}
    <AccessLabel label={entry.label} />
    {(entry.shortcut ?? entry.shortcutLabel) && (
      <span>{entry.shortcut ?? entry.shortcutLabel}</span>
    )}
  </button>
);

const SubmenuItem = ({
  entry,
  isOpen,
  onToggle,
  onDone,
  ...options
}: PopupOptions & {
  readonly entry: Submenu;
  readonly isOpen: boolean;
  readonly onToggle: (isOpen: boolean) => void;
  readonly onDone: () => void;
}) => (
  <div className={styles.submenu}>
    <button
      type="button"
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={isOpen}
      className={clsx(styles.menuItem, styles.folder, isOpen && styles.active)}
      // A click without a mouse is the keyboard, which can close it again.
      onClick={({ detail }) => onToggle(detail > 0 || !isOpen)}
    >
      <AccessLabel label={entry.label} />
    </button>
    {isOpen && (
      <MenuPopup
        isSubmenu
        entries={entry.entries}
        onDone={onDone}
        {...options}
      />
    )}
  </div>
);

interface MenuPopupProps extends PopupOptions {
  readonly entries: readonly MenuEntry[];
  readonly onDone: () => void;
  readonly isSubmenu?: boolean;
}

/** A list of commands. Its parent decides where it opens. */
export const MenuPopup = ({
  entries,
  onDone,
  align: wantedAlign = "left",
  onDescribe,
  isSubmenu = false,
}: MenuPopupProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [moveUp, setMoveUp] = useState(0);
  const align = isFlipped ? "right" : wantedAlign;
  const [openLabel, setOpenLabel] = useState<string | null>(null);

  // Keeps a submenu on the screen.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!isSubmenu || !root) return;
    const { right, bottom } = root.getBoundingClientRect();
    if (right > window.innerWidth) setIsFlipped(true);
    setMoveUp(Math.max(0, bottom - window.innerHeight));
  }, [isSubmenu]);

  const describe =
    (description = "") =>
    (event: SyntheticEvent) => {
      event.stopPropagation();
      onDescribe?.(description);
    };
  // Whichever entry is under the mouse decides which submenu is open.
  const hover = (label: string | null, description?: string) => ({
    onMouseOver: (event: SyntheticEvent<HTMLElement>) => {
      setOpenLabel(label);
      describe(description)(event);
      // Only one entry is ever highlighted: the mouse takes over from the keys.
      if (rootRef.current?.contains(document.activeElement)) {
        event.currentTarget.querySelector("button")?.focus();
      }
    },
    onFocus: describe(description),
  });

  const renderEntry = (entry: MenuEntry) => {
    switch (entry.kind) {
      case "separator":
        return <hr className={styles.menuDivider} />;
      case "command":
        return (
          <div className={styles.row} {...hover(null, entry.description)}>
            <CommandItem entry={entry} onDone={onDone} />
          </div>
        );
      case "submenu":
        return (
          <div
            className={styles.row}
            {...hover(entry.label, entry.description)}
          >
            <SubmenuItem
              entry={entry}
              isOpen={openLabel === entry.label}
              onToggle={(isOpen) => setOpenLabel(isOpen ? entry.label : null)}
              onDone={onDone}
              align={align}
              onDescribe={onDescribe}
            />
          </div>
        );
    }
  };

  return (
    <div
      ref={rootRef}
      style={{ marginTop: -moveUp }}
      className={clsx(styles.menuDropdown, align === "right" && styles.right)}
      role="menu"
      data-menu="list"
    >
      {entries.map((entry, index) => (
        <Fragment key={entryKey(entry, index)}>{renderEntry(entry)}</Fragment>
      ))}
    </div>
  );
};

/** Entries never move, and an address can be in the history twice. */
const entryKey = (entry: MenuEntry, index: number): string =>
  entry.kind === "separator" ? `line-${index}` : `${index}-${entry.label}`;
