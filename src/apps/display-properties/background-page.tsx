import { useEffect, useId, useRef } from "react";
import type { Settings } from "@/system/storage";
import { Button, GroupBox, Icon, Select, Wallpaper } from "@/ui";
import styles from "./background-page.module.scss";
import { Monitor, SCREEN_WIDTH } from "./monitor";
import { type Background, pictureExtensions } from "./use-background";

const displays: readonly (readonly [Settings["wallpaperStyle"], string])[] = [
  ["center", "Center"],
  ["tile", "Tile"],
  ["stretch", "Stretch"],
];

export const BackgroundPage = ({
  background,
}: {
  readonly background: Background;
}) => {
  const { chosen, items, style, choose, browse, upload, chooseStyle } =
    background;
  const id = useId();
  const uploadRef = useRef<HTMLInputElement>(null);
  const chosenRef = useRef<HTMLLabelElement>(null);
  // As wide as the real desktop, then made smaller: every size is right.
  const width = window.innerWidth;

  // biome-ignore lint/correctness/useExhaustiveDependencies: only when another one is chosen, or found.
  useEffect(() => {
    chosenRef.current?.scrollIntoView({ block: "nearest" });
  }, [chosen.id, items.length]);

  return (
    <>
      <Monitor>
        <div
          className={styles.desktop}
          style={{ width, scale: String(SCREEN_WIDTH / width) }}
        >
          <Wallpaper image={chosen.image ?? null} style={style} />
        </div>
      </Monitor>
      <GroupBox label="Wallpaper" className={styles.wallpaper}>
        <p id={`${id}-hint`}>Select a picture:</p>
        <div
          className={styles.list}
          role="radiogroup"
          aria-labelledby={`${id}-hint`}
        >
          {items.map((item) => (
            <label
              key={item.id}
              ref={item.id === chosen.id ? chosenRef : null}
              title={item.file ?? undefined}
            >
              <input
                type="radio"
                name={`${id}-wallpaper`}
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
            accept={pictureExtensions.map((name) => `.${name}`).join()}
            onChange={({ target }) => {
              const file = target.files?.[0];
              if (file) void upload(file);
              // So the same file can be chosen again.
              target.value = "";
            }}
          />
          <label htmlFor={`${id}-display`}>Display:</label>
          <Select
            id={`${id}-display`}
            value={style}
            disabled={!chosen.image}
            onChange={({ target }) => {
              const display = displays.find(
                ([value]) => value === target.value,
              );
              if (!display) return;
              chooseStyle(display[0]);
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
  );
};
