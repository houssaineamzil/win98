import { useEffect, useMemo, useState } from "react";
import { useSettings } from "@/system/settings";
import { Tooltip } from "@/ui";
import styles from "./taskbar.module.scss";

/** Formats the current time, redrawing only when the text changes. */
const useFormattedNow = (format: Intl.DateTimeFormat): string | null => {
  // Empty until mounted: the server doesn't know the visitor's time.
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    const update = () => setText(format.format(Date.now()));
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [format]);
  return text;
};

export const Clock = () => {
  const { locale, hour12, timeZone } = useSettings();
  const formats = useMemo(() => {
    const time = {
      hour: "2-digit",
      minute: "2-digit",
      hour12,
      timeZone,
    } as const;
    return {
      time: new Intl.DateTimeFormat(locale, time),
      full: new Intl.DateTimeFormat(locale, {
        ...time,
        weekday: "long",
        month: "long",
        day: "2-digit",
      }),
    };
  }, [locale, hour12, timeZone]);

  const time = useFormattedNow(formats.time);
  const full = useFormattedNow(formats.full);
  return (
    <Tooltip content={full}>
      <div className={styles.time}>{time ?? "--:--"}</div>
    </Tooltip>
  );
};
