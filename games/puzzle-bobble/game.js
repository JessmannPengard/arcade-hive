import { HIGH_SCORE_KEY, CANVAS_W, CANVAS_H, BUBBLE_R, GRID_COLS, GRID_ROWS, COLORS } from "./js/constants.js";
import { clamp, keyOf, parseKey } from "./js/utils.js";
import { loadHighScore, saveHighScore } from "./js/storage.js";
import { createAudioEngine } from "./js/audio.js";
import { drawScene } from "./js/rendering.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const levelEl = document.getElementById("level");
const shotsEl = document.getElementById("shots");
const stateEl = document.getElementById("state");

const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const btnFire = document.getElementById("btn-fire");

const keys = new Set();
const touch = { left: false, right: false, fire: false };
const audio = createAudioEngine();

const state = {
  score: 0,
  highScore: 0,
  level: 1,
  shots: 0,
  started: false,
  paused: false,
  gameOver: false,
};

let grid = [];
let angle = -Math.PI / 2;
let currentColor = COLORS[0];
let nextColor = COLORS[1];
let shot = null;
let frame = 0;

function cellPos(c, r) {
  return {
    x: 50 + c * BUBBLE_R * 2 + (r % 2 ? BUBBLE_R : 0),
    y: 40 + r * (BUBBLE_R * 1.72),
  };
}

function nearestCell(x, y) {
  const r = clamp(Math.round((y - 40) / (BUBBLE_R * 1.72)), 0, GRID_ROWS - 1);
  const offset = r % 2 ? BUBBLE_R : 0;
  const c = clamp(Math.round((x - 50 - offset) / (BUBBLE_R * 2)), 0, GRID_COLS - 1);
  return { c, r };
}

function neighbors(c, r) {
  const even = r % 2 === 0;
  const set = even
    ? [[c - 1, r], [c + 1, r], [c, r - 1], [c - 1, r - 1], [c, r + 1], [c - 1, r + 1]]
    : [[c - 1, r], [c + 1, r], [c + 1, r - 1], [c, r - 1], [c + 1, r + 1], [c, r + 1]];
  return set.filter(([nc, nr]) => nc >= 0 && nc < GRID_COLS && nr >= 0 && nr < GRID_ROWS);
}

function syncHighScore() {
  if (state.score > state.highScore) {
    state.highScore = state.score;
    saveHighScore(HIGH_SCORE_KEY, state.highScore);
  }
}

function addScore(points) {
  state.score += points;
  syncHighScore();
}

function updateHud() {
  scoreEl.textContent = `Puntos: ${state.score}`;
  bestEl.textContent = `Record: ${state.highScore}`;
  levelEl.textContent = `Nivel: ${state.level}`;
  shotsEl.textContent = `Disparos: ${state.shots}`;
  if (state.gameOver) stateEl.textContent = "Estado: GAME OVER";
  else if (state.paused) stateEl.textContent = "Estado: PAUSA";
  else if (!state.started) stateEl.textContent = "Estado: READY";
  else stateEl.textContent = "Estado: PLAY";
}

function randomColor() {
  return COLORS[(Math.random() * COLORS.length) | 0];
}

function setupGrid() {
  grid = Array.from({ length: GRID_ROWS }, () => Array.from({ length: GRID_COLS }, () => null));
  const fillRows = 6 + Math.min(3, state.level - 1);
  for (let r = 0; r < fillRows; r += 1) {
    for (let c = 0; c < GRID_COLS; c += 1) {
      if (Math.random() < 0.12) continue;
      grid[r][c] = randomColor();
    }
  }
}

function startIfNeeded() {
  if (!state.started) state.started = true;
  audio.initAudio();
}

function resetRound(keepLevel) {
  if (!keepLevel) state.level = 1;
  state.shots = 0;
  shot = null;
  angle = -Math.PI / 2;
  currentColor = randomColor();
  nextColor = randomColor();
  setupGrid();
  updateHud();
}

function restartAll(startGame) {
  state.score = 0;
  state.level = 1;
  state.started = Boolean(startGame);
  state.paused = false;
  state.gameOver = false;
  resetRound(true);
}

function floodMatch(c0, r0, color) {
  const queue = [[c0, r0]];
  const seen = new Set([keyOf(c0, r0)]);
  while (queue.length) {
    const [c, r] = queue.shift();
    for (const [nc, nr] of neighbors(c, r)) {
      const k = keyOf(nc, nr);
      if (seen.has(k)) continue;
      if (grid[nr][nc] !== color) continue;
      seen.add(k);
      queue.push([nc, nr]);
    }
  }
  return seen;
}

function removeFloating() {
  const queue = [];
  const anchored = new Set();
  for (let c = 0; c < GRID_COLS; c += 1) {
    if (!grid[0][c]) continue;
    queue.push([c, 0]);
    anchored.add(keyOf(c, 0));
  }

  while (queue.length) {
    const [c, r] = queue.shift();
    for (const [nc, nr] of neighbors(c, r)) {
      const k = keyOf(nc, nr);
      if (anchored.has(k) || !grid[nr][nc]) continue;
      anchored.add(k);
      queue.push([nc, nr]);
    }
  }

  let dropped = 0;
  for (let r = 0; r < GRID_ROWS; r += 1) {
    for (let c = 0; c < GRID_COLS; c += 1) {
      const k = keyOf(c, r);
      if (!grid[r][c]) continue;
      if (anchored.has(k)) continue;
      grid[r][c] = null;
      dropped += 1;
    }
  }
  return dropped;
}

function lockShot() {
  if (!shot) return;
  const cell = nearestCell(shot.x, shot.y);
  let target = cell;
  if (grid[target.r][target.c]) {
    let best = null;
    let bestDist = Number.POSITIVE_INFINITY;
    for (const [nc, nr] of neighbors(target.c, target.r)) {
      if (grid[nr][nc]) continue;
      const p = cellPos(nc, nr);
      const d = (p.x - shot.x) ** 2 + (p.y - shot.y) ** 2;
      if (d < bestDist) {
        best = { c: nc, r: nr };
        bestDist = d;
      }
    }
    if (!best) {
      shot = null;
      return;
    }
    target = best;
  }

  grid[target.r][target.c] = shot.color;
  const matched = floodMatch(target.c, target.r, shot.color);
  if (matched.size >= 3) {
    for (const k of matched) {
      const { c, r } = parseKey(k);
      grid[r][c] = null;
    }
    const dropped = removeFloating();
    addScore(matched.size * 20 + dropped * 30);
    audio.sfxPop();
    if (dropped > 0) audio.sfxDrop();
  }

  shot = null;
  currentColor = nextColor;
  nextColor = randomColor();
  state.shots += 1;
}

function updateInput() {
  if (!state.started || state.paused || state.gameOver) return;
  const left = keys.has("ArrowLeft") || keys.has("a") || keys.has("A") || touch.left;
  const right = keys.has("ArrowRight") || keys.has("d") || keys.has("D") || touch.right;
  const fire = keys.has(" ") || touch.fire;
  const swap = keys.has("ArrowUp") || keys.has("w") || keys.has("W");

  if (left) angle -= 0.04;
  if (right) angle += 0.04;
  angle = clamp(angle, -Math.PI + 0.4, -0.4);

  if (swap) {
    [currentColor, nextColor] = [nextColor, currentColor];
    keys.delete("ArrowUp");
    keys.delete("w");
    keys.delete("W");
    audio.sfxSwap();
  }

  if (fire && !shot) {
    shot = {
      x: CANVAS_W / 2,
      y: CANVAS_H - 42,
      vx: Math.cos(angle) * 7.2,
      vy: Math.sin(angle) * 7.2,
      color: currentColor,
    };
    audio.sfxShoot();
  }
}

function updateShot() {
  if (!shot || state.paused || state.gameOver) return;
  shot.x += shot.vx;
  shot.y += shot.vy;
  if (shot.x <= 34 || shot.x >= CANVAS_W - 34) {
    shot.vx *= -1;
    shot.x = clamp(shot.x, 34, CANVAS_W - 34);
  }
  if (shot.y <= 40) {
    shot.y = 40;
    lockShot();
    return;
  }

  for (let r = 0; r < GRID_ROWS; r += 1) {
    for (let c = 0; c < GRID_COLS; c += 1) {
      if (!grid[r][c]) continue;
      const p = cellPos(c, r);
      const dx = p.x - shot.x;
      const dy = p.y - shot.y;
      if (dx * dx + dy * dy <= (BUBBLE_R * 2 - 2) ** 2) {
        lockShot();
        return;
      }
    }
  }
}

function checkEndConditions() {
  const hasAny = grid.some((row) => row.some(Boolean));
  if (!hasAny) {
    state.level += 1;
    addScore(1200);
    resetRound(true);
    return;
  }
  const bottomDanger = grid[GRID_ROWS - 2].some(Boolean) || grid[GRID_ROWS - 1].some(Boolean);
  if (bottomDanger) {
    state.gameOver = true;
    audio.sfxLose();
  }
}

function bindHold(button, onDown, onUp) {
  if (!button) return;
  const down = (event) => { event.preventDefault(); startIfNeeded(); onDown(); };
  const up = (event) => { event.preventDefault(); onUp(); };
  button.addEventListener("pointerdown", down);
  button.addEventListener("pointerup", up);
  button.addEventListener("pointerleave", up);
  button.addEventListener("pointercancel", up);
}

bindHold(btnLeft, () => { touch.left = true; }, () => { touch.left = false; });
bindHold(btnRight, () => { touch.right = true; }, () => { touch.right = false; });
bindHold(btnFire, () => { touch.fire = true; }, () => { touch.fire = false; });

window.addEventListener("keydown", (event) => {
  keys.add(event.key);
  if (["ArrowLeft", "ArrowRight", "ArrowUp", " ", "a", "A", "d", "D", "w", "W"].includes(event.key)) startIfNeeded();
  if (event.key === "p" || event.key === "P") {
    if (state.started && !state.gameOver) state.paused = !state.paused;
  }
  if (event.key === "r" || event.key === "R") {
    startIfNeeded();
    restartAll(true);
  }
  if (["ArrowLeft", "ArrowRight", "ArrowUp", " "].includes(event.key)) event.preventDefault();
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key);
});

function loop() {
  frame += 1;
  updateInput();
  updateShot();
  if (state.started && !state.paused && !state.gameOver) checkEndConditions();
  updateHud();
  drawScene(ctx, { state, grid, angle, currentColor, nextColor, shot });
  requestAnimationFrame(loop);
}

state.highScore = loadHighScore(HIGH_SCORE_KEY);
restartAll(false);
updateHud();
loop();

