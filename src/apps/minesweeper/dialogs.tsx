import { type ReactNode, useState } from "react";
import { showDialog } from "@/system/dialogs";
import type { WindowId } from "@/system/windows";
import { Button, TextInput } from "@/ui";
import styles from "./dialogs.module.scss";
import type { Level } from "./game";
import { allowedLevel, type RankedLevel, rankedNames } from "./levels";
import { LONGEST_NAME, noBestTimes, saveOptions, useOptions } from "./options";

const NumberField = ({
  name,
  label,
  value,
  autoFocus = false,
}: {
  readonly name: keyof Level;
  readonly label: ReactNode;
  readonly value: number;
  readonly autoFocus?: boolean;
}) => (
  <label className={styles.field}>
    <span>{label}</span>
    <TextInput
      name={name}
      defaultValue={value}
      inputMode="numeric"
      maxLength={3}
      autoFocus={autoFocus}
      onFocus={(event) => event.target.select()}
    />
  </label>
);

interface CustomFieldProps {
  readonly level: Level;
  readonly onAnswer: (level: Level | null) => void;
}

const CustomField = ({ level, onAnswer }: CustomFieldProps) => {
  const submit = (data: FormData) => {
    const read = (name: keyof Level) => {
      const value = Number.parseInt(`${data.get(name)}`, 10);
      return Number.isNaN(value) ? 0 : value;
    };
    onAnswer(
      allowedLevel({
        columns: read("columns"),
        rows: read("rows"),
        mines: read("mines"),
      }),
    );
  };
  return (
    <form className={styles.custom} action={submit}>
      <div className={styles.fields}>
        <NumberField name="rows" label="Height:" value={level.rows} autoFocus />
        <NumberField name="columns" label="Width:" value={level.columns} />
        <NumberField name="mines" label="Mines:" value={level.mines} />
      </div>
      <div className={styles.buttons}>
        <Button type="submit">OK</Button>
        <Button onClick={() => onAnswer(null)}>Cancel</Button>
      </div>
    </form>
  );
};

/** Resolves to `null` when cancelled. */
export const askForCustomLevel = (
  windowId: WindowId,
  level: Level,
): Promise<Level | null> =>
  showDialog<Level | null>(windowId, {
    title: "Custom Field",
    size: { width: 216, height: 142 },
    dismissAnswer: null,
    render: (answer) => <CustomField level={level} onAnswer={answer} />,
  });

const NewBestTime = ({
  level,
  onAnswer,
}: {
  readonly level: RankedLevel;
  readonly onAnswer: (name: string) => void;
}) => {
  const [name, setName] = useState(
    () => useOptions.getState().bestTimes[level].name,
  );
  return (
    <form className={styles.winner} action={() => onAnswer(name)}>
      <p>
        You have the fastest time for {level} level. Please enter your name.
      </p>
      <TextInput
        aria-label="Your name"
        value={name}
        maxLength={LONGEST_NAME}
        autoComplete="off"
        autoFocus
        onFocus={(event) => event.target.select()}
        onChange={(event) => setName(event.target.value)}
      />
      <Button type="submit">OK</Button>
    </form>
  );
};

/** Resolves to `null` when the dialog is closed without a name. */
export const askForName = (
  windowId: WindowId,
  level: RankedLevel,
): Promise<string | null> =>
  showDialog<string | null>(windowId, {
    title: "Congratulations",
    size: { width: 210, height: 164 },
    dismissAnswer: null,
    render: (answer) => <NewBestTime level={level} onAnswer={answer} />,
  });

const levelLabels: Record<RankedLevel, string> = {
  beginner: "Beginner:",
  intermediate: "Intermediate:",
  expert: "Expert:",
};

const BestTimes = ({ onDone }: { readonly onDone: () => void }) => {
  const bestTimes = useOptions((options) => options.bestTimes);
  return (
    <div className={styles.best}>
      <table>
        <tbody>
          {rankedNames.map((level) => (
            <tr key={level}>
              <th scope="row">{levelLabels[level]}</th>
              <td>{bestTimes[level].seconds} seconds</td>
              <td className={styles.name}>
                <bdi>{bestTimes[level].name}</bdi>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.row}>
        <Button onClick={() => saveOptions({ bestTimes: noBestTimes })}>
          Reset Scores
        </Button>
        <Button onClick={onDone} autoFocus>
          OK
        </Button>
      </div>
    </div>
  );
};

export const showBestTimes = (windowId: WindowId): Promise<void> =>
  showDialog<void>(windowId, {
    title: "Fastest Mine Sweepers",
    size: { width: 330, height: 142 },
    dismissAnswer: undefined,
    render: (answer) => <BestTimes onDone={() => answer()} />,
  });
