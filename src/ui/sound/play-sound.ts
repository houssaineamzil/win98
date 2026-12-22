const sounds = { chord: "/audio/CHORD.wav" } as const;

export const playSound = (name: keyof typeof sounds): void => {
  // Browsers refuse to play sound before the first click. That's fine.
  new Audio(sounds[name]).play().catch(() => {});
};
