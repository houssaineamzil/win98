import { clsx } from "clsx";
import {
  Fragment,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useTaskbar } from "@/system/taskbar";
import { Icon, useMenuKeyboard } from "@/ui";
import styles from "./start-menu.module.scss";
import { type StartMenuItem, startMenuItems } from "./start-menu-items";

const HOVER_DELAY_MS = 100;

type Folder = Extract<StartMenuItem, { kind: "folder" }>;

interface ItemProps<Item extends StartMenuItem> {
  readonly item: Item;
  readonly iconSize: 16 | 32;
  readonly onDone: () => void;
}

const FolderItem = ({
  item,
  iconSize,
  isOpen,
  onToggle,
  onDone,
}: ItemProps<Folder> & {
  readonly isOpen: boolean;
  readonly onToggle: (isOpen: boolean) => void;
}) => {
  const timer = useRef<number>(undefined);
  const cancelHover = () => window.clearTimeout(timer.current);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <div
      className={styles.menuItemWrapper}
      onMouseLeave={() => {
        cancelHover();
        onToggle(false);
      }}
    >
      <button
        type="button"
        className={styles.menuItem}
        data-submenu-open={isOpen}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        // A click without a mouse is the keyboard, which can close it again.
        onClick={({ detail }) => onToggle(detail > 0 || !isOpen)}
        onMouseEnter={() => {
          timer.current = window.setTimeout(
            () => onToggle(true),
            HOVER_DELAY_MS,
          );
        }}
        onMouseLeave={cancelHover}
      >
        <Icon
          name={item.icon}
          size={iconSize}
          className={styles.menuItemIcon}
        />
        <span className={styles.menuItemLabel}>{item.title}</span>
        <span className={styles.menuItemArrow} />
      </button>
      {isOpen && (
        <div className={styles.submenu} data-menu="list">
          {item.items.length === 0 ? (
            <button
              type="button"
              className={clsx(styles.menuItem, styles.noIcon)}
              disabled
            >
              <span className={styles.menuItemLabel}>(Empty)</span>
            </button>
          ) : (
            <Items items={item.items} iconSize={16} onDone={onDone} />
          )}
        </div>
      )}
    </div>
  );
};

const CommandItem = ({
  item,
  iconSize,
  onDone,
}: ItemProps<Extract<StartMenuItem, { kind: "command" }>>) => (
  <button
    type="button"
    className={styles.menuItem}
    disabled={!item.run}
    onClick={() => {
      onDone();
      item.run?.();
    }}
  >
    <Icon name={item.icon} size={iconSize} className={styles.menuItemIcon} />
    <span className={styles.menuItemLabel}>{item.title}</span>
  </button>
);

interface ItemsProps {
  readonly items: readonly StartMenuItem[];
  readonly iconSize: 16 | 32;
  readonly onDone: () => void;
}

/** One level of the menu. Only one of its folders is open at a time. */
const Items = ({ items, iconSize, onDone }: ItemsProps) => {
  const [openFolder, setOpenFolder] = useState<string | null>(null);

  const renderItem = (item: StartMenuItem) => {
    switch (item.kind) {
      case "separator":
        return <hr className={styles.dividerHorizontal} />;
      case "folder":
        return (
          <FolderItem
            item={item}
            iconSize={iconSize}
            isOpen={openFolder === item.title}
            onToggle={(isOpen) => setOpenFolder(isOpen ? item.title : null)}
            onDone={onDone}
          />
        );
      case "command":
        return <CommandItem item={item} iconSize={iconSize} onDone={onDone} />;
    }
  };

  return items.map((item, index) => (
    <Fragment key={item.kind === "separator" ? `line-${index}` : item.title}>
      {renderItem(item)}
    </Fragment>
  ));
};

interface StartMenuProps {
  /** Clicks inside this element don't count as clicking away. */
  readonly containerRef: RefObject<HTMLElement | null>;
  readonly onClose: () => void;
}

export const StartMenu = ({
  containerRef,
  onClose: closeMenu,
}: StartMenuProps) => {
  const menuRef = useRef<HTMLElement>(null);
  const returnKeyboard = useMenuKeyboard(menuRef);
  const onClose = useCallback(() => {
    returnKeyboard();
    closeMenu();
  }, [returnKeyboard, closeMenu]);
  const hasSmallIcons = useTaskbar((state) => state.hasSmallIcons);
  useEffect(() => {
    const closeFromOutside = (event: MouseEvent) => {
      const isInside =
        event.target instanceof Node &&
        containerRef.current?.contains(event.target);
      if (!isInside) onClose();
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      // With Ctrl it is the key that opens this menu, and closes it again.
      if (event.key === "Escape" && !event.ctrlKey) onClose();
    };
    // Clicking into an embedded page only shows up as losing focus.
    window.addEventListener("blur", onClose);
    document.addEventListener("mousedown", closeFromOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      window.removeEventListener("blur", onClose);
      document.removeEventListener("mousedown", closeFromOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [containerRef, onClose]);

  return (
    <nav
      ref={menuRef}
      className={styles.startMenu}
      aria-label="Start menu"
      onMouseOver={({ target, currentTarget }) => {
        // Only one item is highlighted: the mouse takes over from the keys.
        if (!currentTarget.contains(document.activeElement)) return;
        if (target instanceof Element) target.closest("button")?.focus();
      }}
    >
      <div className={styles.startMenuContent} data-menu="list">
        <Items
          items={startMenuItems}
          iconSize={hasSmallIcons ? 16 : 32}
          onDone={onClose}
        />
      </div>
    </nav>
  );
};
