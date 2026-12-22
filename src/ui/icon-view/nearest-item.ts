const directions = new Map([
  ["ArrowLeft", { x: -1, y: 0 }],
  ["ArrowRight", { x: 1, y: 0 }],
  ["ArrowUp", { x: 0, y: -1 }],
  ["ArrowDown", { x: 0, y: 1 }],
]);

/** The closest item in the direction of an arrow key. */
export const nearestItem = (
  root: HTMLElement,
  fromId: string | null,
  key: string,
): HTMLElement | null => {
  const direction = directions.get(key);
  const items = [...root.querySelectorAll<HTMLElement>("[data-item]")];
  const from = items.find((item) => item.dataset.item === fromId);
  if (!direction) return null;
  if (!from) return items[0] ?? null;

  const start = from.getBoundingClientRect();
  let best: { item: HTMLElement; distance: number } | null = null;
  for (const item of items) {
    const box = item.getBoundingClientRect();
    const x = box.left - start.left;
    const y = box.top - start.top;
    const ahead = x * direction.x + y * direction.y;
    if (ahead <= 0) continue;
    // Something straight ahead beats something closer but off to the side.
    const aside = Math.abs(x * direction.y) + Math.abs(y * direction.x);
    const distance = ahead + aside * 3;
    if (!best || distance < best.distance) best = { item, distance };
  }
  return best?.item ?? null;
};
