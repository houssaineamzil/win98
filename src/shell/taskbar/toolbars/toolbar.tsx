import { clsx } from "clsx";
import type { ReactNode } from "react";
import type { IconName } from "@/shared/icon-name";
import { command } from "@/shared/menu";
import { contextMenu } from "@/system/context-menu";
import { Icon, useOverflow } from "@/ui";
import styles from "./toolbars.module.scss";

export interface ToolbarButton {
  readonly id: string;
  readonly name: string;
  readonly icon: IconName;
  readonly run: () => void;
}

/** One toolbar on the taskbar: a handle, its name and what's in it. */
export const Toolbar = ({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) => (
  <div className={styles.toolbar} role="toolbar" aria-label={title}>
    <span className={styles.grip} />
    <span className={styles.title}>
      <bdi>{title}</bdi>
    </span>
    {children}
  </div>
);

/** What doesn't fit is in a menu behind the arrows. */
export const ButtonToolbar = ({
  title,
  buttons,
}: {
  readonly title: string;
  readonly buttons: readonly ToolbarButton[];
}) => {
  const { barRef, fitting } = useOverflow(
    buttons.map(({ name }) => name).join(),
  );
  const hidden = buttons.slice(fitting);
  return (
    <Toolbar title={title}>
      <div ref={barRef} className={styles.buttons}>
        {buttons.map(({ id, name, icon, run }, index) => (
          <button
            key={id}
            type="button"
            data-bar-item
            className={clsx(styles.button, index >= fitting && styles.hidden)}
            onClick={run}
          >
            <Icon name={icon} size={16} />
            <bdi>{name}</bdi>
          </button>
        ))}
      </div>
      {hidden.length > 0 && (
        <button
          type="button"
          className={styles.more}
          title={`More of ${title}`}
          onClick={(event) =>
            contextMenu.open(
              event,
              hidden.map(({ name, icon, run }) => command(name, run, { icon })),
            )
          }
        >
          »
        </button>
      )}
    </Toolbar>
  );
};
