import {
  HIGH_SCORE_KEY,
  TILE,
  COLS,
  ROWS,
  CANVAS_W,
  CANVAS_H,
  PLAYER_W,
  PLAYER_H,
  ENEMY_W,
  ENEMY_H,
} from "./js/constants.js";
import { clamp, intersects, keyOf } from "./js/utils.js";
import { loadHighScore, saveHighScore } from "./js/storage.js";
import { createAudioEngine } from "./js/audio.js";
import { drawScene } from "./js/rendering.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const livesEl = document.getElementById("lives");
const levelEl = document.getElementById("level");
const enemiesEl = document.getElementById("enemies");

const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const btnUp = document.getElementById("btn-up");
const btnDown = document.getElementById("btn-down");
const btnFire = document.getElementById("btn-fire");

const audio = createAudioEngine();
const keys = new Set();
const touch = { left: false, right: false, up: false, down: false, fire: false };

const state = {
  score: 0,
  highScore: 0,
  lives: 3,
  level: 1,
  started: false,
  paused: false,
  gameOver: false,
};

const player = {
  x: TILE * 6 + 7,
  y: TILE * 6 + 7,
  w: PLAYER_W,
  h: PLAYER_H,
  dir: { x: 1, y: 0 },
  speed: 2.2,
};

const pump = {
  active: false,
  x: 0,
  y: 0,
  timer: 0,
  cooldown: 0,
};

let dug = new Set();
let enemies = [];
let frame = 0;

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
  livesEl.textContent = `Vidas: ${state.lives}`;
  levelEl.textContent = `Nivel: ${state.level}`;
  enemiesEl.textContent = `Enemigos: ${enemies.length}`;
}

function carveAt(x, y) {
  const tx = clamp(Math.floor((x + PLAYER_W / 2) / TILE), 0, COLS - 1);
  const ty = clamp(Math.floor((y + PLAYER_H / 2) / TILE), 0, ROWS - 1);
  dug.add(keyOf(tx, ty));
}

function isDug(x, y) {
  const tx = clamp(Math.floor(x / TILE), 0, COLS - 1);
  const ty = clamp(Math.floor(y / TILE), 0, ROWS - 1);
  return dug.has(keyOf(tx, ty));
}

function spawnEnemies() {
  enemies = [];
  const count = 4 + Math.min(4, state.level);
  for (let i = 0; i < count; i += 1) {
    const tx = 2 + (i * 2) % 10;
    const ty = 2 + Math.floor(i / 2) * 2;
    enemies.push({
      x: tx * TILE + 7,
      y: ty * TILE + 7,
      w: ENEMY_W,
      h: ENEMY_H,
      type: i % 3 === 0 ? "fygar" : "pooka",
      dir: { x: Math.random() < 0.5 ? -1 : 1, y: 0 },
      speed: 1.2 + state.level * 0.07,
      inflate: 0,
      inflateTimer: 0,
      ghostTimer: 0,
      ghostCooldown: 140 + Math.random() * 120,
    });
  }
}

function resetRound(keepLevel) {
  if (!keepLevel) state.level = 1;
  dug = new Set();
  for (let y = 0; y < ROWS; y += 1) {
    dug.add(keyOf(6, y));
    dug.add(keyOf(7, y));
  }
  for (let x = 0; x < COLS; x += 1) {
    dug.add(keyOf(x, 6));
    dug.add(keyOf(x, 7));
  }
  player.x = TILE * 6 + 7;
  player.y = TILE * 6 + 7;
  player.dir = { x: 1, y: 0 };
  pump.active = false;
  pump.cooldown = 0;
  spawnEnemies();
  updateHud();
}

function restartAll(startGame) {
  state.score = 0;
  state.lives = 3;
  state.level = 1;
  state.started = Boolean(startGame);
  state.paused = false;
  state.gameOver = false;
  resetRound(true);
}

function startIfNeeded() {
  if (!state.started) state.started = true;
  audio.initAudio();
}

function loseLife() {
  state.lives -= 1;
  audio.sfxHit();
  if (state.lives <= 0) {
    state.gameOver = true;
  } else {
    player.x = TILE * 6 + 7;
    player.y = TILE * 6 + 7;
    player.dir = { x: 1, y: 0 };
  }
  updateHud();
}

function movePlayer() {
  if (!state.started || state.paused || state.gameOver) return;

  let dx = 0;
  let dy = 0;
  if (keys.has("ArrowLeft") || keys.has("a") || keys.has("A") || touch.left) dx -= 1;
  if (keys.has("ArrowRight") || keys.has("d") || keys.has("D") || touch.right) dx += 1;
  if (keys.has("ArrowUp") || keys.has("w") || keys.has("W") || touch.up) dy -= 1;
  if (keys.has("ArrowDown") || keys.has("s") || keys.has("S") || touch.down) dy += 1;

  if (dx !== 0 || dy !== 0) {
    if (Math.abs(dx) > Math.abs(dy)) dy = 0;
    else dx = 0;
    player.dir = { x: dx === 0 ? player.dir.x : dx, y: dy === 0 ? player.dir.y : dy };
  }

  player.x += dx * player.speed;
  player.y += dy * player.speed;
  player.x = clamp(player.x, 0, CANVAS_W - player.w);
  player.y = clamp(player.y, 0, CANVAS_H - player.h);
  carveAt(player.x, player.y);

  if ((dx !== 0 || dy !== 0) && frame % 8 === 0) audio.sfxDig();
}

function updatePump() {
  if (!state.started || state.paused || state.gameOver) return;

  if (pump.cooldown > 0) pump.cooldown -= 1;
  if (pump.timer > 0) pump.timer -= 1;
  if (pump.timer <= 0) pump.active = false;

  const firing = keys.has(" ") || touch.fire;
  if (!firing || pump.cooldown > 0) return;

  const startX = player.x + player.w / 2;
  const startY = player.y + player.h / 2;
  const len = 56;
  pump.x = startX + player.dir.x * len;
  pump.y = startY + player.dir.y * len;
  pump.active = true;
  pump.timer = 7;
  pump.cooldown = 9;
  audio.sfxPump();

  const hoseBox = {
    x: Math.min(startX, pump.x),
    y: Math.min(startY, pump.y),
    w: Math.max(3, Math.abs(pump.x - startX) + 4),
    h: Math.max(3, Math.abs(pump.y - startY) + 4),
  };

  for (let i = enemies.length - 1; i >= 0; i -= 1) {
    const enemy = enemies[i];
    if (enemy.ghostTimer > 0) continue;
    if (!intersects(hoseBox, enemy)) continue;
    enemy.inflate += 1;
    enemy.inflateTimer = 45;
    if (enemy.inflate >= 4) {
      addScore(enemy.type === "fygar" ? 600 : 400);
      enemies.splice(i, 1);
      audio.sfxPop();
    }
  }
}

function pickEnemyDirection(enemy) {
  const towardX = player.x - enemy.x;
  const towardY = player.y - enemy.y;
  const preferX = Math.abs(towardX) > Math.abs(towardY);

  if (preferX) {
    enemy.dir = { x: towardX < 0 ? -1 : 1, y: 0 };
  } else {
    enemy.dir = { x: 0, y: towardY < 0 ? -1 : 1 };
  }

  if (Math.random() < 0.2) {
    if (Math.random() < 0.5) enemy.dir = { x: enemy.dir.y !== 0 ? (Math.random() < 0.5 ? -1 : 1) : 0, y: enemy.dir.x !== 0 ? (Math.random() < 0.5 ? -1 : 1) : 0 };
  }
}

function updateEnemies() {
  if (!state.started || state.paused || state.gameOver) return;

  for (const enemy of enemies) {
    if (enemy.inflateTimer > 0) {
      enemy.inflateTimer -= 1;
      if (enemy.inflateTimer <= 0 && enemy.inflate > 0) enemy.inflate -= 1;
      continue;
    }

    enemy.ghostCooldown -= 1;
    if (enemy.ghostCooldown <= 0 && enemy.ghostTimer <= 0) {
      enemy.ghostTimer = 120;
      enemy.ghostCooldown = 200 + Math.random() * 220;
    }
    if (enemy.ghostTimer > 0) enemy.ghostTimer -= 1;

    if (frame % 14 === 0) pickEnemyDirection(enemy);

    const nx = enemy.x + enemy.dir.x * enemy.speed;
    const ny = enemy.y + enemy.dir.y * enemy.speed;

    let canMove = true;
    if (enemy.ghostTimer <= 0) {
      const checkX = nx + enemy.w / 2;
      const checkY = ny + enemy.h / 2;
      canMove = isDug(checkX, checkY);
    }
    if (!canMove) {
      enemy.dir = { x: -enemy.dir.x, y: -enemy.dir.y };
      continue;
    }

    enemy.x = clamp(nx, 0, CANVAS_W - enemy.w);
    enemy.y = clamp(ny, 0, CANVAS_H - enemy.h);
  }
}

function handleCollisions() {
  if (!state.started || state.paused || state.gameOver) return;

  for (const enemy of enemies) {
    if (enemy.inflateTimer > 0) continue;
    if (intersects(player, enemy)) {
      loseLife();
      break;
    }
  }

  if (enemies.length === 0) {
    state.level += 1;
    addScore(1000);
    audio.sfxLevel();
    resetRound(true);
  }
}

function bindHold(button, onDown, onUp) {
  if (!button) return;
  const down = (event) => {
    event.preventDefault();
    startIfNeeded();
    onDown();
  };
  const up = (event) => {
    event.preventDefault();
    onUp();
  };
  button.addEventListener("pointerdown", down);
  button.addEventListener("pointerup", up);
  button.addEventListener("pointerleave", up);
  button.addEventListener("pointercancel", up);
}

bindHold(btnLeft, () => { touch.left = true; }, () => { touch.left = false; });
bindHold(btnRight, () => { touch.right = true; }, () => { touch.right = false; });
bindHold(btnUp, () => { touch.up = true; }, () => { touch.up = false; });
bindHold(btnDown, () => { touch.down = true; }, () => { touch.down = false; });
bindHold(btnFire, () => { touch.fire = true; }, () => { touch.fire = false; });

window.addEventListener("keydown", (event) => {
  keys.add(event.key);
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a", "A", "d", "D", "w", "W", "s", "S", " "].includes(event.key)) {
    startIfNeeded();
  }
  if (event.key === "p" || event.key === "P") {
    if (state.started && !state.gameOver) state.paused = !state.paused;
  }
  if (event.key === "r" || event.key === "R") {
    startIfNeeded();
    restartAll(true);
  }
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(event.key)) event.preventDefault();
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key);
});

function loop() {
  frame += 1;
  movePlayer();
  updatePump();
  updateEnemies();
  handleCollisions();
  updateHud();
  drawScene(ctx, { state, player, enemies, dug, pump });
  requestAnimationFrame(loop);
}

state.highScore = loadHighScore(HIGH_SCORE_KEY);
restartAll(false);
updateHud();
loop();

