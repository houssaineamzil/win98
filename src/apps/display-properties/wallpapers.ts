import type { IconName } from "@/shared/icon-name";
import { iconFor } from "@/system/apps";
import {
  extensionOf,
  type FileEntry,
  type FilePath,
  isSamePath,
  nameOf,
  pictureTypes,
} from "@/system/files";
import type { Settings } from "@/system/storage";

/** One line of the list. */
export interface WallpaperItem {
  readonly id: string;
  readonly name: string;
  readonly icon: IconName;
  /** `undefined` until its file is read. */
  readonly image?: string | null;
  readonly file: FilePath | null;
}

type Current = Pick<Settings, "wallpaper" | "wallpaperFile">;

const NONE: WallpaperItem = {
  id: "none",
  name: "(None)",
  icon: "no-0",
  image: null,
  file: null,
};

const builtIn = (name: string, image: string): WallpaperItem => ({
  id: image,
  name,
  icon: "paint_file-1",
  image,
  file: null,
});

const always = [
  NONE,
  builtIn("Clouds", "/wallpapers/official.webp"),
  builtIn("Windows 98", "/wallpapers/sky.jpg"),
  builtIn("Windows Logo", "/wallpapers/blue.webp"),
];

export const fromFile = (path: FilePath): WallpaperItem => ({
  id: path.toLowerCase(),
  name: nameOf(path),
  icon: iconFor({ kind: "file", name: nameOf(path), path }),
  file: path,
});

/** What is on the desktop now. */
export const currentItem = ({
  wallpaper,
  wallpaperFile,
}: Current): WallpaperItem =>
  always.find(({ image }) => image === wallpaper) ??
  (wallpaperFile
    ? { ...fromFile(wallpaperFile), image: wallpaper }
    : { ...builtIn("Drawing from Paint", ""), image: wallpaper });

/** Windows' own, everything in My Pictures, and what was found elsewhere. */
export const listItems = (
  pictures: readonly FileEntry[],
  others: readonly WallpaperItem[],
): readonly WallpaperItem[] => {
  const found = pictures
    .filter(
      ({ kind, name }) =>
        kind === "file" && pictureTypes.has(extensionOf(name)),
    )
    .map(({ path }) => fromFile(path));
  const listed = [...always, ...found];
  const isNew = ({ id, file }: WallpaperItem, index: number) =>
    !listed.some(
      (item) =>
        item.id === id || (file && item.file && isSamePath(item.file, file)),
    ) && others.findIndex((other) => other.id === id) === index;
  return [...listed, ...others.filter(isNew)];
};
