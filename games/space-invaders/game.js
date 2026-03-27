import {
  HIGH_SCORE_KEY,
  PLAYER_W,
  PLAYER_H,
  ENEMY_W,
  ENEMY_H,
  UFO_W,
  UFO_H,
  BUNKER_MASK,
  BUNKER_SCALE,
  BUNKER_W,
} from "./js/constants.js";
import { clamp, randomInt, intersects, bunkerKey } from "./js/utils.js";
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

const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const btnFire = document.getElementById("btn-fire");

const keys = new Set();
const touchState = {
  left: false,
  right: false,
  fire: false,
};

const audio = createAudioEngine();

const state = {
  score: 0,
  highScore: 0,
  lives: 3,
  level: 1,
  started: false,
  paused: false,
  gameOver: false,
  won: false,
};

const player = {
  w: PLAYER_W,
  h: PLAYER_H,
  x: canvas.width / 2 - PLAYER_W / 2,
  y: canvas.height - 45,
  speed: 6,
  cooldown: 0,
  fireCooldown: 16,
};

const playerBullets = [];
const enemyBullets = [];
const bunkers = [];
const popups = [];

const ufo = {
  active: false,
  x: 0,
  y: 34,
  w: UFO_W,
  h: UFO_H,
  speed: 1.8,
  dir: 1,
  spawnTimer: 0,
  value: 100,
};

let enemies = [];
let enemyDirection = 1;
let enemyShootTimer = 0;
let enemySpeed = 0.8;
let enemyShootInterval = 85;
let enemyBulletSpeed = 3.2;
let enemyDropStep = 18;
let initialEnemyCount = 0;
let frame = 0;

function getLevelConfig(level) {
  return {
    rows: clamp(3 + Math.floor((level + 1) / 1.5), 3, 7),
    cols: 11,
    enemyBaseSpeed: 0.68 + level * 0.13,
    enemyShootInterval: clamp(98 - level * 8, 34, 98),
    enemyBulletSpeed: 2.8 + level * 0.2,
    enemyDropStep: clamp(14 + level * 1.5, 14, 24),
    playerFireCooldown: clamp(17 - Math.floor((level - 1) / 2), 10, 17),
  };
}

function makeEnemies() {
  enemies = [];

  const cfg = getLevelConfig(state.level);
  const pad = 12;
  const startX = (canvas.width - (cfg.cols * (ENEMY_W + pad) - pad)) / 2;
  const startY = 60;

  for (let row = 0; row < cfg.rows; row += 1) {
    for (let col = 0; col < cfg.cols; col += 1) {
      const rowRatio = cfg.rows <= 1 ? 0 : row / (cfg.rows - 1);
      let type = 2;
      if (rowRatio < 0.25) type = 0;
      else if (rowRatio < 0.6) type = 1;

      enemies.push({
        x: startX + col * (ENEMY_W + pad),
        y: startY + row * (ENEMY_H + pad),
        w: ENEMY_W,
        h: ENEMY_H,
        type,
      });
    }
  }

  initialEnemyCount = enemies.length;
  enemyDirection = 1;
  enemyShootInterval = cfg.enemyShootInterval;
  enemyBulletSpeed = cfg.enemyBulletSpeed;
  enemyDropStep = cfg.enemyDropStep;
  player.fireCooldown = cfg.playerFireCooldown;
  enemySpeed = cfg.enemyBaseSpeed;
}

function makeBunkers() {
  bunkers.length = 0;

  const count = 4;
  const gap = (canvas.width - count * BUNKER_W) / (count + 1);
  const y = canvas.height - 170;

  for (let i = 0; i < count; i += 1) {
    const x = gap + i * (BUNKER_W + gap);
    const cells = new Set();

    for (let row = 0; row < BUNKER_MASK.length; row += 1) {
      const line = BUNKER_MASK[row];
      for (let col = 0; col < line.length; col += 1) {
        if (line[col] === "1") cells.add(bunkerKey(row, col));
      }
    }

    bunkers.push({ x, y, cells });
  }
}

function resetUfo() {
  ufo.active = false;
  ufo.spawnTimer = randomInt(700, 1300);
}

function spawnUfo() {
  ufo.active = true;
  ufo.dir = Math.random() < 0.5 ? 1 : -1;
  ufo.x = ufo.dir === 1 ? -ufo.w - 10 : canvas.width + 10;
  ufo.y = 28;
  ufo.value = [50, 100, 150, 300][randomInt(0, 3)];
  audio.sfxUfo();
}

function resetRun() {
  player.x = canvas.width / 2 - player.w / 2;
  player.cooldown = 0;
  playerBullets.length = 0;
  enemyBullets.length = 0;
  popups.length = 0;
  enemyShootTimer = 0;
  makeEnemies();
  makeBunkers();
  resetUfo();
}

function restartAll(startGame) {
  state.score = 0;
  state.level = 1;
  state.lives = 3;
  state.gameOver = false;
  state.won = false;
  state.paused = false;
  state.started = Boolean(startGame);
  resetRun();
  updateHud();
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
  updateHud();
}

function addPopup(text, x, y, color) {
  popups.push({ text, x, y, life: 52, color });
}

function updateHud() {
  scoreEl.textContent = `Puntos: ${state.score}`;
  livesEl.textContent = `Vidas: ${state.lives}`;
  levelEl.textContent = `Nivel: ${state.level}`;
  bestEl.textContent = `Record: ${state.highScore}`;
}

function shootPlayerBullet() {
  playerBullets.push({
    x: player.x + player.w / 2 - 1,
    y: player.y - 14,
    w: 2,
    h: 14,
    speed: 8.1,
  });
  player.cooldown = player.fireCooldown;
  audio.sfxShoot();
}

function updatePlayer() {
  if (!state.started || state.paused || state.gameOver || state.won) return;

  const movingLeft = keys.has("ArrowLeft") || keys.has("a") || keys.has("A") || touchState.left;
  const movingRight = keys.has("ArrowRight") || keys.has("d") || keys.has("D") || touchState.right;
  const firing = keys.has(" ") || touchState.fire;

  if (movingLeft) player.x -= player.speed;
  if (movingRight) player.x += player.speed;

  player.x = Math.max(0, Math.min(canvas.width - player.w, player.x));

  if (player.cooldown > 0) player.cooldown -= 1;
  if (firing && player.cooldown <= 0) shootPlayerBullet();
}

function updateBullets() {
  for (let i = playerBullets.length - 1; i >= 0; i -= 1) {
    const bullet = playerBullets[i];
    bullet.y -= bullet.speed;
    if (bullet.y + bullet.h < 0) playerBullets.splice(i, 1);
  }

  for (let i = enemyBullets.length - 1; i >= 0; i -= 1) {
    const bullet = enemyBullets[i];
    bullet.y += bullet.speed;
    if (bullet.y > canvas.height) enemyBullets.splice(i, 1);
  }
}

function updateEnemies() {
  if (!state.started || state.paused || state.gameOver || state.won) return;

  const aliveRatio = initialEnemyCount > 0 ? enemies.length / initialEnemyCount : 1;
  const cleanupBoost = clamp((1 - aliveRatio) * 1.7, 0, 1.7);
  const currentSpeed = enemySpeed * (1 + cleanupBoost);

  let hitWall = false;
  for (const enemy of enemies) {
    enemy.x += enemyDirection * currentSpeed;
    if (enemy.x <= 0 || enemy.x + enemy.w >= canvas.width) hitWall = true;
  }

  if (hitWall) {
    enemyDirection *= -1;
    for (const enemy of enemies) enemy.y += enemyDropStep;
  }

  enemyShootTimer += 1;
  const adaptiveShootInterval = Math.max(22, Math.floor(enemyShootInterval * (0.92 + aliveRatio * 0.3)));
  if (enemyShootTimer >= adaptiveShootInterval && enemies.length > 0) {
    enemyShootTimer = 0;
    const shooter = enemies[Math.floor(Math.random() * enemies.length)];
    enemyBullets.push({
      x: shooter.x + shooter.w / 2 - 3,
      y: shooter.y + shooter.h,
      w: 6,
      h: 14,
      speed: enemyBulletSpeed,
    });
  }

  for (const enemy of enemies) {
    if (enemy.y + enemy.h >= player.y) {
      state.lives = 0;
      state.gameOver = true;
      updateHud();
      audio.sfxEnd(false);
      return;
    }
  }
}

function updateUfo() {
  if (!state.started || state.paused || state.gameOver || state.won) return;

  if (!ufo.active) {
    ufo.spawnTimer -= 1;
    if (ufo.spawnTimer <= 0) spawnUfo();
    return;
  }

  ufo.x += ufo.speed * ufo.dir;
  if (frame % 22 === 0) audio.sfxUfoHum();

  if ((ufo.dir === 1 && ufo.x > canvas.width + ufo.w + 15) || (ufo.dir === -1 && ufo.x + ufo.w < -15)) {
    resetUfo();
  }
}

function updatePopups() {
  if (state.paused) return;

  for (let i = popups.length - 1; i >= 0; i -= 1) {
    const popup = popups[i];
    popup.life -= 1;
    popup.y -= 0.32;
    if (popup.life <= 0) popups.splice(i, 1);
  }
}

function damageBunkerAt(bunker, hitRow, hitCol, radius) {
  for (let row = hitRow - radius; row <= hitRow + radius; row += 1) {
    for (let col = hitCol - radius; col <= hitCol + radius; col += 1) {
      const dist = Math.abs(row - hitRow) + Math.abs(col - hitCol);
      if (dist <= radius + (Math.random() < 0.3 ? 1 : 0)) {
        bunker.cells.delete(bunkerKey(row, col));
      }
    }
  }
}

function collideBulletWithBunkers(bullet, radius) {
  for (const bunker of bunkers) {
    for (const key of bunker.cells) {
      const [rowStr, colStr] = key.split(",");
      const row = Number.parseInt(rowStr, 10);
      const col = Number.parseInt(colStr, 10);
      const block = {
        x: bunker.x + col * BUNKER_SCALE,
        y: bunker.y + row * BUNKER_SCALE,
        w: BUNKER_SCALE,
        h: BUNKER_SCALE,
      };

      if (intersects(bullet, block)) {
        damageBunkerAt(bunker, row, col, radius);
        return true;
      }
    }
  }

  return false;
}

function handleCollisions() {
  if (!state.started || state.paused || state.gameOver || state.won) return;

  for (let bi = playerBullets.length - 1; bi >= 0; bi -= 1) {
    const bullet = playerBullets[bi];

    if (collideBulletWithBunkers(bullet, 1)) {
      playerBullets.splice(bi, 1);
      continue;
    }

    if (ufo.active && intersects(bullet, ufo)) {
      playerBullets.splice(bi, 1);
      ufo.active = false;
      addScore(ufo.value);
      addPopup(`+${ufo.value}`, ufo.x + ufo.w / 2, ufo.y + 4, "#fffd90");
      audio.sfxUfo();
      resetUfo();
      continue;
    }

    let removed = false;
    for (let ei = enemies.length - 1; ei >= 0; ei -= 1) {
      const enemy = enemies[ei];
      if (intersects(bullet, enemy)) {
        enemies.splice(ei, 1);
        playerBullets.splice(bi, 1);
        addScore(10);
        removed = true;
        audio.sfxHitEnemy();
        break;
      }
    }

    if (removed) continue;
  }

  for (let i = enemyBullets.length - 1; i >= 0; i -= 1) {
    const bullet = enemyBullets[i];

    if (collideBulletWithBunkers(bullet, 2)) {
      enemyBullets.splice(i, 1);
      continue;
    }

    if (intersects(bullet, player)) {
      enemyBullets.splice(i, 1);
      state.lives -= 1;
      updateHud();
      audio.sfxHitPlayer();

      if (state.lives <= 0) {
        state.gameOver = true;
        audio.sfxEnd(false);
      } else {
        player.x = canvas.width / 2 - player.w / 2;
      }
    }
  }

  if (enemies.length === 0) {
    state.level += 1;
    if (state.level > 7) {
      state.won = true;
      syncHighScore();
      updateHud();
      audio.sfxEnd(true);
      return;
    }

    updateHud();
    resetRun();
    audio.sfxLevelUp();
  }
}

function startGameIfNeeded() {
  if (!state.started) state.started = true;
  audio.initAudio();
}

function loop() {
  frame += 1;
  updatePlayer();
  updateBullets();
  updateEnemies();
  updateUfo();
  updatePopups();
  handleCollisions();

  drawScene(ctx, canvas, {
    frame,
    state,
    player,
    enemies,
    ufo,
    bunkers,
    playerBullets,
    enemyBullets,
    popups,
  });

  requestAnimationFrame(loop);
}

function bindHoldButton(button, onDown, onUp) {
  if (!button) return;

  const start = (event) => {
    event.preventDefault();
    onDown();
    startGameIfNeeded();
  };

  const end = (event) => {
    event.preventDefault();
    onUp();
  };

  button.addEventListener("pointerdown", start);
  button.addEventListener("pointerup", end);
  button.addEventListener("pointerleave", end);
  button.addEventListener("pointercancel", end);
}

bindHoldButton(btnLeft, () => {
  touchState.left = true;
}, () => {
  touchState.left = false;
});

bindHoldButton(btnRight, () => {
  touchState.right = true;
}, () => {
  touchState.right = false;
});

bindHoldButton(btnFire, () => {
  touchState.fire = true;
}, () => {
  touchState.fire = false;
});

canvas.addEventListener("pointerdown", () => {
  startGameIfNeeded();
});

window.addEventListener("keydown", (event) => {
  keys.add(event.key);

  if (event.key === "Enter") {
    startGameIfNeeded();
  }

  if (event.key === "p" || event.key === "P") {
    if (state.started && !state.gameOver && !state.won) {
      state.paused = !state.paused;
    }
  }

  if (event.key === "r" || event.key === "R") {
    startGameIfNeeded();
    restartAll(true);
  }

  if (["ArrowLeft", "ArrowRight", " "].includes(event.key)) {
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key);
});

state.highScore = loadHighScore(HIGH_SCORE_KEY);
restartAll(false);
updateHud();
loop();
