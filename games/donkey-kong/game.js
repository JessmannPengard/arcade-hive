import {
  HIGH_SCORE_KEY,
  CANVAS_W,
  CANVAS_H,
  PLAYER_W,
  PLAYER_H,
  BARREL_SIZE,
  GRAVITY,
  MOVE_SPEED,
  JUMP_VEL,
} from "./js/constants.js";
import { clamp, intersects, lineYAt } from "./js/utils.js";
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
const stateEl = document.getElementById("state");

const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const btnJump = document.getElementById("btn-jump");

const keys = new Set();
const touch = { left: false, right: false, jump: false };
const audio = createAudioEngine();

const platforms = [
  // Alternate girder lengths so the low side is the short side (classic zigzag flow).
  // p1 low side = left, p2 low side = right, and so on.
  { x1: 40, y1: 520, x2: 620, y2: 500 },
  { x1: 20, y1: 440, x2: 600, y2: 460 },
  { x1: 40, y1: 380, x2: 620, y2: 360 },
  { x1: 20, y1: 300, x2: 600, y2: 320 },
  { x1: 40, y1: 240, x2: 620, y2: 220 },
  { x1: 20, y1: 160, x2: 600, y2: 180 },
];

const ladders = [
  // y1/y2 are tuned to match the actual sloped girder heights at each ladder x.
  { x: 130, y1: 519, y2: 442 },
  { x: 510, y1: 459, y2: 362 },
  { x: 170, y1: 378, y2: 303 },
  { x: 470, y1: 318, y2: 223 },
  { x: 240, y1: 236, y2: 166 },
  { x: 540, y1: 181, y2: 120 },
];

const kong = { x: 70, y: 98, w: 56, h: 42 };
const princess = { x: 545, y: 98, w: 24, h: 32 };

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
  y: 485,
  w: PLAYER_W,
  h: PLAYER_H,
  vx: 0,
  vy: 0,
  onGround: false,
  onLadder: false,
  facing: 1,
  jumpLocked: false,
  jumpStartFloorY: null,
  jumpStartPlatform: null,
};

let barrels = [];
let barrelSpawnTimer = 0;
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
  if (state.gameOver) stateEl.textContent = "Estado: GAME OVER";
  else if (state.paused) stateEl.textContent = "Estado: PAUSA";
  else if (!state.started) stateEl.textContent = "Estado: READY";
  else stateEl.textContent = "Estado: PLAY";
}

function resetPlayer() {
  player.x = 70;
  player.y = 485;
  player.vx = 0;
  player.vy = 0;
  player.onGround = false;
  player.onLadder = false;
  player.jumpLocked = false;
  player.jumpStartFloorY = null;
  player.jumpStartPlatform = null;
}

function resetRound(keepLevel) {
  if (!keepLevel) state.level = 1;
  resetPlayer();
  barrels = [];
  barrelSpawnTimer = 80;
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
    resetPlayer();
  }
  updateHud();
}

function playerNearLadder() {
  const cx = player.x + player.w / 2;
  for (const ladder of ladders) {
    const top = Math.min(ladder.y1, ladder.y2);
    const bottom = Math.max(ladder.y1, ladder.y2);
    if (Math.abs(cx - ladder.x) <= 12 && player.y + player.h >= top - 4 && player.y <= bottom + 4) {
      return ladder;
    }
  }
  return null;
}

function platformUnderPlayer() {
  const cx = player.x + player.w / 2;
  let closest = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const p of platforms) {
    if (cx < p.x1 - 10 || cx > p.x2 + 10) continue;
    const py = lineYAt(p, cx);
    const dist = Math.abs((player.y + player.h) - py);
    if (dist < bestDist && dist < 10) {
      bestDist = dist;
      closest = { p, y: py };
    }
  }
  return closest;
}

function platformBelowPlayer(maxDist = 10) {
  const cx = player.x + player.w / 2;
  let closest = null;
  let best = Number.POSITIVE_INFINITY;

  for (const p of platforms) {
    if (cx < p.x1 - 10 || cx > p.x2 + 10) continue;
    const py = lineYAt(p, cx);
    const d = py - (player.y + player.h);
    if (d >= 0 && d <= maxDist && d < best) {
      best = d;
      closest = { p, y: py };
    }
  }
  return closest;
}

function updatePlayer() {
  if (!state.started || state.paused || state.gameOver) return;

  const left = keys.has("ArrowLeft") || keys.has("a") || keys.has("A") || touch.left;
  const right = keys.has("ArrowRight") || keys.has("d") || keys.has("D") || touch.right;
  const up = keys.has("ArrowUp") || keys.has("w") || keys.has("W");
  const down = keys.has("ArrowDown") || keys.has("s") || keys.has("S");
  const jump = keys.has(" ") || touch.jump;

  player.vx = 0;
  if (left) {
    player.vx = -MOVE_SPEED;
    player.facing = -1;
  }
  if (right) {
    player.vx = MOVE_SPEED;
    player.facing = 1;
  }

  const ladder = playerNearLadder();
  player.onLadder = Boolean(ladder && (up || down || player.onLadder));
  const jumpStarted = jump && player.onGround && !player.onLadder;

  if (player.onLadder) {
    if (ladder) player.x = ladder.x - player.w / 2;
    player.vy = up ? -2.2 : down ? 2.2 : 0;
    player.vx = 0;
  } else {
    player.vy += GRAVITY;
    if (jumpStarted) {
      const currentFloor = platformUnderPlayer();
      player.vy = JUMP_VEL;
      player.onGround = false;
      player.jumpLocked = true;
      player.jumpStartFloorY = currentFloor ? currentFloor.y : player.y + player.h;
      player.jumpStartPlatform = currentFloor ? currentFloor.p : null;
      audio.sfxJump();
    }
  }

  player.x += player.vx;
  player.y += player.vy;
  player.x = clamp(player.x, 24, CANVAS_W - player.w - 24);

  const floor = platformUnderPlayer();
  if (!player.onLadder && floor && player.vy >= 0 && player.y + player.h >= floor.y) {
    // While jumpLocked, only allow landing on same/lower girder, never on a higher one.
    if (player.jumpLocked) {
      const samePlatform = player.jumpStartPlatform && floor.p === player.jumpStartPlatform;
      const lowerOrEqualFloor = player.jumpStartFloorY === null || floor.y >= player.jumpStartFloorY - 1;
      const canLandHere = samePlatform || lowerOrEqualFloor;
      if (canLandHere) {
        player.y = floor.y - player.h;
        player.vy = 0;
        player.onGround = true;
        player.jumpLocked = false;
        player.jumpStartFloorY = null;
        player.jumpStartPlatform = null;
      } else {
        player.onGround = false;
      }
    } else {
      player.y = floor.y - player.h;
      player.vy = 0;
      player.onGround = true;
      player.jumpLocked = false;
      player.jumpStartFloorY = null;
      player.jumpStartPlatform = null;
    }
  } else {
    if (!player.onLadder) player.onGround = false;
  }

  if (player.y > CANVAS_H + 20) loseLife();
}

function spawnBarrel() {
  barrels.push({
    x: kong.x + kong.w - 8,
    y: kong.y + kong.h - 6,
    w: BARREL_SIZE,
    h: BARREL_SIZE,
    vx: 1.7 + state.level * 0.2,
    vy: 0,
    dropIgnore: 0,
    ignorePlatform: null,
  });
  audio.sfxBarrel();
}

function updateBarrels() {
  if (!state.started || state.paused || state.gameOver) return;

  barrelSpawnTimer -= 1;
  if (barrelSpawnTimer <= 0) {
    spawnBarrel();
    barrelSpawnTimer = Math.max(48, 130 - state.level * 8);
  }

  for (let i = barrels.length - 1; i >= 0; i -= 1) {
    const b = barrels[i];
    if (b.dropIgnore > 0) b.dropIgnore -= 1;
    const prevBottom = b.y + b.h;
    b.vy += GRAVITY * 0.6;
    b.x += b.vx;
    b.y += b.vy;
    const newBottom = b.y + b.h;

    const cx = b.x + b.w / 2;
    let landedOn = null;
    let landedY = Number.POSITIVE_INFINITY;
    for (const p of platforms) {
      if (b.dropIgnore > 0 && b.ignorePlatform === p) continue;
      if (cx < p.x1 - 8 || cx > p.x2 + 8) continue;
      const py = lineYAt(p, cx);
      // Land only when crossing a platform from above in this frame.
      if (b.vy >= 0 && prevBottom <= py + 1 && newBottom >= py - 1) {
        if (py < landedY) {
          landedY = py;
          landedOn = p;
        }
      }
    }

    if (landedOn) {
      b.y = landedY - b.h;
      b.vy = 0;
      // Roll downhill based on platform slope in screen coordinates (y grows downward).
      b.vx = landedOn.y2 > landedOn.y1 ? Math.abs(b.vx) : -Math.abs(b.vx);
      b.ignorePlatform = null;
      const lowSideX = landedOn.y2 > landedOn.y1 ? landedOn.x2 : landedOn.x1;
      const nearLowEdge = Math.abs(cx - lowSideX) < 10;
      if (nearLowEdge) {
        b.dropIgnore = 16;
        b.ignorePlatform = landedOn;
        b.vy = 3.2;
        b.y += 3;
        b.x += landedOn.y2 > landedOn.y1 ? 1.5 : -1.5;
      }
    }

    // Keep barrels inside the stage rails so they always reconnect to lower girders.
    b.x = clamp(b.x, 16, 624 - b.w);

    for (const ladder of ladders) {
      if (Math.abs(cx - ladder.x) < 8 && b.y + b.h >= ladder.y1 - 2 && b.y + b.h <= ladder.y2 + 2) {
        if (Math.random() < 0.04) {
          b.vy = 2.6;
          b.vx *= 0.75;
        }
      }
    }

    if (b.y > CANVAS_H + 40) {
      barrels.splice(i, 1);
      continue;
    }

    if (intersects(player, b)) {
      loseLife();
      barrels.splice(i, 1);
      continue;
    }

    if (player.vy < -1 && player.y + player.h < b.y && Math.abs((player.x + player.w / 2) - (b.x + b.w / 2)) < 24) {
      addScore(100);
    }
  }
}

function checkGoal() {
  if (!state.started || state.paused || state.gameOver) return;
  if (intersects(player, princess)) {
    addScore(1500);
    state.level += 1;
    audio.sfxGoal();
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
bindHold(btnJump, () => { touch.jump = true; }, () => { touch.jump = false; });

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
  updatePlayer();
  updateBarrels();
  checkGoal();
  if ((touch.left || touch.right) && frame % 7 === 0) audio.sfxStep();
  updateHud();
  drawScene(ctx, { state, player, barrels, platforms, ladders, kong, princess });
  requestAnimationFrame(loop);
}

state.highScore = loadHighScore(HIGH_SCORE_KEY);
restartAll(false);
updateHud();
loop();
