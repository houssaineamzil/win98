import { type ComponentProps, useState } from "react";
import { TextInput } from "../text-input/text-input";
import styles from "./spin-box.module.scss";

interface SpinBoxProps
  extends Omit<ComponentProps<"input">, "value" | "onChange" | "type"> {
  readonly value: number;
  readonly min: number;
  readonly max: number;
  readonly onChange: (value: number) => void;
}

/** A number with arrows. Only whole numbers in the range are passed on. */
export const SpinBox = ({
  value,
  min,
  max,
  onChange,
  disabled,
  ...props
}: SpinBoxProps) => {
  /** What is being typed, which may be empty or too much for a moment. */
  const [typed, setTyped] = useState<string | null>(null);

  const change = (next: number) => {
    if (Number.isInteger(next) && next >= min && next <= max) onChange(next);
  };
  const step = (by: number) => {
    setTyped(null);
    change(value + by);
  };

  return (
    <span className={styles.root}>
      <TextInput
        {...props}
        type="number"
        min={min}
        max={max}
        disabled={disabled}
        value={typed ?? value}
        onChange={({ target }) => {
          setTyped(target.value);
          if (target.value !== "") change(Number(target.value));
        }}
        onBlur={() => setTyped(null)}
      />
      {/* The keyboard has the arrow keys. */}
      <span className={styles.arrows} aria-hidden="true">
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={() => step(1)}
        />
        <button
          type="button"
          tabIndex={-1}
          disabled={disabled}
          onClick={() => step(-1)}
        />
      </span>
    </span>
  );
};
