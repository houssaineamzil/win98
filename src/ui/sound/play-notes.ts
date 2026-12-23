/** A pitch in hertz, or 0 for silence, and how many milliseconds it lasts. */
export type Note = readonly [pitch: number, length: number];

const VOLUME = 0.04;

let speaker: AudioContext | null = null;

/** Beeps like an old game. A browser that refuses to play stays quiet. */
export const playNotes = (notes: readonly Note[]): void => {
  try {
    speaker ??= new AudioContext();
    const { currentTime, destination, state } = speaker;
    if (state === "suspended") void speaker.resume().catch(() => {});
    const volume = speaker.createGain();
    const wave = speaker.createOscillator();
    wave.type = "square";
    wave.connect(volume).connect(destination);
    let time = currentTime;
    for (const [pitch, length] of notes) {
      volume.gain.setValueAtTime(pitch === 0 ? 0 : VOLUME, time);
      if (pitch > 0) wave.frequency.setValueAtTime(pitch, time);
      time += length / 1000;
    }
    volume.gain.setValueAtTime(0, time);
    wave.start(currentTime);
    wave.stop(time);
  } catch {
    // Too many sounds at once, or no way to play them.
  }
};
