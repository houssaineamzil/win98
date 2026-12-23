import { useEffect, useMemo, useState } from "react";
import { useStore } from "zustand";
import type { AppProps } from "@/system/apps";
import {
  useCloseGuard,
  useDroppedFiles,
  useWindowId,
  useWindowMenus,
  useWindowTitle,
} from "@/system/windows";
import { Button, Range } from "@/ui";
import type { SoundRecorderArgs } from "./index";
import { createSoundMenus } from "./menus";
import { showProperties } from "./properties";
import {
  createRecorder,
  hasChanges,
  soundClipboard,
  soundName,
} from "./recorder";
import { secondsOf } from "./sound";
import styles from "./sound-recorder.module.scss";
import { WaveDisplay } from "./wave-display";

const glyphs = {
  start: "M11 0v11L0 5.5zM22 0v11L11 5.5z",
  end: "M0 0v11l11-5.5zM11 0v11l11-5.5z",
  play: "M0 0v11l11-5.5z",
  stop: "M0 1h13v9H0z",
  record: "M6 0a6 6 0 0 1 0 12a6 6 0 0 1 0-12z",
} as const;

const glyphWidths = { start: 22, end: 22, play: 11, stop: 13, record: 12 };

interface ControlProps {
  readonly name: string;
  readonly glyph: keyof typeof glyphs;
  readonly isEnabled: boolean;
  readonly onClick: () => void;
}

const Control = ({ name, glyph, isEnabled, onClick }: ControlProps) => (
  <Button
    isIcon
    className={styles.control}
    aria-label={name}
    title={name}
    disabled={!isEnabled}
    onClick={onClick}
  >
    <svg
      width={glyphWidths[glyph]}
      height={12}
      className={styles[glyph]}
      aria-hidden="true"
    >
      <path fill="currentColor" d={glyphs[glyph]} />
    </svg>
  </Button>
);

const Time = ({
  label,
  seconds,
}: {
  readonly label: string;
  readonly seconds: number;
}) => (
  <div className={styles.time} role="timer" aria-label={label}>
    {label}:<br />
    {seconds.toFixed(2)} sec.
  </div>
);

const SoundRecorder = ({ args: { path } }: AppProps<SoundRecorderArgs>) => {
  const windowId = useWindowId();
  const [recorder] = useState(() => createRecorder(windowId));
  const state = useStore(recorder.store);
  const copied = useStore(soundClipboard, ({ sound }) => sound);

  useEffect(() => {
    recorder.reopen();
    return recorder.close;
  }, [recorder]);
  useEffect(() => {
    if (path) void recorder.load(path);
  }, [recorder, path]);

  const { sound, position, activity } = state;
  const isRecording = activity === "recording";
  const canMove = activity === "idle" || activity === "playing";
  // Grows while recording past the end.
  const length = isRecording
    ? Math.max(secondsOf(sound), position)
    : secondsOf(sound);
  const hasSound = length > 0;
  const isAtStart = position <= 0;
  const isAtEnd = position >= length;
  const canRevert = hasChanges(state) && state.path !== null;

  useDroppedFiles(([first]) => {
    if (first) void recorder.replace(first);
  });
  useWindowTitle(`${soundName(state)} - Sound Recorder`);
  useCloseGuard(hasChanges(state) || isRecording, recorder.confirmDiscard);
  useWindowMenus(
    useMemo(
      () =>
        createSoundMenus(windowId, recorder, {
          canEdit: canMove,
          hasSound,
          canRevert,
          isAtStart,
          isAtEnd,
          copied,
          showProperties: () =>
            void showProperties(windowId, recorder.store.getState()),
        }),
      [
        windowId,
        recorder,
        canMove,
        hasSound,
        canRevert,
        isAtStart,
        isAtEnd,
        copied,
      ],
    ),
  );

  return (
    <div className={styles.root}>
      <div className={styles.display}>
        <Time label="Position" seconds={position} />
        <WaveDisplay
          sound={sound}
          position={position}
          readLive={recorder.wave}
        />
        <Time label="Length" seconds={length} />
      </div>
      <div className={styles.slider}>
        <Range
          aria-label="Position in the sound"
          min={0}
          max={length || 1}
          step="any"
          value={position}
          disabled={!canMove}
          onChange={(event) => recorder.seek(event.target.valueAsNumber)}
        />
      </div>
      <div className={styles.controls}>
        <Control
          name="Seek To Start"
          glyph="start"
          isEnabled={canMove && !isAtStart}
          onClick={() => recorder.seek(0)}
        />
        <Control
          name="Seek To End"
          glyph="end"
          isEnabled={canMove && !isAtEnd}
          onClick={() => recorder.seek(length)}
        />
        <Control
          name="Play"
          glyph="play"
          isEnabled={activity === "idle" && hasSound}
          onClick={recorder.play}
        />
        <Control
          name="Stop"
          glyph="stop"
          isEnabled={activity === "playing" || isRecording}
          onClick={recorder.stop}
        />
        <Control
          name="Record"
          glyph="record"
          isEnabled={activity === "idle"}
          onClick={() => void recorder.record()}
        />
      </div>
    </div>
  );
};

export default SoundRecorder;
