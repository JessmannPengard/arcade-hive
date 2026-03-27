import {
  HIGH_SCORE_KEY,
  COLS,
  ROWS,
  TICK_BASE,
  WIN_ROUNDS,
} from "./js/constants.js";
import { clamp, keyOf } from "./js/utils.js";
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
const btnUp = document.getElementById("btn-up");
const btnDown = document.getElementById("btn-down");
const btnRight = document.getElementById("btn-right");
const btnStart = document.getElementById("btn-start");

const audio = createAudioEngine();
const keys = new Set();

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};

const state = {
  started: false,
  paused: false,
  gameOver: false,
  roundOver: false,
  winner: null,
  level: 1,
  playerWins: 0,
  cpuWins: 0,
  best: 0,
  frame: 0,
};

const player = { x: 0, y: 0, dir: { ...DIRS.right }, nextDir: { ...DIRS.right } };
const cpu = { x: 0, y: 0, dir: { ...DIRS.left }, nextDir: { ...DIRS.left } };
let playerTrail = [];
let cpuTrail = [];
let occupied = new Set();
let tick = 0;

function syncBest() {
  if (state.playerWins > state.best) {
    state.best = state.playerWins;
    saveHighScore(HIGH_SCORE_KEY, state.best);
  }
}

function updateHud() {
  scoreEl.textContent = `Rondas: ${state.playerWins} - ${state.cpuWins}`;
  livesEl.textContent = `Objetivo: ${WIN_ROUNDS}`;
  levelEl.textContent = `Nivel IA: ${state.level}`;
  bestEl.textContent = `Record: ${state.best}`;
}

function markOccupied(points) {
  for (const p of points) occupied.add(keyOf(p.x, p.y));
}

function resetRound() {
  player.x = 6;
  player.y = Math.floor(ROWS / 2);
  player.dir = { ...DIRS.right };
  player.nextDir = { ...DIRS.right };

  cpu.x = COLS - 7;
  cpu.y = Math.floor(ROWS / 2);
  cpu.dir = { ...DIRS.left };
  cpu.nextDir = { ...DIRS.left };

  playerTrail = [{ x: player.x, y: player.y }];
  cpuTrail = [{ x: cpu.x, y: cpu.y }];
  occupied = new Set();
  markOccupied(playerTrail);
  markOccupied(cpuTrail);
  state.roundOver = false;
  state.winner = null;
  tick = 0;
}

function restartAll(startGame) {
  state.started = Boolean(startGame);
  state.paused = false;
  state.gameOver = false;
  state.roundOver = false;
  state.winner = null;
  state.level = 1;
  state.playerWins = 0;
  state.cpuWins = 0;
  resetRound();
  updateHud();
}

function startIfNeeded() {
  if (!state.started) state.started = true;
  audio.initAudio();
}

function opposite(a, b) {
  return a.x === -b.x && a.y === -b.y;
}

function setPlayerDir(dir) {
  if (!opposite(dir, player.dir)) player.nextDir = { ...dir };
}

function inside(x, y) {
  return x >= 0 && y >= 0 && x < COLS && y < ROWS;
}

function wouldCrash(x, y) {
  return !inside(x, y) || occupied.has(keyOf(x, y));
}

function chooseCpuDir() {
  const options = [cpu.dir, DIRS.up, DIRS.down, DIRS.left, DIRS.right].filter((dir) => !opposite(dir, cpu.dir));

  // Basic steering: avoid immediate crash, then bias toward player.
  options.sort((a, b) => {
    const ax = cpu.x + a.x;
    const ay = cpu.y + a.y;
    const bx = cpu.x + b.x;
    const by = cpu.y + b.y;

    const aCrash = wouldCrash(ax, ay) ? 1 : 0;
    const bCrash = wouldCrash(bx, by) ? 1 : 0;
    if (aCrash !== bCrash) return aCrash - bCrash;

    const aDist = Math.abs(ax - player.x) + Math.abs(ay - player.y);
    const bDist = Math.abs(bx - player.x) + Math.abs(by - player.y);

    const caution = clamp(state.level - 1, 0, 4) * 0.8;
    return (aDist + caution * (Math.random() - 0.5)) - (bDist + caution * (Math.random() - 0.5));
  });

  cpu.nextDir = { ...options[0] };
}

function endRound(winner) {
  state.roundOver = true;
  state.winner = winner;

  if (winner === "player") {
    state.playerWins += 1;
    syncBest();
    if (state.playerWins % 2 === 0) state.level = clamp(state.level + 1, 1, 8);
    audio.sfxWin();
  } else if (winner === "cpu") {
    state.cpuWins += 1;
    audio.sfxCrash();
  } else {
    audio.sfxCrash();
  }

  if (state.playerWins >= WIN_ROUNDS || state.cpuWins >= WIN_ROUNDS) {
    state.gameOver = true;
  }

  updateHud();

  if (!state.gameOver) {
    setTimeout(() => {
      resetRound();
    }, 620);
  }
}

function step() {
  player.dir = { ...player.nextDir };
  chooseCpuDir();
  cpu.dir = { ...cpu.nextDir };

  const pNext = { x: player.x + player.dir.x, y: player.y + player.dir.y };
  const cNext = { x: cpu.x + cpu.dir.x, y: cpu.y + cpu.dir.y };

  const pCrash = wouldCrash(pNext.x, pNext.y);
  const cCrash = wouldCrash(cNext.x, cNext.y);
  const headOn = pNext.x === cNext.x && pNext.y === cNext.y;

  if (headOn || (pCrash && cCrash)) {
    endRound("draw");
    return;
  }
  if (pCrash) {
    endRound("cpu");
    return;
  }
  if (cCrash) {
    endRound("player");
    return;
  }

  player.x = pNext.x;
  player.y = pNext.y;
  cpu.x = cNext.x;
  cpu.y = cNext.y;

  playerTrail.push({ x: player.x, y: player.y });
  cpuTrail.push({ x: cpu.x, y: cpu.y });

  occupied.add(keyOf(player.x, player.y));
  occupied.add(keyOf(cpu.x, cpu.y));
  audio.sfxMove();
}

function bindTap(button, dir) {
  if (!button) return;
  button.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    startIfNeeded();
    setPlayerDir(dir);
  });
}

bindTap(btnLeft, DIRS.left);
bindTap(btnUp, DIRS.up);
bindTap(btnDown, DIRS.down);
bindTap(btnRight, DIRS.right);
btnStart?.addEventListener("click", () => {
  startIfNeeded();
  if (state.gameOver) restartAll(true);
});

window.addEventListener("keydown", (event) => {
  keys.add(event.key);
  if (["ArrowLeft", "a", "A"].includes(event.key)) { startIfNeeded(); setPlayerDir(DIRS.left); }
  if (["ArrowRight", "d", "D"].includes(event.key)) { startIfNeeded(); setPlayerDir(DIRS.right); }
  if (["ArrowUp", "w", "W"].includes(event.key)) { startIfNeeded(); setPlayerDir(DIRS.up); }
  if (["ArrowDown", "s", "S"].includes(event.key)) { startIfNeeded(); setPlayerDir(DIRS.down); }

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
  state.frame += 1;

  if (state.started && !state.paused && !state.gameOver && !state.roundOver) {
    tick += 1;
    const interval = Math.max(4, TICK_BASE - Math.floor((state.level - 1) / 2));
    if (tick >= interval) {
      tick = 0;
      step();
    }
  }

  drawScene(ctx, {
    frame: state.frame,
    state,
    player,
    cpu,
    playerTrail,
    cpuTrail,
  });

  requestAnimationFrame(loop);
}

state.best = loadHighScore(HIGH_SCORE_KEY);
restartAll(false);
updateHud();
loop();
