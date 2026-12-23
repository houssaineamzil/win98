/** One list of numbers from -1 to 1 for each channel, all equally long. */
export interface Sound {
  /** How many numbers make up one second. */
  readonly rate: number;
  readonly channels: readonly Samples[];
}

export type Samples = Float32Array<ArrayBuffer>;

/** What new recordings use, like Windows 98. */
export const RECORDING_RATE = 22_050;
/** Longer sounds would take too much memory. */
export const LONGEST_SECONDS = 600;

export const silence: Sound = {
  rate: RECORDING_RATE,
  channels: [new Float32Array(0)],
};

const sizeOf = ({ channels }: Sound): number => channels[0]?.length ?? 0;

export const secondsOf = (sound: Sound): number => sizeOf(sound) / sound.rate;

const placeAt = (sound: Sound, seconds: number): number =>
  Math.max(0, Math.min(sizeOf(sound), Math.round(seconds * sound.rate)));

const mapChannels = (
  sound: Sound,
  change: (samples: Samples) => Samples,
): Sound => ({ ...sound, channels: sound.channels.map(change) });

const clip = (value: number): number => Math.max(-1, Math.min(1, value));

/** Stretches or shrinks to `size` numbers, filling in what is between them. */
const resized = (samples: Samples, size: number): Samples => {
  if (size === samples.length) return samples;
  const step = samples.length / size;
  return Float32Array.from({ length: size }, (_, index) => {
    const place = index * step;
    const before = Math.floor(place);
    const from = samples[before] ?? 0;
    const to = samples[before + 1] ?? from;
    return from + (to - from) * (place - before);
  });
};

const withChannels = (sound: Sound, count: number): Sound => ({
  ...sound,
  channels: Array.from(
    { length: count },
    (_, index) =>
      sound.channels[index % sound.channels.length] ?? new Float32Array(0),
  ),
});

/** Gives both sounds the same form. An empty one takes that of the other. */
const matched = (sound: Sound, other: Sound): readonly [Sound, Sound] => {
  const count = Math.max(sound.channels.length, other.channels.length);
  if (sizeOf(sound) === 0) {
    const empty = { rate: other.rate, channels: [new Float32Array(0)] };
    return [withChannels(empty, other.channels.length), other];
  }
  const { rate } = sound;
  const size = Math.round((sizeOf(other) * rate) / other.rate);
  const converted = mapChannels({ ...other, rate }, (samples) =>
    resized(samples, size),
  );
  return [withChannels(sound, count), withChannels(converted, count)];
};

/** Puts `change` to work on each channel of both sounds together. */
const combine = (
  sound: Sound,
  other: Sound,
  change: (samples: Samples, others: Samples) => Samples,
): Sound => ({
  ...sound,
  channels: sound.channels.map((samples, index) =>
    change(samples, other.channels[index] ?? new Float32Array(0)),
  ),
});

const joined = (...parts: readonly Samples[]): Samples => {
  const size = parts.reduce((total, part) => total + part.length, 0);
  const all = new Float32Array(size);
  let place = 0;
  for (const part of parts) {
    all.set(part, place);
    place += part.length;
  }
  return all;
};

export const keepBefore = (sound: Sound, seconds: number): Sound =>
  mapChannels(sound, (samples) => samples.slice(0, placeAt(sound, seconds)));

export const keepAfter = (sound: Sound, seconds: number): Sound =>
  mapChannels(sound, (samples) => samples.slice(placeAt(sound, seconds)));

export const insertAt = (
  sound: Sound,
  seconds: number,
  added: Sound,
): Sound => {
  const [base, other] = matched(sound, added);
  const place = placeAt(base, seconds);
  return combine(base, other, (samples, others) =>
    joined(samples.subarray(0, place), others, samples.subarray(place)),
  );
};

/** Lets both sound at once. It gets longer if the added one goes on. */
export const mixAt = (sound: Sound, seconds: number, added: Sound): Sound => {
  const [base, other] = matched(sound, added);
  const place = placeAt(base, seconds);
  return combine(base, other, (samples, others) => {
    const size = Math.max(samples.length, place + others.length);
    const mixed = new Float32Array(size);
    mixed.set(samples);
    others.forEach((value, index) => {
      mixed[place + index] = clip((mixed[place + index] ?? 0) + value);
    });
    return mixed;
  });
};

/** Recording replaces what was there, and keeps what comes after it. */
export const recordOver = (
  sound: Sound,
  seconds: number,
  recording: Sound,
): Sound => {
  const [base, other] = matched(sound, recording);
  const place = placeAt(base, seconds);
  return combine(base, other, (samples, others) =>
    joined(
      samples.subarray(0, place),
      others,
      samples.subarray(place + others.length),
    ),
  );
};

export const changeVolume = (sound: Sound, factor: number): Sound =>
  mapChannels(sound, (samples) => samples.map((value) => clip(value * factor)));

/** Faster is also higher, as on a tape. */
export const changeSpeed = (sound: Sound, factor: number): Sound =>
  mapChannels(sound, (samples) =>
    resized(samples, Math.round(samples.length / factor)),
  );

export const reverse = (sound: Sound): Sound =>
  mapChannels(sound, (samples) => samples.toReversed());

const ECHO_SECONDS = 0.15;
const ECHO_VOLUME = 0.5;

export const addEcho = (sound: Sound): Sound => {
  const delay = Math.round(ECHO_SECONDS * sound.rate);
  return mapChannels(sound, (samples) => {
    const result = samples.slice();
    for (let index = delay; index < result.length; index += 1) {
      const earlier = result[index - delay] ?? 0;
      result[index] = clip((result[index] ?? 0) + earlier * ECHO_VOLUME);
    }
    return result;
  });
};

export interface Peak {
  readonly low: number;
  readonly high: number;
}

/** The lowest and highest point in each of `count` equal parts. */
export const peaksOf = (
  samples: Samples,
  from: number,
  to: number,
  count: number,
): readonly Peak[] =>
  Array.from({ length: count }, (_, part) => {
    const start = Math.floor(from + ((to - from) * part) / count);
    const end = Math.floor(from + ((to - from) * (part + 1)) / count);
    let low = 0;
    let high = 0;
    for (let index = start; index < Math.max(end, start + 1); index += 1) {
      const value = samples[index] ?? 0;
      low = Math.min(low, value);
      high = Math.max(high, value);
    }
    return { low, high };
  });
