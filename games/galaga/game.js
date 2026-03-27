import {
  HIGH_SCORE_KEY,
  CANVAS_W,
  CANVAS_H,
  PLAYER_W,
  PLAYER_H,
  ENEMY_W,
  ENEMY_H,
  PLAYER_SPEED,
  PLAYER_COOLDOWN,
  PLAYER_BULLET_SPEED,
  ENEMY_BULLET_SPEED,
  WAVE_COLS,
  WAVE_ROWS,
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
const waveEl = document.getElementById("wave");
const enemiesEl = document.getElementById("enemies");

const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const btnFire = document.getElementById("btn-fire");

const keys = new Set();
const touchState = { left: false, right: false, fire: false };
const audio = createAudioEngine();

const state = {
  score: 0,
  highScore: 0,
  lives: 3,
  wave: 1,
  started: false,
  paused: false,
  gameOver: false,
};

const player = {
  x: CANVAS_W / 2 - PLAYER_W / 2,
  y: CANVAS_H - 46,
  w: PLAYER_W,
  h: PLAYER_H,
  cooldown: 0,
};

let enemies = [];
let playerBullets = [];
let enemyBullets = [];
let formationDir = 1;
let formationSpeed = 0.8;
let enemyShootTimer = 0;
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
  waveEl.textContent = `Oleada: ${state.wave}`;
  enemiesEl.textContent = `Enemigos: ${enemies.length}`;
}

function buildWave() {
  enemies = [];
  const gapX = 14;
  const gapY = 16;
  const startX = (CANVAS_W - (WAVE_COLS * ENEMY_W + (WAVE_COLS - 1) * gapX)) / 2;
  const startY = 72;

  for (let row = 0; row < WAVE_ROWS; row += 1) {
    for (let col = 0; col < WAVE_COLS; col += 1) {
      enemies.push({
        x: startX + col * (ENEMY_W + gapX),
        y: startY + row * (ENEMY_H + gapY),
        w: ENEMY_W,
        h: ENEMY_H,
        type: row % 3,
        diving: false,
        diveAngle: 0,
        diveOriginX: 0,
      });
    }
  }

  formationDir = 1;
  formationSpeed = 0.75 + (state.wave - 1) * 0.08;
  enemyShootTimer = 0;
}

function resetRound(keepWave) {
  if (!keepWave) state.wave = 1;
  player.x = CANVAS_W / 2 - PLAYER_W / 2;
  player.cooldown = 0;
  playerBullets = [];
  enemyBullets = [];
  buildWave();
  updateHud();
}

function restartAll(startGame) {
  state.score = 0;
  state.lives = 3;
  state.wave = 1;
  state.started = Boolean(startGame);
  state.paused = false;
  state.gameOver = false;
  resetRound(true);
}

function startIfNeeded() {
  if (!state.started) state.started = true;
  audio.initAudio();
}

function shoot() {
  if (player.cooldown > 0) return;
  playerBullets.push({
    x: player.x + player.w / 2 - 1.5,
    y: player.y - 12,
    w: 3,
    h: 12,
    speed: PLAYER_BULLET_SPEED,
  });
  player.cooldown = PLAYER_COOLDOWN;
  audio.sfxShoot();
}

function updatePlayer() {
  if (!state.started || state.paused || state.gameOver) return;

  const left = keys.has("ArrowLeft") || keys.has("a") || keys.has("A") || touchState.left;
  const right = keys.has("ArrowRight") || keys.has("d") || keys.has("D") || touchState.right;
  const fire = keys.has(" ") || touchState.fire;

  if (left) player.x -= PLAYER_SPEED;
  if (right) player.x += PLAYER_SPEED;
  player.x = clamp(player.x, 8, CANVAS_W - player.w - 8);

  if (player.cooldown > 0) player.cooldown -= 1;
  if (fire) shoot();
}

function updateBullets() {
  for (let i = playerBullets.length - 1; i >= 0; i -= 1) {
    const b = playerBullets[i];
    b.y -= b.speed;
    if (b.y + b.h < 0) playerBullets.splice(i, 1);
  }

  for (let i = enemyBullets.length - 1; i >= 0; i -= 1) {
    const b = enemyBullets[i];
    b.y += b.speed;
    if (b.y > CANVAS_H) enemyBullets.splice(i, 1);
  }
}

function maybeStartDive(enemy) {
  if (enemy.diving) return;
  if (Math.random() < 0.0015 + state.wave * 0.00025) {
    enemy.diving = true;
    enemy.diveAngle = 0;
    enemy.diveOriginX = enemy.x;
  }
}

function updateEnemies() {
  if (!state.started || state.paused || state.gameOver) return;

  let hitWall = false;
  for (const enemy of enemies) {
    if (enemy.diving) continue;
    enemy.x += formationDir * formationSpeed;
    if (enemy.x <= 8 || enemy.x + enemy.w >= CANVAS_W - 8) hitWall = true;
    maybeStartDive(enemy);
  }

  if (hitWall) {
    formationDir *= -1;
    for (const enemy of enemies) {
      if (!enemy.diving) enemy.y += 10;
    }
  }

  for (const enemy of enemies) {
    if (!enemy.diving) continue;
    enemy.diveAngle += 0.06;
    enemy.y += 2.2 + state.wave * 0.08;
    enemy.x = enemy.diveOriginX + Math.sin(enemy.diveAngle * 2.2) * 52;
    if (enemy.y > CANVAS_H + 30) {
      enemy.diving = false;
      enemy.y = 68 + Math.random() * 80;
      enemy.x = 20 + Math.random() * (CANVAS_W - 40 - enemy.w);
    }
  }

  enemyShootTimer += 1;
  const shootEvery = Math.max(20, 58 - state.wave * 4);
  if (enemyShootTimer >= shootEvery && enemies.length > 0) {
    enemyShootTimer = 0;
    const shooter = enemies[(Math.random() * enemies.length) | 0];
    enemyBullets.push({
      x: shooter.x + shooter.w / 2 - 2,
      y: shooter.y + shooter.h,
      w: 4,
      h: 12,
      speed: ENEMY_BULLET_SPEED + state.wave * 0.08,
    });
  }
}

function handleCollisions() {
  if (!state.started || state.paused || state.gameOver) return;

  for (let i = playerBullets.length - 1; i >= 0; i -= 1) {
    const bullet = playerBullets[i];
    for (let j = enemies.length - 1; j >= 0; j -= 1) {
      const enemy = enemies[j];
      if (!intersects(bullet, enemy)) continue;
      playerBullets.splice(i, 1);
      enemies.splice(j, 1);
      addScore(enemy.diving ? 150 : 100 + enemy.type * 20);
      audio.sfxHit();
      break;
    }
  }

  for (let i = enemyBullets.length - 1; i >= 0; i -= 1) {
    if (!intersects(enemyBullets[i], player)) continue;
    enemyBullets.splice(i, 1);
    state.lives -= 1;
    audio.sfxPlayerHit();
    if (state.lives <= 0) {
      state.gameOver = true;
      audio.sfxGameOver();
    } else {
      player.x = CANVAS_W / 2 - PLAYER_W / 2;
    }
    updateHud();
    break;
  }

  for (const enemy of enemies) {
    if (enemy.y + enemy.h >= player.y && Math.abs(enemy.x - player.x) < player.w) {
      state.lives = 0;
      state.gameOver = true;
      audio.sfxGameOver();
      updateHud();
      return;
    }
  }

  if (enemies.length === 0) {
    state.wave += 1;
    audio.sfxWave();
    resetRound(true);
  }
}

function bindHoldButton(button, onDown, onUp) {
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

bindHoldButton(btnLeft, () => { touchState.left = true; }, () => { touchState.left = false; });
bindHoldButton(btnRight, () => { touchState.right = true; }, () => { touchState.right = false; });
bindHoldButton(btnFire, () => { touchState.fire = true; shoot(); }, () => { touchState.fire = false; });

window.addEventListener("keydown", (event) => {
  keys.add(event.key);
  if (["ArrowLeft", "ArrowRight", " ", "a", "A", "d", "D"].includes(event.key)) startIfNeeded();
  if (event.key === "p" || event.key === "P") {
    if (state.started && !state.gameOver) state.paused = !state.paused;
  }
  if (event.key === "r" || event.key === "R") {
    startIfNeeded();
    restartAll(true);
  }
  if (["ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key);
});

function loop() {
  frame += 1;
  updatePlayer();
  updateBullets();
  updateEnemies();
  handleCollisions();
  updateHud();
  drawScene(ctx, { frame, state, player, enemies, playerBullets, enemyBullets });
  requestAnimationFrame(loop);
}

state.highScore = loadHighScore(HIGH_SCORE_KEY);
restartAll(false);
updateHud();
loop();

