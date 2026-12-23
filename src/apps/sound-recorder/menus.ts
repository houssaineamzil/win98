import { command, type Menu, separator } from "@/shared/menu";
import { showMessage } from "@/system/dialogs";
import { type WindowId, windows } from "@/system/windows";
import { type Recorder, soundClipboard } from "./recorder";
import {
  addEcho,
  changeSpeed,
  changeVolume,
  insertAt,
  keepAfter,
  keepBefore,
  mixAt,
  reverse,
  type Sound,
} from "./sound";

interface MenuState {
  /** Not while recording. */
  readonly canEdit: boolean;
  readonly hasSound: boolean;
  readonly canRevert: boolean;
  readonly isAtStart: boolean;
  readonly isAtEnd: boolean;
  readonly copied: Sound | null;
  readonly showProperties: () => void;
}

const showAbout = (windowId: WindowId) =>
  void showMessage(windowId, {
    title: "About Sound Recorder",
    message: "Sound Recorder\nWindows 98",
    icon: "information",
    buttons: ["ok"],
    dismissButton: "ok",
  });

export const createSoundMenus = (
  windowId: WindowId,
  recorder: Recorder,
  state: MenuState,
): readonly Menu[] => {
  const { canEdit, hasSound, copied } = state;
  const anytime = { disabled: !canEdit };
  const withSound = { disabled: !canEdit || !hasSound };
  const withCopy = { disabled: !canEdit || !copied };
  const copy = () =>
    soundClipboard.setState({ sound: recorder.store.getState().sound });
  const paste = (add: typeof insertAt) => () => {
    if (!copied) return;
    void recorder.edit((sound, position) => add(sound, position, copied));
  };

  return [
    {
      label: "&File",
      entries: [
        command("&New", () => void recorder.startNew(), anytime),
        command("&Open...", () => void recorder.open(), anytime),
        command("&Save", () => void recorder.save(), {
          ...anytime,
          shortcut: "Ctrl+S",
        }),
        command("Save &As...", () => void recorder.saveAs(), anytime),
        command("&Revert...", () => void recorder.revert(), {
          disabled: !canEdit || !state.canRevert,
        }),
        command("&Properties", state.showProperties, anytime),
        separator,
        command("E&xit", () => void windows.requestClose(windowId)),
      ],
    },
    {
      label: "&Edit",
      entries: [
        command("&Copy", copy, { ...withSound, shortcut: "Ctrl+C" }),
        command("&Paste Insert", paste(insertAt), {
          ...withCopy,
          shortcut: "Ctrl+V",
        }),
        command("Paste Mi&x", paste(mixAt), withCopy),
        separator,
        command("&Insert File...", () => void recorder.insertFile(), anytime),
        command(
          "&Mix with File...",
          () => void recorder.mixWithFile(),
          anytime,
        ),
        separator,
        command(
          "Delete &Before Current Position",
          () => void recorder.edit(keepAfter, () => 0),
          { disabled: !canEdit || state.isAtStart },
        ),
        command(
          "Delete &After Current Position",
          () => void recorder.edit(keepBefore),
          { disabled: !canEdit || state.isAtEnd },
        ),
        separator,
        command("A&udio Properties"),
      ],
    },
    {
      label: "Effect&s",
      entries: [
        command(
          "&Increase Volume (by 25%)",
          () => void recorder.edit((sound) => changeVolume(sound, 1.25)),
          withSound,
        ),
        command(
          "&Decrease Volume",
          () => void recorder.edit((sound) => changeVolume(sound, 0.75)),
          withSound,
        ),
        separator,
        command(
          "I&ncrease Speed (by 100%)",
          () =>
            void recorder.edit(
              (sound) => changeSpeed(sound, 2),
              (position) => position / 2,
            ),
          withSound,
        ),
        command(
          "D&ecrease Speed",
          () =>
            void recorder.edit(
              (sound) => changeSpeed(sound, 0.5),
              (position) => position * 2,
            ),
          withSound,
        ),
        separator,
        command("&Add Echo", () => void recorder.edit(addEcho), withSound),
        command("&Reverse", () => void recorder.edit(reverse), withSound),
      ],
    },
    {
      label: "&Help",
      entries: [
        command("&Help Topics"),
        separator,
        command("&About Sound Recorder", () => showAbout(windowId)),
      ],
    },
  ];
};
