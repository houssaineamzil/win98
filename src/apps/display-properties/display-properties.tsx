import { useState } from "react";
import { saveScreenSaver, useScreenSaverOptions } from "@/system/screen-saver";
import { useWindowId, windows } from "@/system/windows";
import { Button, Tabs } from "@/ui";
import { BackgroundPage } from "./background-page";
import styles from "./display-properties.module.scss";
import { ScreenSaverPage } from "./screen-saver-page";
import { useBackground } from "./use-background";

const DisplayProperties = () => {
  const windowId = useWindowId();
  const [isChanged, setIsChanged] = useState(false);
  const background = useBackground(windowId, () => setIsChanged(true));
  const [saver, setSaver] = useState(() => useScreenSaverOptions.getState());
  const { isReading } = background;
  const close = () => void windows.requestClose(windowId);

  const apply = async () => {
    setIsChanged(false);
    await saveScreenSaver(saver);
    return background.save();
  };
  const applyAndClose = async () => {
    if (await apply()) close();
  };

  return (
    <form
      noValidate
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
            content: <BackgroundPage background={background} />,
          },
          {
            label: "Screen Saver",
            content: (
              <ScreenSaverPage
                options={saver}
                onChange={(options) => {
                  setSaver(options);
                  setIsChanged(true);
                }}
              />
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
