import { describe, expect, it } from "vitest";
import {
  addEcho,
  changeSpeed,
  changeVolume,
  insertAt,
  keepAfter,
  keepBefore,
  mixAt,
  peaksOf,
  recordOver,
  reverse,
  type Sound,
  secondsOf,
  silence,
} from "./sound";
import { decodeWav, encodeWav } from "./wav";

/** Ten numbers a second, so places are easy to see. */
const sound = (...channels: readonly (readonly number[])[]): Sound => ({
  rate: 10,
  channels: channels.map((values) => Float32Array.from(values)),
});
const numbers = ({ channels }: Sound) =>
  channels.map((samples) =>
    [...samples].map((value) => Math.round(value * 1000) / 1000),
  );

describe("editing", () => {
  const four = sound([0.1, 0.2, 0.3, 0.4]);

  it("deletes before and after a place", () => {
    expect(numbers(keepBefore(four, 0.1))).toEqual([[0.1]]);
    expect(numbers(keepAfter(four, 0.1))).toEqual([[0.2, 0.3, 0.4]]);
    expect(numbers(keepAfter(four, 99))).toEqual([[]]);
  });

  it("inserts, and changes the sound to fit", () => {
    expect(numbers(insertAt(four, 0.2, sound([0.9])))).toEqual([
      [0.1, 0.2, 0.9, 0.3, 0.4],
    ]);
    const fast = { rate: 20, channels: [Float32Array.of(0.8, 0.8, 0.6, 0.6)] };
    expect(numbers(insertAt(four, 0, fast))).toEqual([
      [0.8, 0.6, 0.1, 0.2, 0.3, 0.4],
    ]);
  });

  it("makes both channels when one sound has two", () => {
    expect(numbers(insertAt(sound([0.1]), 0.1, sound([0.2], [0.3])))).toEqual([
      [0.1, 0.2],
      [0.1, 0.3],
    ]);
  });

  it("takes over the form of the first sound", () => {
    const stereo = sound([0.2], [0.3]);
    expect(insertAt(silence, 0, stereo)).toEqual(stereo);
  });

  it("mixes without getting louder than possible", () => {
    expect(numbers(mixAt(four, 0.3, sound([0.9, 0.5])))).toEqual([
      [0.1, 0.2, 0.3, 1, 0.5],
    ]);
  });

  it("records over what was there, and keeps the rest", () => {
    expect(numbers(recordOver(four, 0.1, sound([0.7, 0.8])))).toEqual([
      [0.1, 0.7, 0.8, 0.4],
    ]);
    expect(numbers(recordOver(four, 0.4, sound([0.7])))).toEqual([
      [0.1, 0.2, 0.3, 0.4, 0.7],
    ]);
  });
});

describe("effects", () => {
  it("changes the volume and the speed", () => {
    expect(numbers(changeVolume(sound([0.4, -0.9]), 1.25))).toEqual([
      [0.5, -1],
    ]);
    const fast = changeSpeed(sound([0.1, 0.2, 0.3, 0.4]), 2);
    expect(numbers(fast)).toEqual([[0.1, 0.3]]);
    expect(secondsOf(changeSpeed(fast, 0.5))).toBe(0.4);
    expect(numbers(changeSpeed(silence, 2))).toEqual([[]]);
  });

  it("reverses and echoes, and leaves the original alone", () => {
    const original = sound([0.8, 0, 0, 0, 0]);
    expect(numbers(reverse(original))).toEqual([[0, 0, 0, 0, 0.8]]);
    expect(numbers(addEcho(original))).toEqual([[0.8, 0, 0.4, 0, 0.2]]);
    expect(numbers(original)).toEqual([[0.8, 0, 0, 0, 0]]);
  });

  it("finds the peaks to draw", () => {
    const { channels } = sound([0.5, -0.5, 0, 0.25]);
    expect(peaksOf(channels[0] ?? new Float32Array(0), 0, 4, 2)).toEqual([
      { low: -0.5, high: 0.5 },
      { low: 0, high: 0.25 },
    ]);
  });
});

describe("WAV files", () => {
  const stereo: Sound = {
    rate: 22_050,
    channels: [Float32Array.of(0, 0.5, -1), Float32Array.of(1, -0.25, 0)],
  };

  it("come back the way they were saved", () => {
    const read = decodeWav(encodeWav(stereo));
    expect(read?.rate).toBe(22_050);
    expect(read && numbers(read)).toEqual([
      [0, 0.5, -1],
      [1, -0.25, 0],
    ]);
  });

  it("can have 8 bits, and chunks we don't know", () => {
    const file = encodeWav({ rate: 8000, channels: [new Float32Array(1)] });
    const bytes = new Uint8Array(file.length + 10);
    bytes.set(file.subarray(0, 36));
    bytes.set(new TextEncoder().encode("LIST"), 36);
    bytes.set([1, 0, 0, 0, 7, 0], 40);
    bytes.set(file.subarray(36), 46);
    bytes[34] = 8;
    bytes[54] = 192;
    const read = decodeWav(bytes);
    expect(read?.channels[0]?.[0]).toBe(0.5);
  });

  it("are refused when they aren't sound", () => {
    const damaged = encodeWav(stereo);
    damaged[22] = 0;
    for (const bytes of [
      new Uint8Array(0),
      new TextEncoder().encode("just some text, not a sound"),
      encodeWav(stereo).slice(0, 30),
      damaged,
    ]) {
      expect(decodeWav(bytes)).toBeNull();
    }
  });

  it("are read as far as they go when they are cut off", () => {
    const read = decodeWav(encodeWav(stereo).slice(0, 49));
    expect(read?.channels[0]).toHaveLength(1);
  });
});
