import { clsx } from "clsx";
import type { MenuEntry } from "@/shared/menu";
import { MenuButton } from "../menu-bar/menu-button";
import { OverflowButton } from "./overflow-button";
import styles from "./toolbar.module.scss";
import { useOverflow } from "./use-overflow";

/** In the order of `/toolbar.png`, which has a row per state. */
const pictures = [
  "back",
  "forward",
  "stop",
  "refresh",
  "home",
  "search",
  "favorites",
  "history",
  "print",
  "up",
  "cut",
  "copy",
  "paste",
  "undo",
  "delete",
  "properties",
  "views",
] as const;

export interface Tool {
  readonly label: string;
  readonly picture: (typeof pictures)[number];
  /** Without an action or a menu the button is shown disabled. */
  readonly onSelect?: (() => void) | undefined;
  /** Opens when the button itself is clicked. */
  readonly menu?: readonly MenuEntry[];
  /** A small arrow beside the button, with more choices. */
  readonly arrow?: {
    readonly title: string;
    readonly entries: readonly MenuEntry[];
  };
}

export type ToolbarItem = Tool | "divider";

const ToolItem = ({ tool }: { readonly tool: Tool }) => {
  const { label, picture, onSelect, menu, arrow } = tool;
  const face = (
    <>
      <span
        className={styles.picture}
        style={{ backgroundPositionX: -20 * pictures.indexOf(picture) }}
      />
      <span className={styles.label}>{label}</span>
    </>
  );
  return (
    <div className={styles.compound}>
      {menu ? (
        <MenuButton title={label} entries={menu} className={styles.tool}>
          {face}
        </MenuButton>
      ) : (
        <button
          type="button"
          title={label}
          className={styles.tool}
          disabled={!onSelect}
          onClick={onSelect}
        >
          {face}
        </button>
      )}
      {arrow && <MenuButton {...arrow} className={styles.arrow} />}
    </div>
  );
};

const itemKey = (item: ToolbarItem, index: number): string =>
  item === "divider" ? `line-${index}` : item.label;

interface ButtonBarProps {
  readonly items: readonly ToolbarItem[];
  readonly hasLabels: boolean;
}

export const ButtonBar = ({ items, hasLabels }: ButtonBarProps) => {
  const { barRef, fitting } = useOverflow(
    `${hasLabels} ${items.map(itemKey).join()}`,
  );
  const hidden = items
    .slice(fitting)
    .filter((item): item is Tool => item !== "divider");

  return (
    <div
      ref={barRef}
      className={clsx(styles.buttons, !hasLabels && styles.compact)}
    >
      {items.map((item, index) => (
        <div
          key={itemKey(item, index)}
          data-bar-item
          className={clsx(index >= fitting && styles.hidden)}
        >
          {item === "divider" ? (
            <hr className={styles.divider} />
          ) : (
            <ToolItem tool={item} />
          )}
        </div>
      ))}
      {hidden.length > 0 && (
        <OverflowButton>
          {(close) => (
            <div
              role="group"
              aria-label="More buttons"
              className={styles.overflowPanel}
              onClickCapture={({ target }) => {
                const button =
                  target instanceof Element && target.closest("button");
                // Buttons with a menu keep the panel open for it.
                if (button && !button.hasAttribute("aria-haspopup")) {
                  setTimeout(close);
                }
              }}
            >
              {hidden.map((tool) => (
                <ToolItem key={tool.label} tool={tool} />
              ))}
            </div>
          )}
        </OverflowButton>
      )}
    </div>
  );
};
