import { CANVAS_W, CANVAS_H } from "./constants.js";

function drawPixelSprite(ctx, x, y, s, palette, rows, flip = false) {
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    for (let c = 0; c < row.length; c += 1) {
      const ch = row[c];
      if (ch === ".") continue;
      const dc = flip ? row.length - 1 - c : c;
      ctx.fillStyle = palette[ch] || "#fff";
      ctx.fillRect(Math.round(x + dc * s), Math.round(y + r * s), s, s);
    }
  }
}

const SHIP = [
  ".....CC.....",
  "....CCCC....",
  "...CCWWCC...",
  "..CCWWWWCC..",
  ".CCBBBBBBCC.",
  "CCB......BCC",
  ".C........C.",
];

const ENEMY_A = [
  [
    "..R....R..",
    ".RRR..RRR.",
    "RRWWRRWWRR",
    "RRRRRRRRRR",
    ".R.RRRR.R.",
    "..R....R..",
  ],
  [
    "...R..R...",
    "..RRRRRR..",
    "RRWWRRWWRR",
    "RRRRRRRRRR",
    "..RRRRRR..",
    "...R..R...",
  ],
];

const ENEMY_B = [
  [
    "..Y....Y..",
    ".YYY..YYY.",
    "YYWWYYWWYY",
    "YYYYYYYYYY",
    ".Y.YYYY.Y.",
    "..Y....Y..",
  ],
  [
    "...Y..Y...",
    "..YYYYYY..",
    "YYWWYYWWYY",
    "YYYYYYYYYY",
    "..YYYYYY..",
    "...Y..Y...",
  ],
];

const ENEMY_C = [
  [
    "..G....G..",
    ".GGG..GGG.",
    "GGWWGGWWGG",
    "GGGGGGGGGG",
    ".G.GGGG.G.",
    "..G....G..",
  ],
  [
    "...G..G...",
    "..GGGGGG..",
    "GGWWGGWWGG",
    "GGGGGGGGGG",
    "..GGGGGG..",
    "...G..G...",
  ],
];

function drawBackground(ctx, frame) {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, "#050a19");
  grad.addColorStop(1, "#02040b");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.fillStyle = "rgba(220,240,255,0.13)";
  for (let i = 0; i < 120; i += 1) {
    const x = (i * 87 + frame * 0.35) % CANVAS_W;
    const y = (i * 67 + frame * 0.45) % CANVAS_H;
    ctx.fillRect(x, y, 2, 2);
  }

  // Nebula bands.
  ctx.fillStyle = "rgba(110,90,180,0.18)";
  ctx.fillRect(0, 90, CANVAS_W, 40);
  ctx.fillRect(0, 260, CANVAS_W, 26);
}

function drawPlayer(ctx, player) {
  drawPixelSprite(ctx, player.x - 1, player.y - 2, 3, {
    C: "#5fd0ff",
    W: "#e9fcff",
    B: "#2b68b8",
  }, SHIP);
}

function drawEnemy(ctx, enemy, frame2) {
  const pack = enemy.type === 0 ? ENEMY_A : enemy.type === 1 ? ENEMY_B : ENEMY_C;
  drawPixelSprite(ctx, enemy.x - 4, enemy.y - 1, 2.6, {
    R: "#ff5a66",
    Y: "#ffc84a",
    G: "#64f7b8",
    W: "#ffffff",
  }, pack[frame2], enemy.vx < 0);
}

function drawBullets(ctx, bullets, color) {
  ctx.fillStyle = color;
  for (const b of bullets) {
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.fillRect(b.x - 1, b.y + 2, b.w + 2, 1);
  }
}

function drawOverlay(ctx, state) {
  if (!state.started || state.paused || state.gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.58)";
    ctx.fillRect(80, 260, 320, 98);
    ctx.strokeStyle = "#ffd39e";
    ctx.strokeRect(80.5, 260.5, 319, 97);
    ctx.fillStyle = "#ffe0c8";
    ctx.textAlign = "center";
    ctx.font = "bold 24px Courier New";
    const title = !state.started ? "GALAGA" : state.gameOver ? "GAME OVER" : "PAUSA";
    ctx.fillText(title, 240, 297);
    ctx.font = "14px Courier New";
    const sub = state.gameOver ? "Pulsa R para reiniciar" : "Pulsa una tecla para continuar";
    ctx.fillText(sub, 240, 325);
  }
}

export function drawScene(ctx, world) {
  const fl = world.frame || 0;
  const frame2 = Math.floor(fl / 12) % 2;
  drawBackground(ctx, fl);
  for (const enemy of world.enemies) drawEnemy(ctx, enemy, frame2);
  drawPlayer(ctx, world.player);
  drawBullets(ctx, world.playerBullets, "#ffe080");
  drawBullets(ctx, world.enemyBullets, "#ff8f8f");
  drawOverlay(ctx, world.state);
}
