import { TILE, COLS, ROWS, CANVAS_W, CANVAS_H } from "./constants.js";

const DIRT_COLORS = ["#6c3c1a", "#8a4b20", "#ab5f27", "#c47532"];

function drawPixelSprite(ctx, x, y, s, palette, rows, flip = false) {
  for (let r = 0; r < rows.length; r += 1) {
    const row = rows[r];
    for (let c = 0; c < row.length; c += 1) {
      const ch = row[c];
      if (ch === ".") continue;
      ctx.fillStyle = palette[ch] || "#fff";
      const dc = flip ? row.length - 1 - c : c;
      ctx.fillRect(Math.round(x + dc * s), Math.round(y + r * s), s, s);
    }
  }
}

const DIGDUG = [
  [
    "....SSS.....",
    "...SWWWS....",
    "..SSFFFFS...",
    ".SSFFFFFFS..",
    ".SFFSFFSFFS.",
    "..SFFFFFFS..",
    "..S.SSSS....",
    "..S..S.S....",
  ],
  [
    "....SSS.....",
    "...SWWWS....",
    "..SSFFFFS...",
    ".SSFFFFFFS..",
    ".SFFSFFSFFS.",
    "..SFFFFFFS..",
    "...SSSS.....",
    "..S.S..S....",
  ],
];

const POOKA = [
  [
    "...RRRR....",
    "..RWWWWR...",
    ".RWRRRRWR..",
    "RRRRRRRRRR.",
    "RRRKKKKRRR.",
    ".RRRRRRRR..",
    "..R.RR.R...",
    "...R..R....",
  ],
  [
    "...RRRR....",
    "..RWWWWR...",
    ".RWRRRRWR..",
    "RRRRRRRRRR.",
    "RRRKKKKRRR.",
    ".RRRRRRRR..",
    "...RRRR....",
    "..R....R...",
  ],
];

const FYGAR = [
  [
    "...GGGG....",
    "..GWWWWG...",
    ".GGGGGGGG..",
    "GGGBBBBGGG.",
    "GGGBBBBGGG.",
    ".GGGGGGGG..",
    "..G.GG.G...",
    "...G..G....",
  ],
  [
    "...GGGG....",
    "..GWWWWG...",
    ".GGGGGGGG..",
    "GGGBBBBGGG.",
    "GGGBBBBGGG.",
    ".GGGGGGGG..",
    "...GGGG....",
    "..G....G...",
  ],
];

function layerForRow(row) {
  if (row < 4) return 0;
  if (row < 7) return 1;
  if (row < 10) return 2;
  return 3;
}

function drawBackground(ctx) {
  ctx.fillStyle = "#0a101f";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  for (let y = 0; y < ROWS; y += 1) {
    const c = DIRT_COLORS[layerForRow(y)];
    ctx.fillStyle = c;
    ctx.fillRect(0, y * TILE, CANVAS_W, TILE);

    ctx.fillStyle = "rgba(255,255,255,0.05)";
    for (let x = 0; x < COLS; x += 1) {
      if ((x + y) % 3 === 0) ctx.fillRect(x * TILE + 5, y * TILE + 8, 3, 3);
    }

    ctx.fillStyle = "rgba(0,0,0,0.09)";
    for (let x = 0; x < COLS; x += 2) {
      ctx.fillRect(x * TILE, y * TILE + TILE - 2, TILE, 2);
    }
  }

  ctx.fillStyle = "#295f2b";
  ctx.fillRect(0, 0, CANVAS_W, 18);
  for (let x = 8; x < CANVAS_W - 8; x += 18) {
    ctx.fillStyle = "#5ec561";
    ctx.fillRect(x, 4, 6, 8);
  }
}

function drawDugTunnels(ctx, dug) {
  ctx.fillStyle = "#0e1d34";
  for (const key of dug) {
    const [sx, sy] = key.split(",");
    const x = Number.parseInt(sx, 10);
    const y = Number.parseInt(sy, 10);
    ctx.fillRect(x * TILE, y * TILE, TILE, TILE);
    ctx.strokeStyle = "rgba(120,180,255,0.09)";
    ctx.strokeRect(x * TILE + 0.5, y * TILE + 0.5, TILE - 1, TILE - 1);
  }
}

function drawPlayer(ctx, player, frame) {
  drawPixelSprite(ctx, player.x - 5, player.y + 2, 3, {
    S: "#68a1ff",
    W: "#ffffff",
    F: "#7de97a",
  }, DIGDUG[frame], player.dir < 0);
}

function drawEnemies(ctx, enemies, frame) {
  for (const e of enemies) {
    const base = e.type === "fygar"
      ? { G: "#61e2b9", W: "#fff", B: "#1f5d4f" }
      : { R: "#f47b64", W: "#fff", K: "#7a2a1d" };
    const ghost = e.ghostTimer > 0;
    ctx.globalAlpha = ghost ? 0.42 : 1;
    drawPixelSprite(ctx, e.x - 5, e.y + 4, 3, base, e.type === "fygar" ? FYGAR[frame] : POOKA[frame], e.vx < 0);
    ctx.globalAlpha = 1;
  }
}

function drawPump(ctx, player, pump) {
  if (!pump.active) return;
  ctx.strokeStyle = "#ffe9a6";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.x + player.w / 2, player.y + player.h / 2);
  ctx.lineTo(pump.x, pump.y);
  ctx.stroke();
  ctx.fillStyle = "#fff2b8";
  ctx.beginPath();
  ctx.arc(pump.x, pump.y, 4, 0, Math.PI * 2);
  ctx.fill();
}

function drawOverlay(ctx, state) {
  if (!state.started || state.paused || state.gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.56)";
    ctx.fillRect(130, 230, 300, 96);
    ctx.strokeStyle = "#ffd39e";
    ctx.strokeRect(130.5, 230.5, 299, 95);
    ctx.fillStyle = "#ffe0c8";
    ctx.font = "bold 24px Courier New";
    ctx.textAlign = "center";
    const title = !state.started ? "DIG DUG" : state.gameOver ? "GAME OVER" : "PAUSA";
    ctx.fillText(title, 280, 268);
    ctx.font = "14px Courier New";
    const sub = state.gameOver ? "Pulsa R para reiniciar" : "Pulsa una tecla para continuar";
    ctx.fillText(sub, 280, 295);
  }
}

export function drawScene(ctx, world) {
  const frame = Math.floor(performance.now() / 160) % 2;
  drawBackground(ctx);
  drawDugTunnels(ctx, world.dug);
  drawPump(ctx, world.player, world.pump);
  drawEnemies(ctx, world.enemies, frame);
  drawPlayer(ctx, world.player, frame);
  drawOverlay(ctx, world.state);
}
