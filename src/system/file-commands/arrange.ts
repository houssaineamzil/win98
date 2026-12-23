import { type FileEntry, parentOf, typeOf } from "@/system/files";

export const orders = ["name", "type", "size", "date"] as const;
export type Order = (typeof orders)[number];

export const sizeOf = ({ kind, size }: FileEntry): string =>
  kind === "folder" ? "" : `${Math.ceil(size / 1024).toLocaleString()}KB`;

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

const formatDate = (time: number): string =>
  dateFormat.format(time).replace(",", "");

export const dateOf = ({ modifiedAt }: FileEntry): string =>
  formatDate(modifiedAt);

/** For something in the Recycle Bin. */
export const deletionOf = ({ deleted }: FileEntry) => ({
  from: deleted ? (parentOf(deleted.from) ?? deleted.from) : "",
  date: deleted ? formatDate(deleted.at) : "",
});

const comparers: Record<Order, (a: FileEntry, b: FileEntry) => number> = {
  // The disk already lists names in order, and sorting keeps that order.
  name: () => 0,
  type: (a, b) => typeOf(a).localeCompare(typeOf(b)),
  size: (a, b) => a.size - b.size,
  date: (a, b) => b.modifiedAt - a.modifiedAt,
};

/** Folders always come first. */
export const arrange = (
  entries: readonly FileEntry[],
  order: Order,
): readonly FileEntry[] =>
  entries.toSorted((a, b) =>
    a.kind === b.kind ? comparers[order](a, b) : a.kind === "folder" ? -1 : 1,
  );
