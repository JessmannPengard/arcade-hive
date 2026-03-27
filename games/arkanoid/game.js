import {
  HIGH_SCORE_KEY,
  CANVAS_W,
  CANVAS_H,
  PADDLE_BASE_W,
  PADDLE_H,
  PADDLE_SPEED,
  BALL_RADIUS,
  BALL_BASE_SPEED,
  BALL_SPEED_MIN,
  BALL_SPEED_MAX,
  POWER_DURATION,
  POWER_LABEL,
  BRICK_COLORS,
  BRICK_POINTS,
} from "./js/constants.js";
import { STAGE_LAYOUTS } from "./js/levels.js";
import { clamp, randomFrom, intersectsRect, circleIntersectsRect } from "./js/utils.js";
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
const powerEl = document.getElementById("power");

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
  level: 1,
  started: false,
  paused: false,
  gameOver: false,
  levelClearTimer: 0,
};

const paddle = {
  x: CANVAS_W / 2 - PADDLE_BASE_W / 2,
  y: CANVAS_H - 52,
  w: PADDLE_BASE_W,
  h: PADDLE_H,
  speed: PADDLE_SPEED,
  laserCooldown: 0,
  power: {
    expand: 0,
    catch: 0,
    laser: 0,
    break: 0,
  },
};

let balls = [];
let bricks = [];
let capsules = [];
let lasers = [];
let particles = [];
let frame = 0;

function newBall(stuck = false, offset = 0) {
  return {
    x: paddle.x + paddle.w / 2 + offset,
    y: paddle.y - BALL_RADIUS - 1,
    r: BALL_RADIUS,
    vx: randomFrom([-1, 1]) * 3.2,
    vy: -4.8,
    stuck,
    stuckOffset: offset,
    through: false,
  };
}

function silverHpForLevel(level) {
  return 2 + Math.floor((level - 1) / 2);
}

function createBricks(level) {
  bricks = [];

  const layout = STAGE_LAYOUTS[(level - 1) % STAGE_LAYOUTS.length];
  const rows = layout.length;
  const cols = Math.max(...layout.map((line) => line.length));
  const gap = 4;
  const brickW = Math.floor((CANVAS_W - (cols - 1) * gap - 80) / cols);
  const brickH = 20;
  const startX = (CANVAS_W - (cols * brickW + (cols - 1) * gap)) / 2;
  const startY = 78;

  for (let row = 0; row < rows; row += 1) {
    const line = layout[row];
    for (let col = 0; col < line.length; col += 1) {
      const code = line[col];
      if (code === ".") continue;

      bricks.push({
        x: startX + col * (brickW + gap),
        y: startY + row * (brickH + gap),
        w: brickW,
        h: brickH,
        code,
        hp: code === "S" ? silverHpForLevel(level) : code === "G" ? 9999 : 1,
      });
    }
  }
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

function currentPowerLabel() {
  if (paddle.power.laser > 0) return POWER_LABEL.L;
  if (paddle.power.break > 0) return POWER_LABEL.B;
  if (paddle.power.catch > 0) return POWER_LABEL.C;
  if (paddle.power.expand > 0) return POWER_LABEL.E;
  return "-";
}

function updateHud() {
  scoreEl.textContent = `Puntos: ${state.score}`;
  bestEl.textContent = `Record: ${state.highScore}`;
  livesEl.textContent = `Vidas: ${state.lives}`;
  levelEl.textContent = `Nivel: ${state.level}`;
  powerEl.textContent = `Power: ${currentPowerLabel()}`;
}

function resetPowers() {
  paddle.power.expand = 0;
  paddle.power.catch = 0;
  paddle.power.laser = 0;
  paddle.power.break = 0;
  paddle.w = PADDLE_BASE_W;
}

function resetRun() {
  paddle.x = CANVAS_W / 2 - PADDLE_BASE_W / 2;
  paddle.laserCooldown = 0;
  resetPowers();

  balls = [newBall(true, 0)];
  bricks = [];
  capsules = [];
  lasers = [];
  particles = [];

  createBricks(state.level);
  updateHud();
}

function restartAll(startGame) {
  state.score = 0;
  state.lives = 3;
  state.level = 1;
  state.paused = false;
  state.gameOver = false;
  state.levelClearTimer = 0;
  state.started = Boolean(startGame);
  resetRun();
}

function stageClear() {
  state.level += 1;
  state.levelClearTimer = 40;
  audio.sfxLevelClear();

  setTimeout(() => {
    if (!state.gameOver) {
      resetRun();
    }
  }, 600);
}

function isBreakable(brick) {
  return brick.code !== "G";
}

function spawnParticles(x, y, color) {
  for (let i = 0; i < 8; i += 1) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.6 + Math.random() * 2.1;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 24 + Math.random() * 12,
      color,
    });
  }
}

function weightedCapsuleType() {
  const roll = Math.random();
  if (roll < 0.18) return "E";
  if (roll < 0.34) return "C";
  if (roll < 0.49) return "L";
  if (roll < 0.6) return "B";
  if (roll < 0.73) return "D";
  if (roll < 0.86) return "S";
  return "P";
}

function spawnCapsule(x, y) {
  if (Math.random() > 0.28) return;
  capsules.push({
    x: x - 11,
    y,
    w: 22,
    h: 14,
    vy: 2.2,
    type: weightedCapsuleType(),
  });
}

function applySingleTimedPower(type, duration) {
  paddle.power.expand = 0;
  paddle.power.catch = 0;
  paddle.power.laser = 0;
  paddle.power.break = 0;

  if (type === "E") {
    paddle.power.expand = duration;
    paddle.w = 132;
  } else if (type === "C") {
    paddle.power.catch = duration;
    paddle.w = PADDLE_BASE_W;
  } else if (type === "L") {
    paddle.power.laser = duration;
    paddle.w = PADDLE_BASE_W;
  } else if (type === "B") {
    paddle.power.break = duration;
    paddle.w = PADDLE_BASE_W;
  }
}

function applyCapsule(type) {
  if (["E", "C", "L", "B"].includes(type)) {
    applySingleTimedPower(type, POWER_DURATION[type]);
  } else if (type === "P") {
    state.lives += 1;
  } else if (type === "S") {
    for (const ball of balls) {
      if (ball.stuck) continue;
      ball.vx *= 0.84;
      ball.vy *= 0.84;
      const speed = clamp(Math.hypot(ball.vx, ball.vy), BALL_SPEED_MIN, BALL_SPEED_MAX);
      const factor = speed / Math.max(0.001, Math.hypot(ball.vx, ball.vy));
      ball.vx *= factor;
      ball.vy *= factor;
    }
  } else if (type === "D") {
    if (balls.length < 3) {
      const source = balls.find((b) => !b.stuck) ?? balls[0];
      if (source) {
        const cloneA = { ...source, vx: source.vx * -1.02, vy: source.vy * 0.96, stuck: false };
        const cloneB = { ...source, vx: source.vx * 0.88, vy: source.vy * -1.03, stuck: false };
        balls.push(cloneA, cloneB);
      }
    }
  }

  updateHud();
}

function destroyBrick(brick, scoreGain = true) {
  if (!isBreakable(brick)) return false;

  brick.hp -= 1;
  if (brick.hp <= 0) {
    if (scoreGain) addScore(BRICK_POINTS[brick.code] ?? 50);
    spawnCapsule(brick.x + brick.w / 2, brick.y + brick.h / 2);
    spawnParticles(brick.x + brick.w / 2, brick.y + brick.h / 2, BRICK_COLORS[brick.code] || "#ffffff");
    bricks = bricks.filter((item) => item !== brick);
  } else if (scoreGain) {
    addScore(20);
  }

  return true;
}

function launchStuckBalls() {
  for (const ball of balls) {
    if (!ball.stuck) continue;
    ball.stuck = false;
    ball.vx = clamp((ball.stuckOffset / (paddle.w / 2)) * 5.5, -5.5, 5.5);
    const vyMag = Math.sqrt(Math.max(BALL_BASE_SPEED * BALL_BASE_SPEED, BALL_BASE_SPEED * BALL_BASE_SPEED - ball.vx * ball.vx));
    ball.vy = -Math.abs(vyMag);
  }
}

function fireLaser() {
  if (paddle.power.laser <= 0 || paddle.laserCooldown > 0) return;
  lasers.push({ x: paddle.x + 14, y: paddle.y - 8, w: 3, h: 12, vy: -8.8 });
  lasers.push({ x: paddle.x + paddle.w - 17, y: paddle.y - 8, w: 3, h: 12, vy: -8.8 });
  paddle.laserCooldown = 9;
  audio.sfxLaser();
}

function startGameIfNeeded() {
  if (!state.started) state.started = true;
  audio.initAudio();
}

function updatePlayer() {
  if (!state.started || state.paused || state.gameOver || state.levelClearTimer > 0) return;

  const left = keys.has("ArrowLeft") || keys.has("a") || keys.has("A") || touchState.left;
  const right = keys.has("ArrowRight") || keys.has("d") || keys.has("D") || touchState.right;
  const fire = keys.has(" ") || touchState.fire;

  if (left) paddle.x -= paddle.speed;
  if (right) paddle.x += paddle.speed;
  paddle.x = clamp(paddle.x, 0, CANVAS_W - paddle.w);

  for (const ball of balls) {
    if (!ball.stuck) continue;
    ball.x = paddle.x + paddle.w / 2 + ball.stuckOffset;
    ball.y = paddle.y - ball.r - 1;
    ball.stuckOffset = clamp(ball.stuckOffset, -(paddle.w / 2) + ball.r, (paddle.w / 2) - ball.r);
  }

  if (fire) {
    if (balls.some((ball) => ball.stuck)) launchStuckBalls();
    else fireLaser();
  }

  if (paddle.laserCooldown > 0) paddle.laserCooldown -= 1;
}

function bounceFromPaddle(ball) {
  const relative = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
  const maxAngle = 1.06;
  const angle = relative * maxAngle;
  const speed = clamp(Math.hypot(ball.vx, ball.vy) + 0.03, BALL_SPEED_MIN, BALL_SPEED_MAX);
  ball.vx = Math.sin(angle) * speed;
  ball.vy = -Math.abs(Math.cos(angle) * speed);
}

function updateBalls() {
  if (!state.started || state.paused || state.gameOver || state.levelClearTimer > 0) return;

  for (let i = balls.length - 1; i >= 0; i -= 1) {
    const ball = balls[i];
    if (ball.stuck) continue;

    ball.x += ball.vx;
    ball.y += ball.vy;

    if (ball.x - ball.r <= 0) {
      ball.x = ball.r;
      ball.vx = Math.abs(ball.vx);
      audio.sfxWall();
    } else if (ball.x + ball.r >= CANVAS_W) {
      ball.x = CANVAS_W - ball.r;
      ball.vx = -Math.abs(ball.vx);
      audio.sfxWall();
    }

    if (ball.y - ball.r <= 0) {
      ball.y = ball.r;
      ball.vy = Math.abs(ball.vy);
      audio.sfxWall();
    }

    if (ball.y - ball.r > CANVAS_H) {
      balls.splice(i, 1);
      continue;
    }

    if (circleIntersectsRect(ball, paddle) && ball.vy > 0) {
      ball.y = paddle.y - ball.r - 0.1;
      if (paddle.power.catch > 0) {
        ball.stuck = true;
        ball.stuckOffset = clamp(ball.x - (paddle.x + paddle.w / 2), -(paddle.w / 2) + ball.r, (paddle.w / 2) - ball.r);
        ball.vx = 0;
        ball.vy = 0;
      } else {
        bounceFromPaddle(ball);
      }
      audio.sfxPaddle();
    }
  }

  if (balls.length === 0) {
    state.lives -= 1;
    audio.sfxLoseLife();

    if (state.lives <= 0) {
      state.gameOver = true;
      audio.sfxGameOver();
    } else {
      balls = [newBall(true, 0)];
    }
  }
}

function updateBrickCollisions() {
  if (!state.started || state.paused || state.gameOver || state.levelClearTimer > 0) return;

  for (const ball of balls) {
    if (ball.stuck) continue;

    for (const brick of bricks) {
      if (!circleIntersectsRect(ball, brick)) continue;

      const prevX = ball.x - ball.vx;
      const prevY = ball.y - ball.vy;
      const wasInsideX = prevX >= brick.x && prevX <= brick.x + brick.w;
      const wasInsideY = prevY >= brick.y && prevY <= brick.y + brick.h;
      const changed = destroyBrick(brick, true);

      if (changed) audio.sfxBrick();

      if (!ball.through) {
        if (!wasInsideX) ball.vx *= -1;
        if (!wasInsideY) ball.vy *= -1;
        if (wasInsideX && wasInsideY) ball.vy *= -1;
      }

      break;
    }
  }

  const breakableLeft = bricks.some((brick) => isBreakable(brick));
  if (!breakableLeft) stageClear();
}

function updateCapsules() {
  if (!state.started || state.paused || state.gameOver || state.levelClearTimer > 0) return;

  for (let i = capsules.length - 1; i >= 0; i -= 1) {
    const cap = capsules[i];
    cap.y += cap.vy;

    if (cap.y > CANVAS_H + 30) {
      capsules.splice(i, 1);
      continue;
    }

    if (intersectsRect(cap, paddle)) {
      capsules.splice(i, 1);
      applyCapsule(cap.type);
      audio.sfxCapsuleCatch();
    }
  }
}

function updateLasers() {
  if (!state.started || state.paused || state.gameOver || state.levelClearTimer > 0) return;

  for (let i = lasers.length - 1; i >= 0; i -= 1) {
    const shot = lasers[i];
    shot.y += shot.vy;

    if (shot.y + shot.h < 0) {
      lasers.splice(i, 1);
      continue;
    }

    for (const brick of bricks) {
      if (!intersectsRect(shot, brick)) continue;
      const changed = destroyBrick(brick, true);
      lasers.splice(i, 1);
      if (changed) audio.sfxBrick();
      break;
    }
  }
}

function updateTimers() {
  if (state.levelClearTimer > 0) state.levelClearTimer -= 1;
  if (!state.started || state.paused || state.gameOver) return;

  if (paddle.power.expand > 0) {
    paddle.power.expand -= 1;
    if (paddle.power.expand <= 0) paddle.w = PADDLE_BASE_W;
  }
  if (paddle.power.catch > 0) paddle.power.catch -= 1;
  if (paddle.power.laser > 0) paddle.power.laser -= 1;
  if (paddle.power.break > 0) paddle.power.break -= 1;

  for (const ball of balls) {
    ball.through = paddle.power.break > 0;
  }

  paddle.x = clamp(paddle.x, 0, CANVAS_W - paddle.w);

  for (let i = particles.length - 1; i >= 0; i -= 1) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.04;
    p.life -= 1;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function bindHoldButton(button, onDown, onUp) {
  if (!button) return;

  const down = (event) => {
    event.preventDefault();
    startGameIfNeeded();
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
bindHoldButton(btnFire, () => {
  touchState.fire = true;
  launchStuckBalls();
  fireLaser();
}, () => { touchState.fire = false; });

canvas.addEventListener("pointerdown", () => {
  startGameIfNeeded();
});

window.addEventListener("keydown", (event) => {
  keys.add(event.key);

  if (event.key === " " || event.key === "Enter") {
    startGameIfNeeded();
    launchStuckBalls();
    fireLaser();
  }
  if (event.key === "p" || event.key === "P") {
    if (state.started && !state.gameOver) state.paused = !state.paused;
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

function loop() {
  frame += 1;

  updatePlayer();
  updateBalls();
  updateBrickCollisions();
  updateCapsules();
  updateLasers();
  updateTimers();
  updateHud();

  drawScene(ctx, canvas, {
    frame,
    state,
    paddle,
    balls,
    bricks,
    capsules,
    lasers,
    particles,
  });

  requestAnimationFrame(loop);
}

state.highScore = loadHighScore(HIGH_SCORE_KEY);
restartAll(false);
updateHud();
loop();

