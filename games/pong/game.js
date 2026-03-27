import {
  HIGH_SCORE_KEY,
  CANVAS_W,
  CANVAS_H,
  PADDLE_W,
  PADDLE_H,
  PADDLE_SPEED,
  BALL_SIZE,
  BALL_BASE_SPEED,
  WIN_SCORE,
} from "./js/constants.js";
import { clamp } from "./js/utils.js";
import { loadHighScore, saveHighScore } from "./js/storage.js";
import { createAudioEngine } from "./js/audio.js";
import { drawScene } from "./js/rendering.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const scoreEl = document.getElementById("score");
const livesEl = document.getElementById("lives");
const levelEl = document.getElementById("level");
const bestEl = document.getElementById("best");

const btnUp = document.getElementById("btn-up");
const btnDown = document.getElementById("btn-down");
const btnStart = document.getElementById("btn-start");

const audio = createAudioEngine();
const keys = new Set();
const touch = { up: false, down: false };

const state = {
  started: false,
  paused: false,
  gameOver: false,
  level: 1,
  best: 0,
  frame: 0,
};

const score = { player: 0, cpu: 0 };

const player = { x: 24, y: CANVAS_H / 2 - PADDLE_H / 2, w: PADDLE_W, h: PADDLE_H, speed: PADDLE_SPEED };
const cpu = { x: CANVAS_W - 24 - PADDLE_W, y: CANVAS_H / 2 - PADDLE_H / 2, w: PADDLE_W, h: PADDLE_H, speed: 4.6 };
const ball = { x: 0, y: 0, w: BALL_SIZE, h: BALL_SIZE, vx: 0, vy: 0 };

function syncBest() {
  if (score.player > state.best) {
    state.best = score.player;
    saveHighScore(HIGH_SCORE_KEY, state.best);
  }
}

function updateHud() {
  scoreEl.textContent = `Puntos: ${score.player} - ${score.cpu}`;
  livesEl.textContent = `Ronda: ${score.player + score.cpu + 1}`;
  levelEl.textContent = `Nivel IA: ${state.level}`;
  bestEl.textContent = `Record: ${state.best}`;
}

function resetBall(dir = Math.random() < 0.5 ? -1 : 1) {
  ball.x = CANVAS_W / 2 - BALL_SIZE / 2;
  ball.y = CANVAS_H / 2 - BALL_SIZE / 2;
  const angle = (Math.random() * 0.5 - 0.25);
  const speed = BALL_BASE_SPEED + (state.level - 1) * 0.35;
  ball.vx = Math.cos(angle) * speed * dir;
  ball.vy = Math.sin(angle) * speed;
}

function restartAll(startGame) {
  state.started = Boolean(startGame);
  state.paused = false;
  state.gameOver = false;
  state.level = 1;
  score.player = 0;
  score.cpu = 0;
  player.y = CANVAS_H / 2 - PADDLE_H / 2;
  cpu.y = CANVAS_H / 2 - PADDLE_H / 2;
  cpu.speed = 4.6;
  resetBall();
  updateHud();
}

function startIfNeeded() {
  if (!state.started) state.started = true;
  audio.initAudio();
}

function updatePlayer() {
  const up = keys.has("ArrowUp") || keys.has("w") || keys.has("W") || touch.up;
  const down = keys.has("ArrowDown") || keys.has("s") || keys.has("S") || touch.down;
  if (up) player.y -= player.speed;
  if (down) player.y += player.speed;
  player.y = clamp(player.y, 12, CANVAS_H - player.h - 12);
}

function updateCpu() {
  const target = ball.y + ball.h / 2 - cpu.h / 2;
  const diff = target - cpu.y;
  const maxStep = cpu.speed + (state.level - 1) * 0.25;
  cpu.y += clamp(diff, -maxStep, maxStep);
  cpu.y = clamp(cpu.y, 12, CANVAS_H - cpu.h - 12);
}

function bounceFromPaddle(p) {
  const rel = (ball.y + ball.h / 2 - (p.y + p.h / 2)) / (p.h / 2);
  const sign = p === player ? 1 : -1;
  const speed = Math.min(12, Math.hypot(ball.vx, ball.vy) + 0.24);
  ball.vx = sign * Math.max(3.8, speed * (1 - Math.abs(rel) * 0.2));
  ball.vy = speed * rel;
  audio.sfxPaddle();
}

function updateBall() {
  ball.x += ball.vx;
  ball.y += ball.vy;

  if (ball.y <= 8) {
    ball.y = 8;
    ball.vy *= -1;
    audio.sfxWall();
  }
  if (ball.y + ball.h >= CANVAS_H - 8) {
    ball.y = CANVAS_H - 8 - ball.h;
    ball.vy *= -1;
    audio.sfxWall();
  }

  if (
    ball.x <= player.x + player.w &&
    ball.y + ball.h >= player.y &&
    ball.y <= player.y + player.h &&
    ball.vx < 0
  ) {
    ball.x = player.x + player.w;
    bounceFromPaddle(player);
  }

  if (
    ball.x + ball.w >= cpu.x &&
    ball.y + ball.h >= cpu.y &&
    ball.y <= cpu.y + cpu.h &&
    ball.vx > 0
  ) {
    ball.x = cpu.x - ball.w;
    bounceFromPaddle(cpu);
  }

  if (ball.x + ball.w < 0) {
    score.cpu += 1;
    resetBall(1);
    audio.sfxScore();
  }

  if (ball.x > CANVAS_W) {
    score.player += 1;
    syncBest();
    if (score.player % 3 === 0) {
      state.level = clamp(state.level + 1, 1, 9);
      cpu.speed = clamp(cpu.speed + 0.25, 4.6, 7.2);
    }
    resetBall(-1);
    audio.sfxScore();
  }

  if (score.player >= WIN_SCORE || score.cpu >= WIN_SCORE) {
    state.gameOver = true;
    audio.sfxWin();
  }
}

function bindHold(button, onDown, onUp) {
  if (!button) return;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    startIfNeeded();
    onDown();
  });
  const up = (event) => {
    event.preventDefault();
    onUp();
  };
  button.addEventListener("pointerup", up);
  button.addEventListener("pointerleave", up);
  button.addEventListener("pointercancel", up);
}

bindHold(btnUp, () => { touch.up = true; }, () => { touch.up = false; });
bindHold(btnDown, () => { touch.down = true; }, () => { touch.down = false; });
btnStart?.addEventListener("click", () => {
  startIfNeeded();
  if (state.gameOver) restartAll(true);
});

window.addEventListener("keydown", (event) => {
  keys.add(event.key);
  if (["ArrowUp", "ArrowDown", "w", "W", "s", "S"].includes(event.key)) startIfNeeded();
  if (event.key === "p" || event.key === "P") {
    if (state.started && !state.gameOver) state.paused = !state.paused;
  }
  if (event.key === "r" || event.key === "R") {
    startIfNeeded();
    restartAll(true);
  }
  if (["ArrowUp", "ArrowDown", " "].includes(event.key)) event.preventDefault();
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key);
});

function loop() {
  state.frame += 1;
  if (state.started && !state.paused && !state.gameOver) {
    updatePlayer();
    updateCpu();
    updateBall();
    updateHud();
  }

  drawScene(ctx, { frame: state.frame, state, player, cpu, ball });
  requestAnimationFrame(loop);
}

state.best = loadHighScore(HIGH_SCORE_KEY);
restartAll(false);
updateHud();
loop();
