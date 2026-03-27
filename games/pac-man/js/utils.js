import { TILE_SIZE } from "./constants.js";

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function keyOf(x, y) {
  return `${x},${y}`;
}

export function toTile(value) {
  return Math.floor(value / TILE_SIZE);
}

export function centerOfTile(tile) {
  return tile * TILE_SIZE + TILE_SIZE / 2;
}

export function distance(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function chooseBestDirection(candidates, target) {
  let best = candidates[0];
  let bestDist = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    const nx = candidate.nextX;
    const ny = candidate.nextY;
    const dist = (target.x - nx) ** 2 + (target.y - ny) ** 2;
    if (dist < bestDist) {
      best = candidate;
      bestDist = dist;
    }
  }

  return best;
}
