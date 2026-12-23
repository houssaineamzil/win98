import { createStore } from "zustand";
import {
  chooseFileToOpen,
  chooseFileToSave,
  type FileType,
  reportFileErrors,
  showError,
  showMessage,
} from "@/system/dialogs";
import {
  DOCUMENTS,
  type FilePath,
  files,
  nameOf,
  parentOf,
} from "@/system/files";
import type { WindowId } from "@/system/windows";
import {
  decodeSound,
  playSound,
  type Recording,
  type Running,
  recordSound,
} from "./audio";
import {
  insertAt,
  LONGEST_SECONDS,
  mixAt,
  recordOver,
  type Sound,
  secondsOf,
  silence,
} from "./sound";
import { encodeWav } from "./wav";

const APP_NAME = "Sound Recorder";
const UNTITLED = "Sound";
/** Windows 98 stops by itself after a minute. */
const LONGEST_RECORDING = 60;

const fileTypes: readonly FileType[] = [
  { label: "Sounds (*.wav)", extensions: ["wav"] },
  { label: "All Files (*.*)", extensions: [] },
];

export interface RecorderState {
  readonly path: FilePath | null;
  readonly sound: Sound;
  readonly savedSound: Sound;
  /** In seconds. */
  readonly position: number;
  readonly activity: "idle" | "playing" | "recording" | "busy";
}

const emptyState: RecorderState = {
  path: null,
  sound: silence,
  savedSound: silence,
  position: 0,
  activity: "idle",
};

export const hasChanges = ({ sound, savedSound }: RecorderState): boolean =>
  sound !== savedSound;

export const soundName = ({ path }: RecorderState): string =>
  path ? nameOf(path) : UNTITLED;

/** What was copied last, in any Sound Recorder window. */
export const soundClipboard = createStore<{
  readonly sound: Sound | null;
}>()(() => ({ sound: null }));

/** The sound in one window, and everything that can happen to it. */
export const createRecorder = (ownerId: WindowId) => {
  const store = createStore<RecorderState>()(() => emptyState);
  let running: Running | null = null;
  let recording: Recording | null = null;
  /** Done when the last recording has become part of the sound. */
  let finishing: Promise<void> = Promise.resolve();
  let frame = 0;
  let isClosed = false;

  /** Moves the slider along for as long as something runs. */
  const follow = (from: number, current: Running) => {
    const update = () => {
      if (running !== current) return;
      store.setState({ position: from + current.elapsed() });
      frame = requestAnimationFrame(update);
    };
    running = current;
    update();
  };

  const stop = (): void => {
    const current = running;
    running = null;
    cancelAnimationFrame(frame);
    current?.stop();
    if (store.getState().activity === "playing") {
      store.setState({ activity: "idle" });
    }
  };

  const playFrom = (seconds: number) => {
    const { sound } = store.getState();
    store.setState({ activity: "playing" });
    follow(
      seconds,
      playSound(sound, seconds, () => {
        running = null;
        cancelAnimationFrame(frame);
        store.setState({ activity: "idle", position: secondsOf(sound) });
      }),
    );
  };

  const play = (): void => {
    const { activity, position, sound } = store.getState();
    if (activity !== "idle" || secondsOf(sound) === 0) return;
    // At the end, it starts over.
    playFrom(position < secondsOf(sound) ? position : 0);
  };

  const seek = (seconds: number): void => {
    const { activity, sound } = store.getState();
    if (activity === "recording" || activity === "busy") return;
    const position = Math.max(0, Math.min(secondsOf(sound), seconds));
    const wasPlaying = activity === "playing";
    stop();
    store.setState({ position });
    if (wasPlaying && position < secondsOf(sound)) playFrom(position);
  };

  const finishRecording = async (
    started: Recording,
    base: Sound,
    position: number,
  ): Promise<void> => {
    recording = started;
    store.setState({ activity: "recording" });
    follow(position, started);
    const timer = setTimeout(stop, LONGEST_RECORDING * 1000);
    const recorded = await started.finished;
    clearTimeout(timer);
    recording = null;
    // It may also have stopped by itself, without its microphone.
    if (running === started) stop();
    store.setState({
      activity: "idle",
      position,
      ...(recorded && {
        sound: recordOver(base, position, recorded),
        position: position + secondsOf(recorded),
      }),
    });
  };

  const record = async (): Promise<void> => {
    if (store.getState().activity !== "idle") return;
    store.setState({ activity: "busy" });
    const { sound, position } = store.getState();
    const base = secondsOf(sound) > 0 ? sound : silence;
    const started = await recordSound(base.rate).catch(() => null);
    if (!started) {
      store.setState({ activity: "idle" });
      if (isClosed) return;
      await showError(
        ownerId,
        APP_NAME,
        "Sound Recorder can't use a microphone.\n\nMake sure that one is connected, and that your browser lets this site use it.",
      );
      return;
    }
    if (isClosed) {
      started.stop();
      return;
    }

    finishing = finishRecording(started, base, position);
    await finishing;
  };

  /** Stops, and waits until what was recorded is there. */
  const settle = async (): Promise<void> => {
    stop();
    await finishing;
  };

  const showTooLong = () =>
    showError(
      ownerId,
      APP_NAME,
      `Sounds can't be longer than ${LONGEST_SECONDS / 60} minutes.`,
    );

  /** Changes the sound, unless it would get too long. */
  const edit = async (
    change: (sound: Sound, position: number) => Sound,
    nextPosition: (position: number) => number = (position) => position,
  ): Promise<void> => {
    await settle();
    const { sound, position, activity } = store.getState();
    if (activity !== "idle") return;
    const next = change(sound, position);
    if (secondsOf(next) > LONGEST_SECONDS) {
      await showTooLong();
      return;
    }
    store.setState({
      sound: next,
      position: Math.min(nextPosition(position), secondsOf(next)),
    });
  };

  const readSound = async (path: FilePath): Promise<Sound | null> => {
    const bytes = await reportFileErrors(ownerId, APP_NAME, () =>
      files.readBytes(path),
    );
    if (!bytes) return null;
    const sound = await decodeSound(bytes);
    if (!sound) {
      await showError(
        ownerId,
        APP_NAME,
        `${nameOf(path)} is not a sound that Sound Recorder can open.`,
      );
      return null;
    }
    if (secondsOf(sound) > LONGEST_SECONDS) {
      await showTooLong();
      return null;
    }
    return sound;
  };

  const load = async (path: FilePath): Promise<void> => {
    await settle();
    const sound = await readSound(path);
    if (sound)
      store.setState({ ...emptyState, path, sound, savedSound: sound });
  };

  const currentFolder = () => {
    const { path } = store.getState();
    return (path && parentOf(path)) ?? DOCUMENTS;
  };

  const saveTo = async (path: FilePath): Promise<boolean> => {
    const { sound } = store.getState();
    const saved = await reportFileErrors(ownerId, APP_NAME, () =>
      files.writeBytes(path, encodeWav(sound)),
    );
    if (saved) store.setState({ path: saved.path, savedSound: sound });
    return saved !== null;
  };

  const saveAs = async (): Promise<boolean> => {
    await settle();
    const chosen = await chooseFileToSave(ownerId, {
      fileTypes,
      folder: currentFolder(),
      fileName: soundName(store.getState()),
    });
    return chosen ? saveTo(chosen.path) : false;
  };

  const save = async (): Promise<boolean> => {
    await settle();
    const { path } = store.getState();
    return path ? saveTo(path) : saveAs();
  };

  /** Resolves to `false` when the person wants to keep the sound. */
  const confirmDiscard = async (): Promise<boolean> => {
    await settle();
    const state = store.getState();
    if (!hasChanges(state)) return true;
    const answer = await showMessage(ownerId, {
      title: APP_NAME,
      message: `The file ${soundName(state)} has changed.\n\nDo you want to save these changes?`,
      icon: "warning",
      buttons: ["yes", "no", "cancel"],
      dismissButton: "cancel",
    });
    if (answer === "yes") return save();
    return answer === "no";
  };

  const chooseSound = () =>
    chooseFileToOpen(ownerId, {
      fileTypes,
      folder: currentFolder(),
      fileName: "",
    });

  const addFile = async (add: typeof insertAt): Promise<void> => {
    await settle();
    const path = await chooseSound();
    const added = path && (await readSound(path));
    if (added) await edit((sound, position) => add(sound, position, added));
  };

  return {
    store,
    play,
    stop,
    seek,
    record,
    edit,
    load,
    /** Puts another sound in this window. */
    replace: async (path: FilePath): Promise<void> => {
      if (await confirmDiscard()) await load(path);
    },
    save,
    saveAs,
    confirmDiscard,
    /** What the microphone hears, while recording. */
    wave: () => recording?.wave() ?? null,

    startNew: async (): Promise<void> => {
      if (await confirmDiscard()) store.setState(emptyState);
    },
    open: async (): Promise<void> => {
      if (!(await confirmDiscard())) return;
      const path = await chooseSound();
      if (path) await load(path);
    },
    revert: async (): Promise<void> => {
      await settle();
      const answer = await showMessage(ownerId, {
        title: APP_NAME,
        message:
          "Do you want to go back to the last saved copy?\n\nAny changes since then will be lost.",
        icon: "warning",
        buttons: ["yes", "no"],
        dismissButton: "no",
      });
      if (answer !== "yes") return;
      const { savedSound } = store.getState();
      store.setState({ sound: savedSound, position: 0 });
    },
    insertFile: () => addFile(insertAt),
    mixWithFile: () => addFile(mixAt),

    /** Turns off the sound and the microphone when the window closes. */
    close: (): void => {
      isClosed = true;
      stop();
    },
    reopen: (): void => {
      isClosed = false;
    },
  };
};

export type Recorder = ReturnType<typeof createRecorder>;
