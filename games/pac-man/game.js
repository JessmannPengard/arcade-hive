import {
  HIGH_SCORE_KEY,
  TILE_SIZE,
  CANVAS_W,
  CANVAS_H,
  PACMAN_SPEED,
  GHOST_SPEED,
  GHOST_FRIGHT_SPEED,
  GHOST_EYES_SPEED,
  MODE_PHASES_SEC,
  frightenedFramesForLevel,
  DIRS,
  DIR_LIST,
} from "./js/constants.js";
import { MAZE_TEMPLATE, SCATTER_TARGETS } from "./js/levels.js";
import { clamp, keyOf, toTile, centerOfTile, distance, chooseBestDirection } from "./js/utils.js";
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
const modeEl = document.getElementById("mode");

const btnLeft = document.getElementById("btn-left");
const btnRight = document.getElementById("btn-right");
const btnUp = document.getElementById("btn-up");
const btnDown = document.getElementById("btn-down");

const audio = createAudioEngine();
const keys = new Set();
const touchState = { left: false, right: false, up: false, down: false };

const state = {
  score: 0,
  highScore: 0,
  lives: 3,
  level: 1,
  started: false,
  paused: false,
  gameOver: false,
  mode: "chase",
};

let frame = 0;
let maze = [];
let pellets = new Set();
let powerPellets = new Set();
let powerTimer = 0;
let modePhaseIndex = 0;
let modeTimer = 0;
let ghostChain = 0;
let pelletsEatenInRound = 0;
let spawnPoints = {};

const pacman = {
  x: 0,
  y: 0,
  r: 8,
  dir: { ...DIRS.LEFT },
  desired: { ...DIRS.LEFT },
  speed: PACMAN_SPEED,
};

const ghosts = [];

function cloneDir(dir) {
  return { x: dir.x, y: dir.y, key: dir.key };
}

function setupMaze() {
  maze = [];
  pellets = new Set();
  powerPellets = new Set();
  spawnPoints = {};

  for (let y = 0; y < MAZE_TEMPLATE.length; y += 1) {
    const source = MAZE_TEMPLATE[y];
    const row = [];

    for (let x = 0; x < source.length; x += 1) {
      const char = source[x];
      if (char === "." || char === "o") {
        if (char === ".") pellets.add(keyOf(x, y));
        else powerPellets.add(keyOf(x, y));
        row.push(" ");
      } else if (["P", "B", "I", "K", "C"].includes(char)) {
        spawnPoints[char] = { x, y };
        row.push(" ");
      } else {
        row.push(char);
      }
    }

    maze.push(row);
  }
}

function tileAt(tx, ty) {
  if (ty < 0 || ty >= maze.length) return "#";
  if (tx < 0 || tx >= maze[0].length) return " ";
  return maze[ty][tx];
}

function isWall(tx, ty, isGhost = false, isEyes = false) {
  const tile = tileAt(tx, ty);
  if (tile === "#") return true;
  if (tile === "=") return !isGhost;
  return false;
}

function entityNearCenter(entity, tolerance = 1.2) {
  const tx = toTile(entity.x);
  const ty = toTile(entity.y);
  return Math.abs(entity.x - centerOfTile(tx)) <= tolerance && Math.abs(entity.y - centerOfTile(ty)) <= tolerance;
}

function snapToTileCenter(entity) {
  const tx = toTile(entity.x);
  const ty = toTile(entity.y);
  entity.x = centerOfTile(tx);
  entity.y = centerOfTile(ty);
}

function canMove(entity, dir, isGhost = false, isEyes = false) {
  const tx = toTile(entity.x);
  const ty = toTile(entity.y);
  const nx = tx + dir.x;
  const ny = ty + dir.y;
  return !isWall(nx, ny, isGhost, isEyes);
}

function applyTunnel(entity) {
  if (entity.x < -TILE_SIZE / 2) entity.x = CANVAS_W + TILE_SIZE / 2;
  else if (entity.x > CANVAS_W + TILE_SIZE / 2) entity.x = -TILE_SIZE / 2;
}

function createGhost(id, spawn, color, startDir = DIRS.LEFT) {
  const releaseThreshold = id === "blinky" ? 0 : id === "pinky" ? 0 : id === "inky" ? 30 : 60;
  return {
    id,
    x: centerOfTile(spawn.x),
    y: centerOfTile(spawn.y),
    r: 8,
    dir: cloneDir(startDir),
    speed: GHOST_SPEED,
    color,
    mode: "normal", // normal | frightened | eyes
    home: { x: spawn.x, y: spawn.y },
    released: id === "blinky",
    releaseThreshold,
    releaseTimer: 0,
    penDir: id === "inky" ? 1 : -1,
  };
}

function resetActorsPositions() {
  const p = { x: 13, y: 22 };
  pacman.x = centerOfTile(p.x);
  pacman.y = centerOfTile(p.y);
  pacman.dir = cloneDir(DIRS.LEFT);
  pacman.desired = cloneDir(DIRS.LEFT);

  ghosts.length = 0;
  ghosts.push(createGhost("blinky", { x: 13, y: 8 }, "#ff4d4d", DIRS.LEFT));
  ghosts.push(createGhost("pinky", { x: 12, y: 10 }, "#ff93d4", DIRS.RIGHT));
  ghosts.push(createGhost("inky", { x: 13, y: 10 }, "#52d6ff", DIRS.LEFT));
  ghosts.push(createGhost("clyde", { x: 14, y: 10 }, "#ffb347", DIRS.RIGHT));
}

function updateHud() {
  scoreEl.textContent = `Puntos: ${state.score}`;
  bestEl.textContent = `Record: ${state.highScore}`;
  livesEl.textContent = `Vidas: ${state.lives}`;
  levelEl.textContent = `Nivel: ${state.level}`;
  const label = powerTimer > 0 ? "Frightened" : state.mode === "scatter" ? "Scatter" : "Chase";
  modeEl.textContent = `Modo: ${label}`;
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

function resetRound(keepPellets = true) {
  if (!keepPellets) setupMaze();
  powerTimer = 0;
  ghostChain = 0;
  pelletsEatenInRound = 0;
  modePhaseIndex = 0;
  state.mode = "scatter";
  modeTimer = MODE_PHASES_SEC[modePhaseIndex] === null ? Number.POSITIVE_INFINITY : MODE_PHASES_SEC[modePhaseIndex] * 60;
  resetActorsPositions();
}

function restartAll(startGame) {
  state.score = 0;
  state.lives = 3;
  state.level = 1;
  state.started = Boolean(startGame);
  state.paused = false;
  state.gameOver = false;
  setupMaze();
  resetRound(true);
  updateHud();
}

function loseLife() {
  state.lives -= 1;
  audio.sfxDeath();
  if (state.lives <= 0) {
    state.gameOver = true;
  } else {
    resetRound(true);
  }
}

function setDesiredFromInput() {
  if (keys.has("ArrowLeft") || keys.has("a") || keys.has("A") || touchState.left) pacman.desired = cloneDir(DIRS.LEFT);
  else if (keys.has("ArrowRight") || keys.has("d") || keys.has("D") || touchState.right) pacman.desired = cloneDir(DIRS.RIGHT);
  else if (keys.has("ArrowUp") || keys.has("w") || keys.has("W") || touchState.up) pacman.desired = cloneDir(DIRS.UP);
  else if (keys.has("ArrowDown") || keys.has("s") || keys.has("S") || touchState.down) pacman.desired = cloneDir(DIRS.DOWN);
}

function startIfNeeded() {
  if (!state.started) state.started = true;
  audio.initAudio();
}

function updatePacman() {
  if (!state.started || state.paused || state.gameOver) return;

  setDesiredFromInput();
  const nearCenter = entityNearCenter(pacman, 0.45);
  if (nearCenter) {
    snapToTileCenter(pacman);

    if (canMove(pacman, pacman.desired, false, false)) {
      pacman.dir = cloneDir(pacman.desired);
    } else if (!canMove(pacman, pacman.dir, false, false)) {
      pacman.dir = { x: 0, y: 0, key: "none" };
    }
  }

  if (pacman.dir.key !== "none") {
    if (nearCenter && !canMove(pacman, pacman.dir, false, false)) {
      pacman.dir = { x: 0, y: 0, key: "none" };
    } else {
      if (pacman.dir.x !== 0) pacman.y = centerOfTile(toTile(pacman.y));
      if (pacman.dir.y !== 0) pacman.x = centerOfTile(toTile(pacman.x));
      pacman.x += pacman.dir.x * pacman.speed;
      pacman.y += pacman.dir.y * pacman.speed;
    }
  }

  applyTunnel(pacman);

  const tx = toTile(pacman.x);
  const ty = toTile(pacman.y);
  const key = keyOf(tx, ty);

  if (pellets.has(key)) {
    pellets.delete(key);
    pelletsEatenInRound += 1;
    addScore(10);
    audio.sfxWaka();
  } else if (powerPellets.has(key)) {
    powerPellets.delete(key);
    pelletsEatenInRound += 1;
    addScore(50);
    powerTimer = frightenedFramesForLevel(state.level);
    ghostChain = 0;
    for (const ghost of ghosts) {
      if (ghost.mode !== "eyes") ghost.mode = "frightened";
    }
    audio.sfxPower();
  }
}

function opposite(dir) {
  return { x: -dir.x, y: -dir.y };
}

function ghostTarget(ghost) {
  const pTile = { x: toTile(pacman.x), y: toTile(pacman.y) };
  const blinky = ghosts.find((g) => g.id === "blinky") ?? ghost;
  if (ghost.mode === "eyes") return ghost.home;
  if (state.mode === "scatter") return SCATTER_TARGETS[ghost.id];
  if (ghost.id === "blinky") return pTile;
  if (ghost.id === "pinky") {
    return {
      x: pTile.x + pacman.dir.x * 4,
      y: pTile.y + pacman.dir.y * 4,
    };
  }
  if (ghost.id === "inky") {
    const ahead = { x: pTile.x + pacman.dir.x * 2, y: pTile.y + pacman.dir.y * 2 };
    return {
      x: ahead.x * 2 - toTile(blinky.x),
      y: ahead.y * 2 - toTile(blinky.y),
    };
  }
  const d = distance({ x: toTile(ghost.x), y: toTile(ghost.y) }, pTile);
  if (d <= 8) return SCATTER_TARGETS.clyde;
  return pTile;
}

function availableGhostDirections(ghost) {
  const tx = toTile(ghost.x);
  const ty = toTile(ghost.y);
  const reverse = opposite(ghost.dir);

  const options = [];
  for (const dir of DIR_LIST) {
    if (dir.x === reverse.x && dir.y === reverse.y) continue;
    if (isWall(tx + dir.x, ty + dir.y, true, ghost.mode === "eyes")) continue;
    options.push({
      dir: cloneDir(dir),
      nextX: tx + dir.x,
      nextY: ty + dir.y,
    });
  }

  if (options.length === 0) {
    for (const dir of DIR_LIST) {
      if (!isWall(tx + dir.x, ty + dir.y, true, ghost.mode === "eyes")) {
        options.push({ dir: cloneDir(dir), nextX: tx + dir.x, nextY: ty + dir.y });
      }
    }
  }

  return options;
}

function updateGhost(ghost) {
  if (!ghost.released && ghost.mode !== "eyes") {
    ghost.releaseTimer += 1;
    const shouldRelease = pelletsEatenInRound >= ghost.releaseThreshold || ghost.releaseTimer >= 60 * 8;
    if (shouldRelease) {
      ghost.released = true;
      ghost.dir = cloneDir(DIRS.UP);
    } else {
      // idle movement inside ghost house while waiting for release
      ghost.x += ghost.penDir * 0.8;
      const minX = centerOfTile(11);
      const maxX = centerOfTile(16);
      if (ghost.x <= minX || ghost.x >= maxX) ghost.penDir *= -1;
      return;
    }
  }

  const nearCenter = entityNearCenter(ghost, 0.55);
  if (nearCenter) {
    snapToTileCenter(ghost);
    const options = availableGhostDirections(ghost);
    if (options.length > 0) {
      if (ghost.mode === "frightened") {
        ghost.dir = options[(Math.random() * options.length) | 0].dir;
      } else {
        const target = ghostTarget(ghost);
        ghost.dir = chooseBestDirection(options, target).dir;
      }
    }
  }

  ghost.speed = ghost.mode === "eyes" ? GHOST_EYES_SPEED : ghost.mode === "frightened" ? GHOST_FRIGHT_SPEED : GHOST_SPEED;
  if (nearCenter && !canMove(ghost, ghost.dir, true, ghost.mode === "eyes")) {
    ghost.dir = cloneDir(opposite(ghost.dir));
  }

  if (ghost.dir.x !== 0) ghost.y = centerOfTile(toTile(ghost.y));
  if (ghost.dir.y !== 0) ghost.x = centerOfTile(toTile(ghost.x));

  ghost.x += ghost.dir.x * ghost.speed;
  ghost.y += ghost.dir.y * ghost.speed;
  applyTunnel(ghost);

  if (ghost.mode === "eyes") {
    const home = { x: centerOfTile(ghost.home.x), y: centerOfTile(ghost.home.y) };
    if (Math.abs(ghost.x - home.x) < 2 && Math.abs(ghost.y - home.y) < 2) {
      ghost.mode = powerTimer > 0 ? "frightened" : "normal";
      ghost.released = true;
    }
  }
}

function updateGhosts() {
  if (!state.started || state.paused || state.gameOver) return;
  for (const ghost of ghosts) updateGhost(ghost);
}

function updateModes() {
  if (!state.started || state.paused || state.gameOver) return;

  if (powerTimer > 0) {
    powerTimer -= 1;
    if (powerTimer === 0) {
      ghostChain = 0;
      for (const ghost of ghosts) if (ghost.mode === "frightened") ghost.mode = "normal";
    }
    return;
  }

  if (!Number.isFinite(modeTimer)) return;

  modeTimer -= 1;
  if (modeTimer <= 0) {
    modePhaseIndex = Math.min(modePhaseIndex + 1, MODE_PHASES_SEC.length - 1);
    const nextMode = modePhaseIndex % 2 === 0 ? "scatter" : "chase";
    const switched = nextMode !== state.mode;
    state.mode = nextMode;

    const sec = MODE_PHASES_SEC[modePhaseIndex];
    modeTimer = sec === null ? Number.POSITIVE_INFINITY : sec * 60;

    if (switched) {
      for (const ghost of ghosts) {
        if (ghost.mode === "eyes" || ghost.mode === "frightened") continue;
        ghost.dir = cloneDir(opposite(ghost.dir));
      }
    }
  }
}

function handleCollisions() {
  if (!state.started || state.paused || state.gameOver) return;

  for (const ghost of ghosts) {
    const d = distance(pacman, ghost);
    if (d > pacman.r + ghost.r - 2) continue;

    if (ghost.mode === "frightened") {
      ghost.mode = "eyes";
      ghostChain += 1;
      addScore(200 * (2 ** (ghostChain - 1)));
      audio.sfxEatGhost();
    } else if (ghost.mode !== "eyes") {
      loseLife();
      break;
    }
  }

  if (pellets.size === 0 && powerPellets.size === 0) {
    state.level += 1;
    addScore(500);
    audio.sfxLevelClear();
    setupMaze();
    resetRound(true);
  }
}

function bindHoldButton(button, key) {
  if (!button) return;
  const down = (event) => {
    event.preventDefault();
    touchState[key] = true;
    startIfNeeded();
  };
  const up = (event) => {
    event.preventDefault();
    touchState[key] = false;
  };
  button.addEventListener("pointerdown", down);
  button.addEventListener("pointerup", up);
  button.addEventListener("pointerleave", up);
  button.addEventListener("pointercancel", up);
}

bindHoldButton(btnLeft, "left");
bindHoldButton(btnRight, "right");
bindHoldButton(btnUp, "up");
bindHoldButton(btnDown, "down");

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

  if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(event.key)) {
    event.preventDefault();
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key);
});

function loop() {
  frame += 1;

  updateModes();
  updatePacman();
  updateGhosts();
  handleCollisions();
  updateHud();

  drawScene(ctx, {
    frame,
    maze,
    pellets,
    powerPellets,
    pacman,
    ghosts,
    state,
  });

  requestAnimationFrame(loop);
}

state.highScore = loadHighScore(HIGH_SCORE_KEY);
restartAll(true);
updateHud();
loop();
