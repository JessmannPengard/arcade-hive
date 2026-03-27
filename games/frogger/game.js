import { HIGH_SCORE_KEY, TILE, COLS, ROWS, GOAL_SLOTS } from "./js/constants.js";
import { clamp, intersects } from "./js/utils.js";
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
const homesEl = document.getElementById("homes");

const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const btnUp = document.getElementById("btn-up");
const btnDown = document.getElementById("btn-down");

const keys = new Set();
const audio = createAudioEngine();

const state = {
  score: 0,
  highScore: 0,
  lives: 3,
  level: 1,
  started: false,
  paused: false,
  gameOver: false,
};

const frog = { x: 0, y: 0, w: TILE - 10, h: TILE - 10 };
let homes = new Set();
let cars = [];
let logs = [];
let moveCooldown = 0;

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
  homesEl.textContent = `Metas: ${homes.size}/5`;
}

function resetFrog() {
  frog.x = TILE * 6 + 5;
  frog.y = TILE * 13 + 5;
}

function buildTraffic() {
  cars = [];
  logs = [];
  const speedBoost = (state.level - 1) * 0.12;

  const roadRows = [6, 7, 8, 9, 10];
  const riverRows = [1, 2, 3, 4];

  roadRows.forEach((row, idx) => {
    const dir = idx % 2 === 0 ? 1 : -1;
    const speed = (1.4 + idx * 0.15 + speedBoost) * dir;
    const size = idx % 3 === 0 ? 1.8 : 1.2;
    for (let i = 0; i < 4; i += 1) {
      const x = i * 170 + idx * 30;
      cars.push({
        x: dir > 0 ? x - 180 : x,
        y: row * TILE,
        w: TILE * size,
        h: TILE,
        speed,
        color: ["#ff6b6b", "#ffd166", "#6ea0ff", "#ff9f6e", "#d17cff"][idx % 5],
      });
    }
  });

  riverRows.forEach((row, idx) => {
    const dir = idx % 2 === 0 ? -1 : 1;
    const speed = (1.05 + idx * 0.12 + speedBoost * 0.8) * dir;
    const size = idx % 2 === 0 ? 2.4 : 1.8;
    for (let i = 0; i < 4; i += 1) {
      const x = i * 180 + idx * 25;
      logs.push({
        x: dir > 0 ? x - 150 : x,
        y: row * TILE,
        w: TILE * size,
        h: TILE,
        speed,
      });
    }
  });
}

function resetRound(keepHomes) {
  if (!keepHomes) homes = new Set();
  resetFrog();
  moveCooldown = 0;
  buildTraffic();
  updateHud();
}

function restartAll(startGame) {
  state.score = 0;
  state.lives = 3;
  state.level = 1;
  state.started = Boolean(startGame);
  state.paused = false;
  state.gameOver = false;
  homes = new Set();
  resetRound(false);
}

function loseLife() {
  state.lives -= 1;
  audio.sfxDie();
  if (state.lives <= 0) {
    state.gameOver = true;
  } else {
    resetFrog();
  }
  updateHud();
}

function tryMove(dx, dy) {
  if (moveCooldown > 0) return;
  frog.x += dx * TILE;
  frog.y += dy * TILE;
  frog.x = clamp(frog.x, 0, COLS * TILE - frog.w);
  frog.y = clamp(frog.y, 0, ROWS * TILE - frog.h);
  moveCooldown = 7;
  audio.sfxJump();
  if (dy < 0) addScore(10);
}

function handleInput() {
  if (!state.started || state.paused || state.gameOver) return;
  if (keys.has("ArrowLeft") || keys.has("a") || keys.has("A")) tryMove(-1, 0);
  else if (keys.has("ArrowRight") || keys.has("d") || keys.has("D")) tryMove(1, 0);
  else if (keys.has("ArrowUp") || keys.has("w") || keys.has("W")) tryMove(0, -1);
  else if (keys.has("ArrowDown") || keys.has("s") || keys.has("S")) tryMove(0, 1);
}

function moveEntities() {
  if (!state.started || state.paused || state.gameOver) return;

  for (const car of cars) {
    car.x += car.speed;
    if (car.speed > 0 && car.x > COLS * TILE + 80) car.x = -car.w - 40;
    if (car.speed < 0 && car.x + car.w < -80) car.x = COLS * TILE + 40;
  }

  for (const log of logs) {
    log.x += log.speed;
    if (log.speed > 0 && log.x > COLS * TILE + 120) log.x = -log.w - 70;
    if (log.speed < 0 && log.x + log.w < -120) log.x = COLS * TILE + 70;
  }
}

function checkCollisions() {
  if (!state.started || state.paused || state.gameOver) return;

  const row = Math.floor((frog.y + frog.h / 2) / TILE);

  if (row >= 6 && row <= 10) {
    for (const car of cars) {
      if (intersects(frog, car)) {
        loseLife();
        return;
      }
    }
  }

  if (row >= 1 && row <= 4) {
    let onLog = false;
    for (const log of logs) {
      if (intersects(frog, log)) {
        onLog = true;
        frog.x += log.speed;
        break;
      }
    }
    if (!onLog) {
      loseLife();
      return;
    }
    if (frog.x < 0 || frog.x + frog.w > COLS * TILE) {
      loseLife();
      return;
    }
  }

  if (row === 0) {
    const frogCenterCol = Math.round((frog.x + frog.w / 2) / TILE);
    const slotIndex = GOAL_SLOTS.findIndex((slot) => Math.abs(slot - frogCenterCol) <= 0);
    if (slotIndex >= 0 && !homes.has(slotIndex)) {
      homes.add(slotIndex);
      addScore(250);
      audio.sfxGoal();
      resetFrog();
      if (homes.size === 5) {
        state.level += 1;
        addScore(1000);
        homes = new Set();
        audio.sfxLevel();
        resetRound(true);
      }
    } else {
      loseLife();
    }
  }
}

function bindPress(button, fn) {
  if (!button) return;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    startIfNeeded();
    fn();
  });
}

function startIfNeeded() {
  if (!state.started) state.started = true;
  audio.initAudio();
}

bindPress(btnLeft, () => tryMove(-1, 0));
bindPress(btnRight, () => tryMove(1, 0));
bindPress(btnUp, () => tryMove(0, -1));
bindPress(btnDown, () => tryMove(0, 1));

window.addEventListener("keydown", (event) => {
  keys.add(event.key);
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "a", "A", "d", "D", "w", "W", "s", "S"].includes(event.key)) {
    startIfNeeded();
  }
  if (event.key === "p" || event.key === "P") {
    if (state.started && !state.gameOver) state.paused = !state.paused;
  }
  if (event.key === "r" || event.key === "R") {
    startIfNeeded();
    restartAll(true);
  }
  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) event.preventDefault();
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key);
});

function loop() {
  if (moveCooldown > 0) moveCooldown -= 1;
  handleInput();
  moveEntities();
  checkCollisions();
  updateHud();

  drawScene(ctx, { state, frog, cars, logs, homes });
  requestAnimationFrame(loop);
}

state.highScore = loadHighScore(HIGH_SCORE_KEY);
restartAll(false);
updateHud();
loop();

