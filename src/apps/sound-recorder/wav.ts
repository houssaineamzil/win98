import type { Samples, Sound } from "./sound";

const HEADER_SIZE = 44;
const BYTES = 2;
const LOUDEST = 0x7fff;

/** A WAV file, with 16 bits for each number. */
export const encodeWav = ({
  rate,
  channels,
}: Sound): Uint8Array<ArrayBuffer> => {
  const count = channels.length;
  const size = (channels[0]?.length ?? 0) * count * BYTES;
  const bytes = new Uint8Array(HEADER_SIZE + size);
  const view = new DataView(bytes.buffer);
  const text = (place: number, letters: string) =>
    bytes.set(new TextEncoder().encode(letters), place);

  text(0, "RIFF");
  view.setUint32(4, HEADER_SIZE - 8 + size, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, PCM, true);
  view.setUint16(22, count, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * count * BYTES, true);
  view.setUint16(32, count * BYTES, true);
  view.setUint16(34, BYTES * 8, true);
  text(36, "data");
  view.setUint32(40, size, true);
  channels.forEach((samples, channel) => {
    samples.forEach((value, index) => {
      const place = HEADER_SIZE + (index * count + channel) * BYTES;
      view.setInt16(place, Math.round(value * LOUDEST), true);
    });
  });
  return bytes;
};

const PCM = 1;
const FLOAT = 3;
const EXTENSIBLE = 0xfffe;
const RATES = { lowest: 3000, highest: 192_000 };
const MOST_CHANNELS = 8;

type ReadNumber = (view: DataView, place: number) => number;

const readers = new Map<string, ReadNumber>([
  [`${PCM}-8`, (view, place) => (view.getUint8(place) - 128) / 128],
  [`${PCM}-16`, (view, place) => view.getInt16(place, true) / 0x8000],
  [
    `${PCM}-24`,
    (view, place) =>
      (view.getInt8(place + 2) * 0x10000 + view.getUint16(place, true)) /
      0x800000,
  ],
  [`${PCM}-32`, (view, place) => view.getInt32(place, true) / 0x80000000],
  [`${FLOAT}-32`, (view, place) => view.getFloat32(place, true)],
]);

interface Chunk {
  readonly start: number;
  readonly size: number;
}

/** A WAV file is a row of named chunks. Damaged sizes stop at the end. */
const chunksOf = (view: DataView): ReadonlyMap<string, Chunk> => {
  const chunks = new Map<string, Chunk>();
  let place = 12;
  while (place + 8 <= view.byteLength) {
    const name = nameAt(view, place);
    const start = place + 8;
    const size = Math.min(
      view.getUint32(place + 4, true),
      view.byteLength - start,
    );
    if (!chunks.has(name)) chunks.set(name, { start, size });
    // Chunks start at even places.
    place = start + size + (size % 2);
  }
  return chunks;
};

const nameAt = (view: DataView, place: number): string =>
  String.fromCharCode(
    ...[0, 1, 2, 3].map((index) => view.getUint8(place + index)),
  );

/** `null` when it isn't a WAV file, or one with compressed sound. */
export const decodeWav = (bytes: Uint8Array<ArrayBuffer>): Sound | null => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 12 || nameAt(view, 0) !== "RIFF") return null;
  if (nameAt(view, 8) !== "WAVE") return null;
  const chunks = chunksOf(view);
  const format = chunks.get("fmt ");
  const data = chunks.get("data");
  if (!format || !data || format.size < 16) return null;

  const kind = view.getUint16(format.start, true);
  const count = view.getUint16(format.start + 2, true);
  const rate = view.getUint32(format.start + 4, true);
  const bits = view.getUint16(format.start + 14, true);
  const realKind =
    kind === EXTENSIBLE && format.size >= 26
      ? view.getUint16(format.start + 24, true)
      : kind;
  const read = readers.get(`${realKind}-${bits}`);
  if (!read || count < 1 || count > MOST_CHANNELS) return null;
  if (rate < RATES.lowest || rate > RATES.highest) return null;

  const width = bits / 8;
  const size = Math.floor(data.size / (width * count));
  const channels = Array.from({ length: count }, (_, channel): Samples => {
    const samples = new Float32Array(size);
    for (let index = 0; index < size; index += 1) {
      const place = data.start + (index * count + channel) * width;
      samples[index] = read(view, place);
    }
    return samples;
  });
  return { rate, channels };
};
