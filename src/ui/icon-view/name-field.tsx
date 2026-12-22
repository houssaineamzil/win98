import { useEffect, useRef, useState } from "react";
import styles from "./icon-view.module.scss";

interface NameFieldProps {
  readonly name: string;
  readonly onDone: (name: string | null) => void;
}

/** Enter or clicking away keeps the new name, Escape doesn't. */
export const NameField = ({ name, onDone }: NameFieldProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const isDone = useRef(false);
  const [text, setText] = useState(name);

  useEffect(() => inputRef.current?.select(), []);

  const finish = (result: string | null) => {
    if (isDone.current) return;
    isDone.current = true;
    onDone(result === name ? null : result);
  };

  return (
    <input
      ref={inputRef}
      aria-label="New name"
      className={styles.nameField}
      value={text}
      maxLength={255}
      autoFocus
      onChange={(event) => setText(event.target.value)}
      onBlur={() => finish(text)}
      onKeyDown={(event) => {
        // The window's shortcuts are not for text being typed.
        event.stopPropagation();
        if (event.key === "Enter") finish(text);
        if (event.key === "Escape") finish(null);
      }}
    />
  );
};
