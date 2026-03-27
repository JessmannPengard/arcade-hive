export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function intersects(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function lineYAt(platform, x) {
  const t = (x - platform.x1) / (platform.x2 - platform.x1 || 1);
  return platform.y1 + (platform.y2 - platform.y1) * t;
}

