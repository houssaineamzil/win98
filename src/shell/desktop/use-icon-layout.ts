import { useEffect, useEffectEvent, useMemo } from "react";
import { type Order, useDropped } from "@/system/file-commands";
import {
  DESKTOP,
  type FilePath,
  isFilePath,
  isSamePath,
  parentOf,
} from "@/system/files";
import { useWindows } from "@/system/windows";
import type { IconViewItem } from "@/ui";
import {
  loadArrangement,
  saveArrangement,
  useArrangement,
} from "./arrangement";
import {
  type Drop,
  dropFreely,
  dropInOrder,
  gridOf,
  lineUp,
  type Positions,
  placeIcons,
  placeNew,
  sortByPosition,
} from "./icon-layout";

const SCREEN = { width: 1024, height: 740 };

interface IconLayoutOptions {
  /** Every icon, in a given order. `null` is the order they come in. */
  readonly itemsBy: (order: Order | null) => readonly IconViewItem[];
  /** Whether nothing is missing because it's still being read. */
  readonly isComplete: boolean;
}

/** Where the icons of the desktop are, and everything that moves them. */
export const useIconLayout = ({ itemsBy, isComplete }: IconLayoutOptions) => {
  const { isAuto, order, positions } = useArrangement();
  const area = useWindows((state) => state.area) ?? SCREEN;

  useEffect(() => void loadArrangement(), []);

  const items = useMemo(() => {
    const inOrder = itemsBy(order);
    if (!isAuto || positions.size === 0) return inOrder;
    const byId = new Map(inOrder.map((item) => [item.id, item]));
    return sortByPosition([...byId.keys()], positions).flatMap(
      (id) => byId.get(id) ?? [],
    );
  }, [itemsBy, order, isAuto, positions]);

  const ids = useMemo(() => items.map(({ id }) => id), [items]);
  const places = useMemo(
    () => (isAuto ? undefined : placeIcons(ids, positions, area)),
    [isAuto, ids, positions, area],
  );

  const save = (next: Positions, changes: { isAuto?: boolean } = {}) =>
    saveArrangement({
      ...changes,
      order: null,
      positions: new Map([...positions, ...next]),
    });

  // A new icon stays where it appeared, also when another cell gets free.
  useEffect(() => {
    if (!places || !isComplete) return;
    const added = [...places].filter(([id]) => !positions.has(id));
    if (added.length > 0) {
      saveArrangement({ positions: new Map([...positions, ...added]) });
    }
  }, [places, positions, isComplete]);

  // The desktop starts at the corner of the screen, so places are the same.
  const receive = useEffectEvent((dropped: Positions) => {
    const added = [...dropped].filter(([path]) => {
      const parent = isFilePath(path) ? parentOf(path) : null;
      return parent && isSamePath(parent, DESKTOP);
    });
    if (places && added.length > 0) {
      save(placeNew(places, new Map(added), area));
    }
  });
  useEffect(
    () => useDropped.subscribe((dropped) => receive(dropped.places)),
    [],
  );

  return {
    items,
    /** Only without Auto Arrange. */
    places,
    order,
    isAuto,
    move: (drop: Drop) => {
      if (places) save(dropFreely(places, drop, area));
      else save(gridOf(dropInOrder(ids, drop, area), area));
    },
    arrangeBy: (next: Order) => {
      if (isAuto) saveArrangement({ order: next, positions: new Map() });
      else
        save(
          gridOf(
            itemsBy(next).map(({ id }) => id),
            area,
          ),
        );
    },
    toggleAuto: () => {
      if (isAuto) save(gridOf(ids, area), { isAuto: false });
      else saveArrangement({ isAuto: true });
    },
    lineUp: places && (() => save(lineUp(places, area))),
    /** A file with another name is another file, but the same icon. */
    keepPlace: (from: FilePath, to: FilePath) => {
      const place = positions.get(from);
      if (place) {
        saveArrangement({ positions: new Map([...positions, [to, place]]) });
      }
    },
  };
};
