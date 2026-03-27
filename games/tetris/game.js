import {
  HIGH_SCORE_KEY,
  BOARD_W,
  BOARD_H,
  DROP_BASE_FRAMES,
  LOCK_DELAY_FRAMES,
  SCORE_TABLE,
  SHAPES,
} from "./js/constants.js";
import { clamp, createBoard, randomBag } from "./js/utils.js";
import { loadHighScore, saveHighScore } from "./js/storage.js";
import { createAudioEngine } from "./js/audio.js";
import { drawScene } from "./js/rendering.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const linesEl = document.getElementById("lines");
const levelEl = document.getElementById("level");
const stateEl = document.getElementById("state");

const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const btnRotate = document.getElementById("btn-rotate");
const btnDrop = document.getElementById("btn-drop");

const audio = createAudioEngine();
const keys = new Set();
const sideRepeat = {
  left: 0,
  right: 0,
};

const DAS_FRAMES = 10;
const ARR_FRAMES = 2;

const state = {
  score: 0,
  highScore: 0,
  lines: 0,
  level: 1,
  started: false,
  paused: false,
  gameOver: false,
};

let board = createBoard();
let bag = [];
let nextQueue = [];
let active = null;
let holdType = null;
let canHold = true;
let frame = 0;
let dropTimer = 0;
let lockTimer = 0;

function syncHighScore() {
  if (state.score > state.highScore) {
    state.highScore = state.score;
    saveHighScore(HIGH_SCORE_KEY, state.highScore);
  }
}

function addScore(value) {
  state.score += value;
  syncHighScore();
}

function updateHud() {
  scoreEl.textContent = `Puntos: ${state.score}`;
  bestEl.textContent = `Record: ${state.highScore}`;
  linesEl.textContent = `Lineas: ${state.lines}`;
  levelEl.textContent = `Nivel: ${state.level}`;
  if (state.gameOver) stateEl.textContent = "Estado: GAME OVER";
  else if (state.paused) stateEl.textContent = "Estado: PAUSA";
  else if (!state.started) stateEl.textContent = "Estado: READY";
  else stateEl.textContent = "Estado: PLAY";
}

function pushBagIfNeeded() {
  if (bag.length === 0) bag = randomBag();
}

function pullType() {
  pushBagIfNeeded();
  return bag.shift();
}

function refillQueue() {
  while (nextQueue.length < 5) nextQueue.push(pullType());
}

function newPiece(type) {
  return {
    type,
    rot: 0,
    x: 3,
    y: -1,
  };
}

function canPlace(piece) {
  const shape = SHAPES[piece.type][piece.rot];
  for (const [cx, cy] of shape) {
    const x = piece.x + cx;
    const y = piece.y + cy;
    if (x < 0 || x >= BOARD_W || y >= BOARD_H) return false;
    if (y >= 0 && board[y][x]) return false;
  }
  return true;
}

function tryMove(dx, dy) {
  if (!active) return false;
  const candidate = { ...active, x: active.x + dx, y: active.y + dy };
  if (!canPlace(candidate)) return false;
  active = candidate;
  if (dx !== 0) lockTimer = 0;
  return true;
}

function rotate() {
  if (!active) return;
  const candidate = { ...active, rot: (active.rot + 1) % 4 };
  const kicks = [0, -1, 1, -2, 2];
  for (const k of kicks) {
    const moved = { ...candidate, x: candidate.x + k };
    if (canPlace(moved)) {
      active = moved;
      lockTimer = 0;
      audio.sfxRotate();
      return;
    }
  }
}

function lockPiece() {
  if (!active) return;
  const shape = SHAPES[active.type][active.rot];
  for (const [cx, cy] of shape) {
    const x = active.x + cx;
    const y = active.y + cy;
    if (y < 0) {
      state.gameOver = true;
      audio.sfxGameOver();
      return;
    }
    board[y][x] = active.type;
  }
  audio.sfxLock();
  clearLines();
  spawnNext();
}

function clearLines() {
  let cleared = 0;

  for (let y = BOARD_H - 1; y >= 0; y -= 1) {
    if (board[y].every((cell) => Boolean(cell))) {
      board.splice(y, 1);
      board.unshift(Array.from({ length: BOARD_W }, () => null));
      cleared += 1;
      y += 1;
    }
  }

  if (cleared > 0) {
    state.lines += cleared;
    state.level = 1 + Math.floor(state.lines / 10);
    const points = [0, SCORE_TABLE.line1, SCORE_TABLE.line2, SCORE_TABLE.line3, SCORE_TABLE.line4][cleared] || 0;
    addScore(points * state.level);
    audio.sfxLine(cleared);
  }
}

function spawnNext() {
  refillQueue();
  active = newPiece(nextQueue.shift());
  canHold = true;
  dropTimer = 0;
  lockTimer = 0;
  refillQueue();
  if (!canPlace(active)) {
    state.gameOver = true;
    audio.sfxGameOver();
  }
}

function hardDrop() {
  if (!active || state.gameOver) return;
  let distance = 0;
  while (tryMove(0, 1)) distance += 1;
  if (distance > 0) {
    addScore(distance * SCORE_TABLE.hard);
    audio.sfxDrop();
  }
  lockPiece();
}

function hold() {
  if (!active || !canHold || state.gameOver) return;
  const current = active.type;
  if (!holdType) {
    holdType = current;
    spawnNext();
  } else {
    active = newPiece(holdType);
    holdType = current;
    if (!canPlace(active)) {
      state.gameOver = true;
      audio.sfxGameOver();
    }
  }
  canHold = false;
}

function ghostPiece() {
  if (!active) return null;
  const ghost = { ...active };
  while (canPlace({ ...ghost, y: ghost.y + 1 })) ghost.y += 1;
  return ghost;
}

function fallInterval() {
  return Math.max(6, DROP_BASE_FRAMES - (state.level - 1) * 4);
}

function startIfNeeded() {
  if (!state.started) state.started = true;
  audio.initAudio();
}

function resetAll(startGame) {
  state.score = 0;
  state.lines = 0;
  state.level = 1;
  state.started = Boolean(startGame);
  state.paused = false;
  state.gameOver = false;

  board = createBoard();
  bag = [];
  nextQueue = [];
  active = null;
  holdType = null;
  canHold = true;
  dropTimer = 0;
  lockTimer = 0;
  refillQueue();
  spawnNext();
  updateHud();
}

function handleInputs() {
  if (!state.started || state.paused || state.gameOver) return;

  const leftPressed = keys.has("ArrowLeft") || keys.has("a") || keys.has("A");
  const rightPressed = keys.has("ArrowRight") || keys.has("d") || keys.has("D");

  if (leftPressed && !rightPressed) {
    sideRepeat.left += 1;
    sideRepeat.right = 0;
    if (sideRepeat.left === 1 || (sideRepeat.left > DAS_FRAMES && (sideRepeat.left - DAS_FRAMES) % ARR_FRAMES === 0)) {
      if (tryMove(-1, 0)) audio.sfxMove();
    }
  } else if (rightPressed && !leftPressed) {
    sideRepeat.right += 1;
    sideRepeat.left = 0;
    if (sideRepeat.right === 1 || (sideRepeat.right > DAS_FRAMES && (sideRepeat.right - DAS_FRAMES) % ARR_FRAMES === 0)) {
      if (tryMove(1, 0)) audio.sfxMove();
    }
  } else {
    sideRepeat.left = 0;
    sideRepeat.right = 0;
  }
}

function stepGame() {
  if (!state.started || state.paused || state.gameOver || !active) return;

  dropTimer += 1;
  const softDropHeld = keys.has("ArrowDown") || keys.has("s") || keys.has("S");

  const grounded = !canPlace({ ...active, y: active.y + 1 });
  if (grounded) {
    lockTimer += 1;
    if (lockTimer >= LOCK_DELAY_FRAMES) {
      lockPiece();
      return;
    }
  } else {
    lockTimer = 0;
  }

  const tick = softDropHeld ? 2 : fallInterval();
  if (dropTimer >= tick) {
    dropTimer = 0;
    if (tryMove(0, 1)) {
      if (softDropHeld) addScore(SCORE_TABLE.soft);
    }
  }
}

function bindPress(button, onPress) {
  if (!button) return;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    startIfNeeded();
    onPress();
  });
}

bindPress(btnLeft, () => { if (!state.paused && !state.gameOver && tryMove(-1, 0)) audio.sfxMove(); });
bindPress(btnRight, () => { if (!state.paused && !state.gameOver && tryMove(1, 0)) audio.sfxMove(); });
bindPress(btnRotate, () => { if (!state.paused && !state.gameOver) rotate(); });
bindPress(btnDrop, () => { if (!state.paused && !state.gameOver) hardDrop(); });

window.addEventListener("keydown", (event) => {
  keys.add(event.key);

  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " ", "a", "A", "d", "D", "s", "S", "w", "W", "c", "C"].includes(event.key)) {
    startIfNeeded();
  }

  if (event.key === "ArrowUp" || event.key === "w" || event.key === "W") rotate();
  if (event.key === " ") hardDrop();
  if (event.key === "c" || event.key === "C") hold();
  if (event.key === "p" || event.key === "P") {
    if (state.started && !state.gameOver) state.paused = !state.paused;
  }
  if (event.key === "r" || event.key === "R") {
    startIfNeeded();
    resetAll(true);
  }

  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(event.key)) {
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key);
  if (["ArrowLeft", "a", "A"].includes(event.key)) sideRepeat.left = 0;
  if (["ArrowRight", "d", "D"].includes(event.key)) sideRepeat.right = 0;
});

function loop() {
  frame += 1;
  handleInputs();
  stepGame();
  updateHud();

  drawScene(ctx, {
    board,
    active,
    ghostPiece: ghostPiece(),
    nextType: nextQueue[0],
    holdType,
    state,
  });

  requestAnimationFrame(loop);
}

state.highScore = loadHighScore(HIGH_SCORE_KEY);
resetAll(false);
updateHud();
loop();
