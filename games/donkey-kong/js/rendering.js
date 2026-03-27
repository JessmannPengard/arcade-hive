import { CANVAS_W, CANVAS_H } from "./constants.js";

function drawPixelSprite(ctx, matrix, x, y, pixel, palette, flip = false) {
  for (let r = 0; r < matrix.length; r += 1) {
    const row = matrix[r];
    for (let c = 0; c < row.length; c += 1) {
      const key = row[c];
      if (key === ".") continue;
      ctx.fillStyle = palette[key] || "#fff";
      const dc = flip ? row.length - 1 - c : c;
      ctx.fillRect(Math.round(x + dc * pixel), Math.round(y + r * pixel), pixel, pixel);
    }
  }
}

const MARIO = [
  [
    "....RRR....",
    "...RYYR....",
    "..RYYYYR...",
    "..RBBYYR...",
    "..RYYYYR...",
    "...RYYR....",
    "..BBBCCB...",
    ".BUBCCCUC..",
    ".BUBCCCUC..",
    "..UBCCBU...",
    "..UB..BU...",
    ".BB....BB..",
  ],
  [
    "....RRR....",
    "...RYYR....",
    "..RYYYYR...",
    "..RBBYYR...",
    "..RYYYYR...",
    "...RYYR....",
    "..BBBCCB...",
    ".BUBCCCUC..",
    ".BUBCCCUC..",
    "...BCCB....",
    "..BU..UB...",
    ".BB....BB..",
  ],
];

const KONG = [
  "...NNNNNN...",
  "..NSSSSSSN..",
  ".NSSNNNNSSN.",
  ".NSNNNNNNNS.",
  ".NSNWWWWNNS.",
  "..NNNSSNNN..",
  "..NSSSSSSN..",
  ".NNN....NNN.",
  ".N........N.",
];

const PRINCESS = [
  "...HHH...",
  "..HPPPH..",
  ".HPPPPPH.",
  ".HWWWWWH.",
  "..HPPPH..",
  "..HPPPH..",
  "..LPPPL..",
  ".LL...LL.",
];

function drawBackground(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, "#120d2a");
  grad.addColorStop(1, "#070913");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.fillStyle = "#2d2a56";
  for (let i = 0; i < 110; i += 1) {
    const x = (i * 71) % CANVAS_W;
    const y = (i * 37) % CANVAS_H;
    ctx.fillRect(x, y, 2, 2);
  }

  // Top platform for Kong.
  ctx.fillStyle = "#ff4a6a";
  ctx.fillRect(28, 132, 172, 8);
  ctx.fillRect(CANVAS_W - 200, 132, 172, 8);
}

function drawPlatforms(ctx, platforms) {
  for (const p of platforms) {
    ctx.strokeStyle = "#ff4a6a";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(p.x1, p.y1);
    ctx.lineTo(p.x2, p.y2);
    ctx.stroke();

    ctx.strokeStyle = "#ff9ab0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x1, p.y1 - 3);
    ctx.lineTo(p.x2, p.y2 - 3);
    ctx.stroke();

    for (let i = 0; i <= 14; i += 1) {
      const t = i / 14;
      const x = p.x1 + (p.x2 - p.x1) * t;
      const y = p.y1 + (p.y2 - p.y1) * t;
      ctx.fillStyle = "#ffdbe2";
      ctx.fillRect(Math.round(x - 2), Math.round(y - 2), 4, 4);
    }
  }
}

function drawLadders(ctx, ladders) {
  for (const l of ladders) {
    const top = Math.min(l.y1, l.y2);
    const bottom = Math.max(l.y1, l.y2);
    ctx.fillStyle = "#73c7ff";
    ctx.fillRect(l.x - 7, top, 3, bottom - top);
    ctx.fillRect(l.x + 4, top, 3, bottom - top);
    for (let y = top; y <= bottom; y += 10) {
      ctx.fillRect(l.x - 7, y, 14, 2);
    }
  }
}

function drawBarrels(ctx, barrels) {
  for (const b of barrels) {
    const x = Math.round(b.x);
    const y = Math.round(b.y);
    ctx.fillStyle = "#9b5d2f";
    ctx.fillRect(x + 1, y + 1, b.w - 2, b.h - 2);
    ctx.fillStyle = "#d59557";
    ctx.fillRect(x + 3, y + 3, b.w - 6, 3);
    ctx.fillRect(x + 3, y + b.h - 6, b.w - 6, 3);
    ctx.fillStyle = "#6f3f1d";
    ctx.fillRect(x, y + 1, 2, b.h - 2);
    ctx.fillRect(x + b.w - 2, y + 1, 2, b.h - 2);
  }

  // Oil barrel + flame accent.
  ctx.fillStyle = "#26416b";
  ctx.fillRect(24, 503, 20, 20);
  ctx.fillStyle = "#ffd267";
  ctx.fillRect(31, 495, 6, 6);
  ctx.fillStyle = "#ff6a42";
  ctx.fillRect(32, 491, 4, 5);
}

function drawPlayer(ctx, player, frame) {
  const px = Math.round(player.x - 1);
  const py = Math.round(player.y - 2);
  drawPixelSprite(ctx, MARIO[frame], px, py, 2, {
    R: "#d84a4a",
    Y: "#ffd394",
    B: "#2d6eff",
    C: "#44b8ff",
    U: "#9a4c29",
  }, player.facing < 0);
}

function drawActors(ctx, kong, princess) {
  drawPixelSprite(ctx, KONG, kong.x - 6, kong.y - 4, 4, {
    N: "#8b4f2d",
    S: "#d39a72",
    W: "#fff4d6",
  });

  drawPixelSprite(ctx, PRINCESS, princess.x - 5, princess.y - 2, 3, {
    H: "#f9c27f",
    P: "#ffa6d4",
    W: "#ffeaf6",
    L: "#f2d0ff",
  });

  ctx.fillStyle = "#9de5ff";
  ctx.fillRect(princess.x - 16, princess.y + 6, 8, 2);
  ctx.fillRect(princess.x - 14, princess.y + 4, 4, 2);
}

function drawOverlay(ctx, state) {
  if (!state.started || state.paused || state.gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(160, 240, 320, 100);
    ctx.strokeStyle = "#ffd39e";
    ctx.strokeRect(160.5, 240.5, 319, 99);
    ctx.fillStyle = "#ffe0c8";
    ctx.textAlign = "center";
    ctx.font = "bold 24px Courier New";
    const title = !state.started ? "DONKEY KONG" : state.gameOver ? "GAME OVER" : "PAUSA";
    ctx.fillText(title, 320, 278);
    ctx.font = "14px Courier New";
    const sub = state.gameOver ? "Pulsa R para reiniciar" : "Pulsa una tecla para continuar";
    ctx.fillText(sub, 320, 305);
  }
}

export function drawScene(ctx, world) {
  const frame = Math.floor(performance.now() / 140) % 2;
  drawBackground(ctx);
  drawPlatforms(ctx, world.platforms);
  drawLadders(ctx, world.ladders);
  drawActors(ctx, world.kong, world.princess);
  drawBarrels(ctx, world.barrels);
  drawPlayer(ctx, world.player, frame);
  drawOverlay(ctx, world.state);
}
