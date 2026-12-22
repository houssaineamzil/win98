import type { IconName } from "@/shared/icon-name";
import type { MenuEntry } from "@/shared/menu";
import { Icon } from "../icon/icon";
import { MenuButton } from "../menu-bar/menu-button";
import styles from "./toolbar.module.scss";

interface AddressBarProps {
  readonly icon: IconName;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly onSubmit: () => void;
  /** What the arrow at the end of the field offers. */
  readonly choices: {
    readonly title: string;
    readonly entries: readonly MenuEntry[];
  };
}

export const AddressBar = ({
  icon,
  value,
  onChange,
  onSubmit,
  choices,
}: AddressBarProps) => (
  <form
    className={styles.address}
    onSubmit={(event) => {
      event.preventDefault();
      onSubmit();
    }}
  >
    Address
    <div className={styles.addressField}>
      <Icon name={icon} size={16} />
      <input
        type="text"
        aria-label="Address"
        value={value}
        maxLength={2048}
        autoComplete="off"
        spellCheck={false}
        onChange={(event) => onChange(event.target.value)}
        onFocus={(event) => event.target.select()}
        onMouseDown={(event) => {
          // The first click selects everything, the next one places the caret.
          if (document.activeElement === event.currentTarget) return;
          event.preventDefault();
          event.currentTarget.focus();
        }}
        onKeyDown={(event) => {
          // Copying or deleting text here is not about the window's content.
          const isTextKey = !event.altKey && !/^F\d/.test(event.key);
          if (isTextKey) event.stopPropagation();
        }}
      />
      <MenuButton {...choices} className={styles.addressArrow} align="right" />
    </div>
  </form>
);
