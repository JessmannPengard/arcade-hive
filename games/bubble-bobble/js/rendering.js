import { CANVAS_W, CANVAS_H } from "./constants.js";

function drawPixelSprite(ctx, x, y, scale, palette, rows, flip = false) {
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    for (let c = 0; c < row.length; c += 1) {
      const ch = row[c];
      if (ch === ".") continue;
      ctx.fillStyle = palette[ch] || "#fff";
      const dc = flip ? row.length - 1 - c : c;
      ctx.fillRect(Math.round(x + dc * scale), Math.round(y + r * scale), scale, scale);
    }
  }
}

const BUB = [
  [
    "...GGGG....",
    "..GWWWWG...",
    ".GGGGGGGG..",
    ".GGGLLGGG..",
    "GGGGGGGGGG.",
    "GGGYYYYGGG.",
    ".GGGGGGGG..",
    "..GG..GG...",
    "..G....G...",
  ],
  [
    "...GGGG....",
    "..GWWWWG...",
    ".GGGGGGGG..",
    ".GGGLLGGG..",
    "GGGGGGGGGG.",
    "GGGYYYYGGG.",
    ".GGGGGGGG..",
    "...GGGG....",
    "..G....G...",
  ],
];

const ZENCHAN = [
  [
    "...RRRR....",
    "..RWWWWR...",
    ".RRRRRRRR..",
    "RRRKKKKRRR.",
    "RRRRRRRRRR.",
    ".RRRRRRRR..",
    "..R.RR.R...",
    "..R....R...",
  ],
  [
    "...RRRR....",
    "..RWWWWR...",
    ".RRRRRRRR..",
    "RRRKKKKRRR.",
    "RRRRRRRRRR.",
    ".RRRRRRRR..",
    "...RRRR....",
    "..R....R...",
  ],
];

function drawBackground(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, "#2a2f9a");
  grad.addColorStop(0.58, "#2a4db5");
  grad.addColorStop(1, "#171f67");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.fillStyle = "rgba(255,255,255,0.12)";
  for (let i = 0; i < 70; i += 1) {
    const x = (i * 59) % CANVAS_W;
    const y = 18 + ((i * 37) % 200);
    ctx.fillRect(x, y, 2, 2);
  }

  // Castle arches and side columns like the arcade stage.
  ctx.fillStyle = "#1a1f63";
  ctx.fillRect(18, 18, 24, CANVAS_H - 36);
  ctx.fillRect(CANVAS_W - 42, 18, 24, CANVAS_H - 36);
  ctx.fillStyle = "#4d6be7";
  for (let y = 26; y < CANVAS_H - 24; y += 22) {
    ctx.fillRect(22, y, 16, 6);
    ctx.fillRect(CANVAS_W - 38, y, 16, 6);
  }

  ctx.fillStyle = "rgba(255,255,255,0.06)";
  for (let x = 70; x < CANVAS_W - 70; x += 90) {
    ctx.fillRect(x, 32, 44, 12);
    ctx.fillRect(x + 6, 26, 32, 6);
  }
}

function drawPlatforms(ctx, platforms) {
  for (const p of platforms) {
    ctx.fillStyle = "#59dbff";
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.fillStyle = "#beefff";
    ctx.fillRect(p.x, p.y, p.w, 2);
    ctx.fillStyle = "#2f7fcd";
    ctx.fillRect(p.x, p.y + p.h - 2, p.w, 2);
    for (let x = p.x + 4; x < p.x + p.w - 8; x += 14) {
      ctx.fillStyle = "#87ddff";
      ctx.fillRect(x, p.y + 3, 8, 2);
    }
  }
}

function drawPlayer(ctx, player, frame) {
  drawPixelSprite(
    ctx,
    player.x - 4,
    player.y + 1,
    3,
    { G: "#6df36e", W: "#f7fff0", L: "#0f3119", Y: "#a5e8ff" },
    BUB[frame],
    player.facing < 0
  );
}

function drawEnemies(ctx, enemies, frame) {
  for (const e of enemies) {
    const trappedPalette = { R: "#ffe1b8", W: "#fff", K: "#8d5b2f" };
    const normalPalette = { R: "#ff6f7e", W: "#fff", K: "#3d1f25" };
    drawPixelSprite(ctx, e.x - 4, e.y + 2, 3, e.trapped ? trappedPalette : normalPalette, ZENCHAN[frame], e.dir < 0);
  }
}

function drawBubbles(ctx, bubbles) {
  for (const b of bubbles) {
    const x = b.x + b.r;
    const y = b.y + b.r;
    const ring = ctx.createRadialGradient(x - 3, y - 4, 2, x, y, b.r);
    ring.addColorStop(0, "rgba(220,255,255,0.45)");
    ring.addColorStop(1, "rgba(140,220,255,0.12)");
    ctx.fillStyle = ring;
    ctx.beginPath();
    ctx.arc(x, y, b.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(175,235,255,0.95)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x, y, b.r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.34)";
    ctx.beginPath();
    ctx.arc(x - 5, y - 5, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawOverlay(ctx, state) {
  if (!state.started || state.paused || state.gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(130, 230, 300, 96);
    ctx.strokeStyle = "#ffd6a6";
    ctx.strokeRect(130.5, 230.5, 299, 95);
    ctx.fillStyle = "#ffe0c8";
    ctx.textAlign = "center";
    ctx.font = "bold 24px Courier New";
    const title = !state.started ? "BUBBLE BOBBLE" : state.gameOver ? "GAME OVER" : "PAUSA";
    ctx.fillText(title, 280, 268);
    ctx.font = "14px Courier New";
    const sub = state.gameOver ? "Pulsa R para reiniciar" : "Pulsa una tecla para continuar";
    ctx.fillText(sub, 280, 295);
  }
}

export function drawScene(ctx, world) {
  const frame = Math.floor(performance.now() / 170) % 2;
  drawBackground(ctx);
  drawPlatforms(ctx, world.platforms);
  drawBubbles(ctx, world.bubbles);
  drawEnemies(ctx, world.enemies, frame);
  drawPlayer(ctx, world.player, frame);
  drawOverlay(ctx, world.state);
}
