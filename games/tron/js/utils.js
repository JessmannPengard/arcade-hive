export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function keyOf(x, y) {
  return `${x},${y}`;
}
