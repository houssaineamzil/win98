import {
  extensionOf,
  type FilePath,
  files,
  freePath,
  nameOf,
  numbered,
  PICTURES,
  pictureTypes,
} from "@/system/files";

/** What went wrong, in words for the person. */
export class PictureError extends Error {
  override readonly name = "PictureError";
}

const MAX_BYTES = 25 * 1024 * 1024;
/** Kept as it is up to here, so small drawings stay sharp. */
const SMALL_BYTES = 2 * 1024 * 1024;
/** More than this can't be seen, and makes starting slower. */
const LONGEST_SIDE = 2560;

/** The size that fits, with the same proportions. */
export const shrink = (
  width: number,
  height: number,
): { readonly width: number; readonly height: number } => {
  const scale = Math.min(1, LONGEST_SIDE / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
};

const toAddress = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new PictureError("The picture cannot be read."));
    reader.onerror = () =>
      reject(new PictureError("The picture cannot be read."));
    reader.readAsDataURL(blob);
  });

/** A copy of the picture, so the wallpaper stays when the file is deleted. */
const toImage = async (
  name: string,
  bytes: Uint8Array<ArrayBuffer>,
): Promise<string> => {
  const type = pictureTypes.get(extensionOf(name));
  if (!type) throw new PictureError(`${name}\nThis is not a picture.`);
  if (bytes.length > MAX_BYTES) {
    throw new PictureError(`${name}\nThe picture is larger than 25 MB.`);
  }
  const blob = new Blob([bytes], { type });
  const picture = await createImageBitmap(blob).catch(() => {
    throw new PictureError(
      `${name}\nThe picture is damaged, or of a type that cannot be shown.`,
    );
  });
  try {
    const size = shrink(picture.width, picture.height);
    if (size.width === picture.width && bytes.length <= SMALL_BYTES) {
      return await toAddress(blob);
    }
    const canvas = document.createElement("canvas");
    Object.assign(canvas, size);
    canvas.getContext("2d")?.drawImage(picture, 0, 0, size.width, size.height);
    const smaller = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.9),
    );
    if (!smaller) throw new PictureError(`${name}\nThe picture is too large.`);
    return await toAddress(smaller);
  } finally {
    picture.close();
  }
};

export const readPicture = async (path: FilePath): Promise<string> =>
  toImage(nameOf(path), await files.readBytes(path));

/** Puts a picture from the person's own computer in My Pictures. */
export const addPicture = async (
  file: File,
): Promise<{ readonly path: FilePath; readonly image: string }> => {
  // Before reading, so a huge file doesn't fill the memory.
  if (file.size > MAX_BYTES) {
    throw new PictureError(`${file.name}\nThe picture is larger than 25 MB.`);
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const image = await toImage(file.name, bytes);
  const path = await freePath(PICTURES, numbered(file.name));
  return { path: (await files.writeBytes(path, bytes)).path, image };
};
