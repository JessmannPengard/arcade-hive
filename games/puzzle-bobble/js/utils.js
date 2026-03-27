export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function keyOf(c, r) {
  return `${c},${r}`;
}

export function parseKey(key) {
  const [c, r] = key.split(",").map((v) => Number.parseInt(v, 10));
  return { c, r };
}

