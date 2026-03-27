import { BOARD_H, BOARD_W, PIECES } from "./constants.js";

export function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

export function createBoard() {
  return Array.from({ length: BOARD_H }, () => Array.from({ length: BOARD_W }, () => null));
}

export function randomBag() {
  const bag = [...PIECES];
  for (let i = bag.length - 1; i > 0; i -= 1) {
    const j = (Math.random() * (i + 1)) | 0;
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

