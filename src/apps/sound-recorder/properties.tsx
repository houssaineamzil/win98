import { showDialog } from "@/system/dialogs";
import type { WindowId } from "@/system/windows";
import { Button, Icon } from "@/ui";
import { type RecorderState, soundName } from "./recorder";
import { secondsOf } from "./sound";
import styles from "./sound-recorder.module.scss";

const BYTES = 2;
const numberFormat = new Intl.NumberFormat("en-US");
const channelNames = ["Mono", "Stereo"];

const Properties = ({
  state,
  onDone,
}: {
  readonly state: RecorderState;
  readonly onDone: () => void;
}) => {
  const { rate, channels } = state.sound;
  const size = (channels[0]?.length ?? 0) * channels.length * BYTES;
  const channelName =
    channelNames[channels.length - 1] ?? `${channels.length} channels`;
  const rows = [
    ["Length:", `${secondsOf(state.sound).toFixed(2)} sec.`],
    ["Data Size:", `${numberFormat.format(size)} bytes`],
    [
      "Audio Format:",
      `PCM ${numberFormat.format(rate)} Hz, ${BYTES * 8} Bit, ${channelName}`,
    ],
  ] as const;
  return (
    <div className={styles.properties}>
      <div className={styles.fileName}>
        <Icon name="sound_file-1" />
        <bdi>{soundName(state)}</bdi>
      </div>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      <Button onClick={onDone} autoFocus>
        OK
      </Button>
    </div>
  );
};

export const showProperties = (
  windowId: WindowId,
  state: RecorderState,
): Promise<void> =>
  showDialog<void>(windowId, {
    title: `Properties for ${soundName(state)}`,
    size: { width: 300, height: 190 },
    dismissAnswer: undefined,
    render: (answer) => <Properties state={state} onDone={() => answer()} />,
  });
