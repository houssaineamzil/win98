import { Suspense, useId, useMemo } from "react";
import { listScreenSavers } from "@/system/apps";
import {
  LONGEST_WAIT,
  type ScreenSaverOptions,
  SHORTEST_WAIT,
} from "@/system/screen-saver";
import { Button, Checkbox, GroupBox, Icon, Select, SpinBox } from "@/ui";
import { Monitor } from "./monitor";
import styles from "./screen-saver-page.module.scss";

interface ScreenSaverPageProps {
  readonly options: ScreenSaverOptions;
  readonly onChange: (options: ScreenSaverOptions) => void;
}

export const ScreenSaverPage = ({
  options,
  onChange,
}: ScreenSaverPageProps) => {
  const id = useId();
  const savers = listScreenSavers();
  const chosen = savers.find((saver) => saver.id === options.appId);
  // The same one until another is chosen, or it would start over.
  const preview = useMemo(() => chosen?.renderScreenSaver?.(), [chosen]);

  return (
    <>
      <Monitor>
        <Suspense>{preview}</Suspense>
      </Monitor>
      <GroupBox label="Screen Saver" className={styles.group}>
        <div className={styles.row}>
          <Select
            aria-label="Screen Saver"
            className={styles.savers}
            value={chosen?.id ?? ""}
            onChange={({ target }) =>
              onChange({ ...options, appId: target.value || null })
            }
          >
            <option value="">(None)</option>
            {savers.map((saver) => (
              <option key={saver.id} value={saver.id}>
                {saver.name}
              </option>
            ))}
          </Select>
          <Button disabled>Settings...</Button>
          <Button disabled={!chosen} onClick={() => chosen?.open()}>
            <span>
              Pre<u>v</u>iew
            </span>
          </Button>
        </div>
        <div className={styles.row}>
          <label className={styles.password}>
            <Checkbox disabled />
            <span>Password protected</span>
          </label>
          <Button disabled>Change...</Button>
          <span className={styles.wait}>
            <label htmlFor={`${id}-wait`}>
              <u>W</u>ait:
            </label>
            <SpinBox
              id={`${id}-wait`}
              min={SHORTEST_WAIT}
              max={LONGEST_WAIT}
              disabled={!chosen}
              value={options.minutes}
              onChange={(minutes) => onChange({ ...options, minutes })}
            />
            minutes
          </span>
        </div>
      </GroupBox>
      <GroupBox
        label="Energy saving features of monitor"
        className={styles.group}
      >
        <div className={styles.row}>
          <Icon name="standby_monitor_moon-1" />
          <p>To adjust the power settings for your monitor, click Settings.</p>
          <Button disabled>Settings...</Button>
        </div>
      </GroupBox>
    </>
  );
};
