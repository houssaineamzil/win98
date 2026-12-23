import { type Samples, type Sound, secondsOf } from "./sound";
import { decodeWav } from "./wav";

/** Lets the browser read what we can't, like compressed sound. */
const decodeInBrowser = async (
  bytes: Uint8Array<ArrayBuffer>,
  rate: number,
): Promise<Sound | null> => {
  try {
    const context = new OfflineAudioContext(1, 1, rate);
    const buffer = await context.decodeAudioData(bytes.slice().buffer);
    const channels = Array.from(
      { length: buffer.numberOfChannels },
      (_, channel) => buffer.getChannelData(channel),
    );
    return { rate: buffer.sampleRate, channels };
  } catch {
    return null;
  }
};

const CD_RATE = 44_100;

/** `null` when it isn't sound. */
export const decodeSound = async (
  bytes: Uint8Array<ArrayBuffer>,
): Promise<Sound | null> =>
  decodeWav(bytes) ?? (await decodeInBrowser(bytes, CD_RATE));

export interface Running {
  /** How far it is, in seconds since it started. */
  readonly elapsed: () => number;
  readonly stop: () => void;
}

let speakers: AudioContext | null = null;

/** Plays from `seconds` on. `onEnd` isn't called after `stop`. */
export const playSound = (
  sound: Sound,
  seconds: number,
  onEnd: () => void,
): Running => {
  // One for everything: moving the slider starts the sound again and again.
  speakers ??= new AudioContext();
  const context = speakers;
  void context.resume();
  const [first] = sound.channels;
  const buffer = context.createBuffer(
    sound.channels.length,
    first?.length ?? 1,
    sound.rate,
  );
  sound.channels.forEach((samples, channel) => {
    buffer.copyToChannel(samples, channel);
  });
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(context.destination);
  const start = context.currentTime;
  source.start(start, seconds);

  const close = () => {
    source.onended = null;
    source.disconnect();
    void context.suspend();
  };
  source.onended = () => {
    close();
    onEnd();
  };
  return {
    elapsed: () =>
      Math.min(context.currentTime - start, secondsOf(sound) - seconds),
    stop: () => {
      source.stop();
      close();
    },
  };
};

export interface Recording extends Running {
  /** What the microphone hears right now. */
  readonly wave: () => Samples;
  readonly finished: Promise<Sound | null>;
}

const WAVE_SIZE = 2048;

const toMono = ({ rate, channels }: Sound): Sound => ({
  rate,
  channels: channels.slice(0, 1),
});

/** Asks for the microphone. Rejects when there is none, or it's not allowed. */
export const recordSound = async (rate: number): Promise<Recording> => {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const context = new AudioContext();
  const analyser = context.createAnalyser();
  analyser.fftSize = WAVE_SIZE;
  context.createMediaStreamSource(stream).connect(analyser);
  const wave = new Float32Array(WAVE_SIZE);

  const recorder = new MediaRecorder(stream);
  const parts: Blob[] = [];
  recorder.ondataavailable = ({ data }) => parts.push(data);
  const finished = new Promise<Sound | null>((resolve) => {
    recorder.onstop = async () => {
      // This also turns off the browser's recording sign.
      for (const track of stream.getTracks()) track.stop();
      void context.close();
      const bytes = new Uint8Array(await new Blob(parts).arrayBuffer());
      const sound = await decodeInBrowser(bytes, rate);
      resolve(sound && toMono(sound));
    };
  });

  recorder.start();
  const start = performance.now();
  return {
    elapsed: () => (performance.now() - start) / 1000,
    // The microphone may have been unplugged, which stops it too.
    stop: () => recorder.state !== "inactive" && recorder.stop(),
    wave: () => {
      analyser.getFloatTimeDomainData(wave);
      return wave;
    },
    finished,
  };
};
