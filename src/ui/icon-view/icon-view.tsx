import { clsx } from "clsx";
import {
  type CSSProperties,
  Fragment,
  type KeyboardEvent,
  type MouseEvent,
  memo,
  useEffect,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import type { Point } from "@/shared/geometry";
import type { IconName } from "@/shared/icon-name";
import { Icon, iconUrl } from "../icon/icon";
import styles from "./icon-view.module.scss";
import { NameField } from "./name-field";
import { nearestItem } from "./nearest-item";
import { type ItemDrop, useItemDrag } from "./use-item-drag";
import { useMarquee } from "./use-marquee";

export type ViewMode = "desktop" | "large" | "small" | "list" | "details";

/** Too wide for one line under an icon. "Neighborhood" still fits. */
const LONG_WORD = /[^\s-]{14}/;

export interface IconViewItem {
  readonly id: string;
  readonly name: string;
  readonly icon: IconName;
  readonly isShortcut?: boolean;
  /** Shown pale, like a file that was cut. */
  readonly isPale?: boolean;
  /** What it stands for when something is dropped on it, like a folder. */
  readonly dropTarget?: string;
  /** Can be moved around, but never into something else. */
  readonly isFixed?: boolean;
  /** One text per column after the name, shown in the details view. */
  readonly details?: readonly string[];
}

export type Selection = ReadonlySet<string>;

interface IconViewProps {
  readonly label: string;
  readonly mode: ViewMode;
  readonly items: readonly IconViewItem[];
  /** Headers of the details view. */
  readonly columns?: readonly string[];
  readonly selection: Selection;
  readonly onSelect: (selection: Selection) => void;
  readonly onOpen: (id: string) => void;
  /** A right-click, on an item or between them. The item is selected. */
  readonly onMenu?: (event: MouseEvent, id: string | null) => void;
  /** Where each item is, instead of one after the other. */
  readonly places?: ReadonlyMap<string, Point> | undefined;
  /** What the space between the items stands for. */
  readonly dropTarget?: string;
  /** Lets people drag the selected items, also into another view. */
  readonly onDrop?: (drop: ItemDrop) => void;
  /** Whether these items can be dropped there. */
  readonly canDrop?: (ids: Selection, target: string) => boolean;
  /** Takes the keyboard whenever nothing else has it. */
  readonly wantsFocus?: boolean;
  readonly renamingId?: string | null;
  /** `null` when the person cancelled. */
  readonly onRename?: (id: string, name: string | null) => void;
}

const Picture = ({
  item,
  size,
  isSelected,
}: {
  readonly item: IconViewItem;
  readonly size: 16 | 32;
  readonly isSelected: boolean;
}) => (
  <span
    className={clsx(styles.picture, item.isShortcut && styles.shortcut)}
    style={{ width: size, height: size }}
  >
    <Icon name={item.icon} size={size} />
    {(isSelected || item.dropTarget !== undefined) && (
      <span
        className={styles.tint}
        style={{ maskImage: `url("${iconUrl(item.icon, size)}")` }}
      />
    )}
  </span>
);

const styleAt = (place: Point | undefined): CSSProperties | undefined =>
  place && { position: "absolute", left: place.x, top: place.y };

const Item = memo(
  ({
    item,
    size,
    isSelected,
    showDetails,
    place,
  }: {
    readonly item: IconViewItem;
    readonly size: 16 | 32;
    readonly isSelected: boolean;
    readonly showDetails: boolean;
    readonly place?: Point | undefined;
  }) => (
    <>
      <button
        type="button"
        title={item.name}
        data-item={item.id}
        data-drop-target={item.dropTarget}
        aria-pressed={isSelected}
        className={clsx(
          styles.item,
          isSelected && styles.selected,
          item.isPale && styles.pale,
        )}
        style={styleAt(place)}
      >
        <Picture item={item} size={size} isSelected={isSelected} />
        <span
          className={clsx(
            styles.name,
            LONG_WORD.test(item.name) && styles.breaksWords,
          )}
        >
          <bdi>{item.name}</bdi>
        </span>
      </button>
      {showDetails &&
        item.details?.map((text, index) => (
          <span key={detailKey(index)} className={styles.detail}>
            {text}
          </span>
        ))}
    </>
  ),
);

const detailKey = (index: number) => `detail-${index}`;

const itemIdAt = (target: EventTarget): string | null =>
  target instanceof Element
    ? (target.closest<HTMLElement>("[data-item]")?.dataset.item ?? null)
    : null;

/** Icons to select, open and rename: the desktop, or what's in a folder. */
export const IconView = ({
  label,
  mode,
  items,
  columns = [],
  selection,
  onSelect,
  onOpen,
  onMenu,
  places,
  dropTarget,
  onDrop,
  canDrop,
  wantsFocus = false,
  renamingId = null,
  onRename,
}: IconViewProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const anchor = useRef<string | null>(null);
  const { marquee, startMarquee } = useMarquee(rootRef, selection, onSelect);
  const { drag, startDrag } = useItemDrag(rootRef, onDrop, canDrop);
  const size = mode === "desktop" || mode === "large" ? 32 : 16;
  const showDetails = mode === "details";

  // Give the keyboard back to the item once its new name is typed.
  const lastRenamed = useRef<string | null>(null);
  useEffect(() => {
    if (renamingId) lastRenamed.current = renamingId;
    else if (lastRenamed.current) {
      lastRenamed.current = null;
      rootRef.current?.focus({ preventScroll: true });
    }
  }, [renamingId]);

  // An icon that had the keyboard may just have been deleted.
  // biome-ignore lint/correctness/useExhaustiveDependencies: checks after every change of items.
  useEffect(() => {
    if (wantsFocus && document.activeElement === document.body) {
      rootRef.current?.focus({ preventScroll: true });
    }
  }, [wantsFocus, items]);

  const selectRange = (id: string) => {
    const ids = items.map((item) => item.id);
    const from = Math.max(0, ids.indexOf(anchor.current ?? ""));
    const to = ids.indexOf(id);
    onSelect(new Set(ids.slice(Math.min(from, to), Math.max(from, to) + 1)));
  };

  const dragItems = (
    event: MouseEvent<HTMLElement>,
    ids: Selection,
    onClick: () => void,
  ) => {
    const isFixed = items.some((item) => item.isFixed && ids.has(item.id));
    startDrag(event, { ids, isFixed }, onClick);
  };

  const press = (event: MouseEvent<HTMLElement>) => {
    const id = itemIdAt(event.target);
    if (!id) {
      if (event.button === 0) startMarquee(event);
      return;
    }
    if (event.shiftKey) {
      selectRange(id);
      return;
    }
    anchor.current = id;
    const isAdding = event.ctrlKey || event.metaKey;
    if (!selection.has(id)) {
      const next = new Set(isAdding ? [...selection, id] : [id]);
      onSelect(next);
      if (event.button === 0) dragItems(event, next, () => {});
    } else if (isAdding || event.button === 0) {
      // Pressing one of several may be the start of dragging them all.
      const others = [...selection].filter((other) => other !== id);
      const narrow = () => onSelect(new Set(isAdding ? others : [id]));
      if (onDrop && event.button === 0) dragItems(event, selection, narrow);
      else narrow();
    }
  };

  const handleKeys = (event: KeyboardEvent<HTMLElement>) => {
    const root = rootRef.current;
    if (!root || renamingId) return;
    const focused = itemIdAt(event.target) ?? [...selection][0] ?? null;
    if (event.key === "Enter") {
      event.preventDefault();
      for (const id of selection) onOpen(id);
      return;
    }
    if (!event.key.startsWith("Arrow") || event.altKey) return;
    event.preventDefault();
    const next = nearestItem(root, focused, event.key);
    const id = next?.dataset.item;
    if (!next || !id) return;
    next.focus();
    if (event.shiftKey) selectRange(id);
    else {
      anchor.current = id;
      onSelect(new Set([id]));
    }
  };

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={label}
      tabIndex={-1}
      data-drop-target={dropTarget}
      className={clsx(styles.view, styles[mode])}
      style={
        showDetails
          ? {
              gridTemplateColumns: `minmax(160px, max-content) repeat(${columns.length}, max-content) 1fr`,
            }
          : undefined
      }
      onMouseDown={press}
      onContextMenu={(event) => {
        if (event.target instanceof HTMLInputElement) return;
        const id = itemIdAt(event.target);
        if (!id) onSelect(new Set());
        onMenu?.(event, id);
      }}
      onDoubleClick={(event) => {
        const id = itemIdAt(event.target);
        if (id && id !== renamingId) onOpen(id);
      }}
      onKeyDown={handleKeys}
    >
      {showDetails &&
        ["Name", ...columns, ""].map((column) => (
          <span key={column} className={styles.header}>
            {column}
          </span>
        ))}
      {items.map((item) =>
        item.id === renamingId && onRename ? (
          <Fragment key={item.id}>
            <div
              className={clsx(styles.item, styles.renaming)}
              style={styleAt(places?.get(item.id))}
            >
              <Picture item={item} size={size} isSelected={false} />
              <NameField
                name={item.name}
                onDone={(name) => onRename(item.id, name)}
              />
            </div>
            {showDetails &&
              item.details?.map((text, index) => (
                <span key={detailKey(index)} className={styles.detail}>
                  {text}
                </span>
              ))}
          </Fragment>
        ) : (
          <Item
            key={item.id}
            item={item}
            size={size}
            isSelected={selection.has(item.id)}
            showDetails={showDetails}
            place={places?.get(item.id)}
          />
        ),
      )}
      {drag &&
        createPortal(
          <div className={clsx(styles.view, styles[mode], styles.dragged)}>
            {items.map((item) => {
              const from = drag.from.get(item.id);
              return (
                from && (
                  <div
                    key={item.id}
                    className={styles.item}
                    style={styleAt({
                      x: from.x + drag.by.x,
                      y: from.y + drag.by.y,
                    })}
                  >
                    <Picture item={item} size={size} isSelected={false} />
                    <span className={styles.name}>
                      <bdi>{item.name}</bdi>
                    </span>
                  </div>
                )
              );
            })}
          </div>,
          document.body,
        )}
      {marquee && (
        <div
          className={styles.marquee}
          style={{
            left: marquee.x,
            top: marquee.y,
            width: marquee.width,
            height: marquee.height,
          }}
        />
      )}
    </div>
  );
};
