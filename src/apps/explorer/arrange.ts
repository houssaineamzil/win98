import { extensionOf, type FileEntry } from "@/system/files";

export type Order = "name" | "type" | "size" | "date";

export const typeOf = ({ kind, name }: FileEntry): string => {
  if (kind === "folder") return "File Folder";
  const extension = extensionOf(name).toUpperCase();
  if (extension === "TXT") return "Text Document";
  return extension ? `${extension} File` : "File";
};

export const sizeOf = ({ kind, size }: FileEntry): string =>
  kind === "folder" ? "" : `${Math.ceil(size / 1024).toLocaleString()}KB`;

const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

export const dateOf = ({ modifiedAt }: FileEntry): string =>
  dateFormat.format(modifiedAt).replace(",", "");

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
