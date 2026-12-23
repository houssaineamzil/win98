import { useState } from "react";
import { showDialog } from "@/system/dialogs";
import type { WindowId } from "@/system/windows";
import { Button, Checkbox, GroupBox, Radio } from "@/ui";
import styles from "./dialogs.module.scss";
import type { Rules, Scoring } from "./game";
import { BACKS, type Options, useOptions } from "./options";
import { backAt, pictureStyle } from "./sprite";

interface AnswerProps<Answer> {
  readonly onAnswer: (answer: Answer | null) => void;
}

const Actions = ({ onCancel }: { readonly onCancel: () => void }) => (
  <div className={styles.actions}>
    <Button type="submit">OK</Button>
    <Button onClick={onCancel}>Cancel</Button>
  </div>
);

const backNames = [
  "Blue weave",
  "Green weave",
  "Robot",
  "Roses",
  "Ivy at night",
  "Ivy",
  "Fish",
  "Fish in deep water",
  "Shell",
  "Castle",
  "Beach",
  "Hand of cards",
];

const DeckChoice = ({ onAnswer }: AnswerProps<number>) => {
  const [chosen, setChosen] = useState(() => useOptions.getState().back);
  return (
    <form className={styles.root} action={() => onAnswer(chosen)}>
      <div className={styles.backs} role="radiogroup" aria-label="Card back">
        {Array.from({ length: BACKS }, (_, back) => (
          <input
            key={backNames[back]}
            type="radio"
            name="back"
            aria-label={backNames[back]}
            checked={back === chosen}
            autoFocus={back === chosen}
            style={pictureStyle(backAt(back))}
            onChange={() => setChosen(back)}
            onDoubleClick={() => onAnswer(back)}
          />
        ))}
      </div>
      <Actions onCancel={() => onAnswer(null)} />
    </form>
  );
};

/** Resolves to `null` when cancelled. */
export const askForBack = (windowId: WindowId): Promise<number | null> =>
  showDialog<number | null>(windowId, {
    title: "Select Card Back",
    size: { width: 510, height: 294 },
    dismissAnswer: null,
    render: (answer) => <DeckChoice onAnswer={answer} />,
  });

const draws: readonly (readonly [Rules["draw"], string])[] = [
  [1, "Draw One"],
  [3, "Draw Three"],
];

const scorings: readonly (readonly [Scoring, string])[] = [
  ["standard", "Standard"],
  ["vegas", "Vegas"],
  ["none", "None"],
];

type Switch = "isTimed" | "hasStatusBar" | "hasOutlineDragging" | "keepsScore";

const OptionsChoice = ({ onAnswer }: AnswerProps<Options>) => {
  const [draft, setDraft] = useState(() => useOptions.getState());
  const change = (changes: Partial<Options>) =>
    setDraft({ ...draft, ...changes });
  const checkbox = (name: Switch, label: string, disabled = false) => (
    <label>
      <Checkbox
        checked={draft[name]}
        disabled={disabled}
        onChange={(event) => change({ [name]: event.target.checked })}
      />
      {label}
    </label>
  );
  return (
    <form className={styles.root} action={() => onAnswer(draft)}>
      <div className={styles.groups}>
        <GroupBox label="Draw" className={styles.choices}>
          {draws.map(([draw, label]) => (
            <label key={draw}>
              <Radio
                name="draw"
                checked={draft.draw === draw}
                autoFocus={draft.draw === draw}
                onChange={() => change({ draw })}
              />
              {label}
            </label>
          ))}
        </GroupBox>
        <GroupBox label="Scoring" className={styles.choices}>
          {scorings.map(([scoring, label]) => (
            <label key={scoring}>
              <Radio
                name="scoring"
                checked={draft.scoring === scoring}
                onChange={() => change({ scoring })}
              />
              {label}
            </label>
          ))}
        </GroupBox>
        <div className={styles.choices}>
          {checkbox("isTimed", "Timed game")}
          {checkbox("hasStatusBar", "Status bar")}
        </div>
        <div className={styles.choices}>
          {checkbox("hasOutlineDragging", "Outline dragging")}
          {checkbox("keepsScore", "Keep score", draft.scoring !== "vegas")}
        </div>
      </div>
      <Actions onCancel={() => onAnswer(null)} />
    </form>
  );
};

/** Resolves to `null` when cancelled. */
export const askForOptions = (windowId: WindowId): Promise<Options | null> =>
  showDialog<Options | null>(windowId, {
    title: "Options",
    size: { width: 300, height: 226 },
    dismissAnswer: null,
    render: (answer) => <OptionsChoice onAnswer={answer} />,
  });
