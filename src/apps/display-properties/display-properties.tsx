import { useEffect, useRef, useState } from "react";
import {
  chooseFileToOpen,
  reportFileErrors,
  showError,
} from "@/system/dialogs";
import { PICTURES, pictureTypes, useListing } from "@/system/files";
import { updateSettings, useSettings } from "@/system/settings";
import type { Settings } from "@/system/storage";
import { useWindowId, windows } from "@/system/windows";
import { Button, GroupBox, Icon, Select, Tabs } from "@/ui";
import styles from "./display-properties.module.scss";
import { Monitor } from "./monitor";
import { addPicture, PictureError, readPicture } from "./picture";
import {
  currentItem,
  fromFile,
  listItems,
  type WallpaperItem,
} from "./wallpapers";

const TITLE = "Display Properties";
const extensions = [...pictureTypes.keys()];

const displays: readonly (readonly [Settings["wallpaperStyle"], string])[] = [
  ["center", "Center"],
  ["tile", "Tile"],
  ["stretch", "Stretch"],
];

const DisplayProperties = () => {
  const windowId = useWindowId();
  const [chosen, setChosen] = useState(() =>
    currentItem(useSettings.getState()),
  );
  const [others, setOthers] = useState<readonly WallpaperItem[]>([chosen]);
  const [style, setStyle] = useState(
    () => useSettings.getState().wallpaperStyle,
  );
  const [isChanged, setIsChanged] = useState(false);
  const [isReading, setIsReading] = useState(false);
  const latest = useRef(0);
  const uploadRef = useRef<HTMLInputElement>(null);
  const chosenRef = useRef<HTMLLabelElement>(null);
  const listing = useListing(PICTURES);
  const items = listItems(
    listing.status === "ready" ? listing.entries : [],
    others,
  );
  const close = () => void windows.requestClose(windowId);

  // biome-ignore lint/correctness/useExhaustiveDependencies: only when another one is chosen, or found.
  useEffect(() => {
    chosenRef.current?.scrollIntoView({ block: "nearest" });
  }, [chosen.id, items.length]);

  /** Shows a picture once it is read. The last one that was asked for wins. */
  const show = async (read: () => Promise<WallpaperItem>) => {
    latest.current += 1;
    const request = latest.current;
    setIsReading(true);
    const item = await reportFileErrors(windowId, TITLE, async () => {
      try {
        return await read();
      } catch (error) {
        if (!(error instanceof PictureError)) throw error;
        await showError(windowId, TITLE, error.message);
        return null;
      }
    });
    if (request !== latest.current) return;
    setIsReading(false);
    if (!item) return;
    setChosen(item);
    setIsChanged(true);
  };

  const choose = (item: WallpaperItem) =>
    show(async () => {
      const { file, image } = item;
      if (image !== undefined || !file) return item;
      return { ...item, image: await readPicture(file) };
    });

  const browse = async () => {
    const path = await chooseFileToOpen(windowId, {
      fileTypes: [{ label: "Pictures", extensions }],
      folder: PICTURES,
      fileName: "",
    });
    if (!path) return;
    const item = fromFile(path);
    await show(async () => {
      const read = { ...item, image: await readPicture(path) };
      setOthers((known) => [...known, item]);
      return read;
    });
  };

  const upload = (file: File) =>
    show(async () => {
      const { path, image } = await addPicture(file);
      return { ...fromFile(path), image };
    });

  const apply = async () => {
    setIsChanged(false);
    const saved = await reportFileErrors(windowId, TITLE, async () => {
      await updateSettings({
        wallpaper: chosen.image ?? null,
        wallpaperFile: chosen.file,
        wallpaperStyle: style,
      });
      return true;
    });
    return saved ?? false;
  };

  const applyAndClose = async () => {
    if (await apply()) close();
  };

  return (
    <form
      className={styles.root}
      onSubmit={(event) => {
        event.preventDefault();
        void applyAndClose();
      }}
      onKeyDown={(event) => event.key === "Escape" && close()}
    >
      <Tabs
        tabs={[
          {
            label: "Background",
            content: (
              <>
                <Monitor image={chosen.image ?? null} style={style} />
                <GroupBox label="Wallpaper" className={styles.wallpaper}>
                  <p id={`${windowId}-hint`}>Select a picture:</p>
                  <div
                    className={styles.list}
                    role="radiogroup"
                    aria-labelledby={`${windowId}-hint`}
                  >
                    {items.map((item) => (
                      <label
                        key={item.id}
                        ref={item.id === chosen.id ? chosenRef : null}
                        title={item.file ?? undefined}
                      >
                        <input
                          type="radio"
                          name={`${windowId}-wallpaper`}
                          checked={item.id === chosen.id}
                          onChange={() => void choose(item)}
                        />
                        <Icon name={item.icon} size={16} />
                        <bdi>{item.name}</bdi>
                      </label>
                    ))}
                  </div>
                  <div className={styles.column}>
                    <Button onClick={() => void browse()}>
                      <span>
                        <u>B</u>rowse...
                      </span>
                    </Button>
                    <Button
                      title="Use a picture from your own computer"
                      onClick={() => uploadRef.current?.click()}
                    >
                      <span>
                        <u>U</u>pload...
                      </span>
                    </Button>
                    <input
                      ref={uploadRef}
                      hidden
                      type="file"
                      aria-label="Upload a picture"
                      accept={extensions.map((name) => `.${name}`).join()}
                      onChange={({ target }) => {
                        const file = target.files?.[0];
                        if (file) void upload(file);
                        // So the same file can be chosen again.
                        target.value = "";
                      }}
                    />
                    <label htmlFor={`${windowId}-display`}>Display:</label>
                    <Select
                      id={`${windowId}-display`}
                      value={style}
                      disabled={!chosen.image}
                      onChange={({ target }) => {
                        const display = displays.find(
                          ([value]) => value === target.value,
                        );
                        if (!display) return;
                        setStyle(display[0]);
                        setIsChanged(true);
                      }}
                    >
                      {displays.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </div>
                </GroupBox>
              </>
            ),
          },
        ]}
      />
      <div className={styles.buttons}>
        <Button type="submit" disabled={isReading}>
          OK
        </Button>
        <Button onClick={close}>Cancel</Button>
        <Button disabled={!isChanged || isReading} onClick={() => void apply()}>
          Apply
        </Button>
      </div>
    </form>
  );
};

export default DisplayProperties;
