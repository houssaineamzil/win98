import { type ReactNode, useState } from "react";
import { type TaskbarOptions, taskbar, useTaskbar } from "@/system/taskbar";
import { useWindowId, windows } from "@/system/windows";
import { Button, Checkbox, GroupBox, Icon, Tabs } from "@/ui";
import { Preview } from "./preview";
import styles from "./taskbar-properties.module.scss";

const labels: readonly (readonly [keyof TaskbarOptions, ReactNode])[] = [
  [
    "isOnTop",
    <>
      Always on <u>t</u>op
    </>,
  ],
  [
    "isAutoHidden",
    <>
      A<u>u</u>to hide
    </>,
  ],
  [
    "hasSmallIcons",
    <>
      Show <u>s</u>mall icons in Start menu
    </>,
  ],
  [
    "hasClock",
    <>
      Show <u>C</u>lock
    </>,
  ],
];

const StartMenuPrograms = () => (
  <div className={styles.groups}>
    <GroupBox label="Customize Start menu">
      <div className={styles.group}>
        <Icon name="start_menu_xp-1" />
        <p>
          You may customize your Start Menu by adding or removing items from it.
        </p>
        <div className={styles.column}>
          <Button disabled>Add...</Button>
          <Button disabled>Remove...</Button>
          <Button disabled>Advanced...</Button>
        </div>
      </div>
    </GroupBox>
    <GroupBox label="Documents menu">
      <div className={styles.group}>
        <Icon name="directory_open_cool-1" />
        <p>
          Click the Clear button to remove the contents of the Documents Menu.
        </p>
        <div className={styles.column}>
          <Button disabled>Clear</Button>
        </div>
      </div>
    </GroupBox>
  </div>
);

const TaskbarProperties = () => {
  const windowId = useWindowId();
  const [options, setOptions] = useState<TaskbarOptions>(() => {
    const { isOnTop, isAutoHidden, hasSmallIcons, hasClock } =
      useTaskbar.getState();
    return { isOnTop, isAutoHidden, hasSmallIcons, hasClock };
  });
  const [isChanged, setIsChanged] = useState(false);
  const close = () => void windows.requestClose(windowId);
  const apply = () => {
    taskbar.setOptions(options);
    setIsChanged(false);
  };

  return (
    <form
      className={styles.root}
      onSubmit={(event) => {
        event.preventDefault();
        apply();
        close();
      }}
      onKeyDown={(event) => event.key === "Escape" && close()}
    >
      <Tabs
        tabs={[
          {
            label: "Taskbar Options",
            content: (
              <>
                <Preview {...options} />
                <div className={styles.options}>
                  {labels.map(([name, label]) => (
                    <label key={name}>
                      <Checkbox
                        checked={options[name]}
                        onChange={({ target }) => {
                          setOptions({ ...options, [name]: target.checked });
                          setIsChanged(true);
                        }}
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
              </>
            ),
          },
          { label: "Start Menu Programs", content: <StartMenuPrograms /> },
        ]}
      />
      <div className={styles.buttons}>
        <Button type="submit">OK</Button>
        <Button onClick={close}>Cancel</Button>
        <Button disabled={!isChanged} onClick={apply}>
          Apply
        </Button>
      </div>
    </form>
  );
};

export default TaskbarProperties;
