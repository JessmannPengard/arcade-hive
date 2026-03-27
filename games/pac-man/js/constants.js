export const HIGH_SCORE_KEY = "pacman_high_score_v1";

export const TILE_SIZE = 20;
export const MAZE_COLS = 28;
export const MAZE_ROWS = 31;
export const CANVAS_W = MAZE_COLS * TILE_SIZE;
export const CANVAS_H = MAZE_ROWS * TILE_SIZE;

export const PACMAN_SPEED = 1.8;
export const GHOST_SPEED = 1.65;
export const GHOST_FRIGHT_SPEED = 1.2;
export const GHOST_EYES_SPEED = 2.4;

export const POWER_TIME_FRAMES = 60 * 8;
export const MODE_PHASES_SEC = [7, 20, 7, 20, 5, 20, 5, null];

export function frightenedFramesForLevel(level) {
  if (level <= 1) return 60 * 6;
  if (level <= 2) return 60 * 5;
  if (level <= 4) return 60 * 4;
  if (level <= 6) return 60 * 3;
  if (level <= 8) return 60 * 2;
  return 60;
}

export const DIRS = {
  LEFT: { x: -1, y: 0, key: "left" },
  RIGHT: { x: 1, y: 0, key: "right" },
  UP: { x: 0, y: -1, key: "up" },
  DOWN: { x: 0, y: 1, key: "down" },
};

export const DIR_LIST = [DIRS.LEFT, DIRS.RIGHT, DIRS.UP, DIRS.DOWN];
