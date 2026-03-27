import {
  HIGH_SCORE_KEY,
  CANVAS_W,
  CANVAS_H,
  PLAYER_W,
  PLAYER_H,
  GRAVITY,
  MOVE_SPEED,
  JUMP_SPEED,
} from "./js/constants.js";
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
const enemiesEl = document.getElementById("enemies");

const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const btnJump = document.getElementById("btn-jump");
const btnFire = document.getElementById("btn-fire");

const keys = new Set();
const touch = { left: false, right: false, jump: false, fire: false };
const audio = createAudioEngine();

const platforms = [
  { x: 20, y: 520, w: 520, h: 10 },
  { x: 40, y: 440, w: 180, h: 10 },
  { x: 340, y: 440, w: 180, h: 10 },
  { x: 100, y: 360, w: 360, h: 10 },
  { x: 60, y: 280, w: 160, h: 10 },
  { x: 340, y: 280, w: 160, h: 10 },
  { x: 160, y: 200, w: 240, h: 10 },
];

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
  x: 70,
  y: 490,
  w: PLAYER_W,
  h: PLAYER_H,
  vx: 0,
  vy: 0,
  facing: 1,
  onGround: false,
  shootCooldown: 0,
};

let enemies = [];
let bubbles = [];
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

function spawnEnemies() {
  enemies = [];
  const count = 4 + Math.min(4, state.level);
  for (let i = 0; i < count; i += 1) {
    enemies.push({
      x: 180 + (i % 4) * 55,
      y: 160 + Math.floor(i / 4) * 55,
      w: 24,
      h: 24,
      vx: Math.random() < 0.5 ? -1.2 : 1.2,
      vy: 0,
      trapped: false,
      trapTimer: 0,
    });
  }
}

function resetPlayer() {
  player.x = 70;
  player.y = 490;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.shootCooldown = 0;
}

function resetRound(keepLevel) {
  if (!keepLevel) state.level = 1;
  resetPlayer();
  bubbles = [];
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

function floorAt(entity) {
  for (const p of platforms) {
    if (entity.x + entity.w <= p.x || entity.x >= p.x + p.w) continue;
    if (entity.y + entity.h <= p.y + 8 && entity.y + entity.h >= p.y - 8) return p;
  }
  return null;
}

function updatePlayer() {
  if (!state.started || state.paused || state.gameOver) return;
  const left = keys.has("ArrowLeft") || keys.has("a") || keys.has("A") || touch.left;
  const right = keys.has("ArrowRight") || keys.has("d") || keys.has("D") || touch.right;
  const jump = keys.has("ArrowUp") || keys.has("w") || keys.has("W") || touch.jump;
  const fire = keys.has(" ") || touch.fire;

  player.vx = 0;
  if (left) { player.vx = -MOVE_SPEED; player.facing = -1; }
  if (right) { player.vx = MOVE_SPEED; player.facing = 1; }
  player.x += player.vx;
  player.x = clamp(player.x, 0, CANVAS_W - player.w);

  player.vy += GRAVITY;
  if (jump && player.onGround) {
    player.vy = JUMP_SPEED;
    player.onGround = false;
    audio.sfxJump();
  }
  player.y += player.vy;

  const floor = floorAt(player);
  if (floor && player.vy >= 0) {
    player.y = floor.y - player.h;
    player.vy = 0;
    player.onGround = true;
  } else {
    player.onGround = false;
  }

  if (player.y > CANVAS_H + 30) {
    state.lives -= 1;
    audio.sfxHit();
    if (state.lives <= 0) state.gameOver = true;
    else resetPlayer();
  }

  if (player.shootCooldown > 0) player.shootCooldown -= 1;
  if (fire && player.shootCooldown <= 0) {
    bubbles.push({
      x: player.x + player.w / 2 + player.facing * 10,
      y: player.y + 8,
      r: 12,
      vx: player.facing * 2.8,
      vy: -0.8,
      life: 180,
    });
    player.shootCooldown = 18;
    audio.sfxBubble();
  }
}

function updateEnemies() {
  if (!state.started || state.paused || state.gameOver) return;
  for (let i = enemies.length - 1; i >= 0; i -= 1) {
    const e = enemies[i];
    if (e.trapped) {
      e.trapTimer -= 1;
      e.vy = -0.5;
      e.y += e.vy;
      if (e.trapTimer <= 0) {
        e.trapped = false;
      }
      if (intersects(player, e)) {
        enemies.splice(i, 1);
        addScore(400);
        audio.sfxPop();
      }
      continue;
    }

    e.x += e.vx;
    const floor = floorAt(e);
    if (floor) {
      e.y = floor.y - e.h;
      e.vy = 0;
    } else {
      e.vy += GRAVITY * 0.8;
      e.y += e.vy;
    }

    if (e.x < 0 || e.x + e.w > CANVAS_W) e.vx *= -1;
    if (Math.random() < 0.01) e.vx *= -1;

    if (intersects(player, e)) {
      state.lives -= 1;
      audio.sfxHit();
      if (state.lives <= 0) state.gameOver = true;
      else resetPlayer();
      break;
    }
  }
}

function updateBubbles() {
  if (!state.started || state.paused || state.gameOver) return;
  for (let i = bubbles.length - 1; i >= 0; i -= 1) {
    const b = bubbles[i];
    b.x += b.vx;
    b.y += b.vy;
    b.vy -= 0.01;
    b.life -= 1;

    for (const e of enemies) {
      if (e.trapped) continue;
      const hitBox = { x: b.x - b.r, y: b.y - b.r, w: b.r * 2, h: b.r * 2 };
      if (intersects(hitBox, e)) {
        e.trapped = true;
        e.trapTimer = 180;
        b.life = 0;
        addScore(100);
        audio.sfxTrap();
        break;
      }
    }

    if (b.life <= 0 || b.x < -30 || b.x > CANVAS_W + 30 || b.y < -30) {
      bubbles.splice(i, 1);
    }
  }
}

function checkWave() {
  if (enemies.length === 0 && !state.gameOver) {
    state.level += 1;
    addScore(1000);
    audio.sfxLevel();
    resetRound(true);
  }
}

function bindHold(btn, onDown, onUp) {
  if (!btn) return;
  const down = (event) => { event.preventDefault(); startIfNeeded(); onDown(); };
  const up = (event) => { event.preventDefault(); onUp(); };
  btn.addEventListener("pointerdown", down);
  btn.addEventListener("pointerup", up);
  btn.addEventListener("pointerleave", up);
  btn.addEventListener("pointercancel", up);
}

bindHold(btnLeft, () => { touch.left = true; }, () => { touch.left = false; });
bindHold(btnRight, () => { touch.right = true; }, () => { touch.right = false; });
bindHold(btnJump, () => { touch.jump = true; }, () => { touch.jump = false; });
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
  updatePlayer();
  updateEnemies();
  updateBubbles();
  checkWave();
  updateHud();
  drawScene(ctx, { state, player, enemies, bubbles, platforms });
  requestAnimationFrame(loop);
}

state.highScore = loadHighScore(HIGH_SCORE_KEY);
restartAll(false);
updateHud();
loop();

