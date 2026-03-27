import { CANVAS_W, CANVAS_H, BUBBLE_R, GRID_COLS, GRID_ROWS } from "./constants.js";

function cellPos(c, r) {
  const x = 50 + c * BUBBLE_R * 2 + (r % 2 ? BUBBLE_R : 0);
  const y = 40 + r * (BUBBLE_R * 1.72);
  return { x, y };
}

function drawPixelSprite(ctx, matrix, x, y, pixel, palette, flip = false) {
  for (let r = 0; r < matrix.length; r += 1) {
    const row = matrix[r];
    for (let c = 0; c < row.length; c += 1) {
      const key = row[c];
      if (key === ".") continue;
      const dc = flip ? row.length - 1 - c : c;
      ctx.fillStyle = palette[key] || "#fff";
      ctx.fillRect(Math.round(x + dc * pixel), Math.round(y + r * pixel), pixel, pixel);
    }
  }
}

function drawBubble(ctx, x, y, color, alpha = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, BUBBLE_R - 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(255,255,255,0.3)";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "rgba(255,255,255,0.38)";
  ctx.beginPath();
  ctx.arc(x - 5, y - 6, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.arc(x + 3, y + 4, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

const DRAGON = [
  [
    "....GGGG....",
    "...GYYYYG...",
    "..GYYWWYYG..",
    "..GYYYYYYG..",
    "..GGYYYYGG..",
    "...GYYYYG...",
    "..GGRRRGG...",
    ".GG......GG.",
  ],
  [
    "....GGGG....",
    "...GYYYYG...",
    "..GYYWWYYG..",
    "..GYYYYYYG..",
    "..GGYYYYGG..",
    "...GYYYYG...",
    "..GGRRRGG...",
    ".GG.RRRR.GG.",
  ],
];

export function drawScene(ctx, world) {
  const frame = Math.floor(performance.now() / 160) % 2;

  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, "#202a77");
  grad.addColorStop(1, "#111a4e");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // Stage frame.
  ctx.fillStyle = "#0a1135";
  ctx.fillRect(22, 18, 516, 572);
  ctx.strokeStyle = "#7ea4ff";
  ctx.lineWidth = 3;
  ctx.strokeRect(23.5, 19.5, 513, 569);

  // Decorative side columns.
  ctx.fillStyle = "#2b4da4";
  ctx.fillRect(26, 24, 20, 560);
  ctx.fillRect(514, 24, 20, 560);
  ctx.fillStyle = "#b9c9ff";
  for (let y = 32; y < 576; y += 26) {
    ctx.fillRect(30, y, 12, 6);
    ctx.fillRect(518, y, 12, 6);
  }

  for (let r = 0; r < GRID_ROWS; r += 1) {
    const y = 40 + r * (BUBBLE_R * 1.72);
    ctx.fillStyle = r % 2 ? "rgba(255,255,255,0.02)" : "rgba(255,255,255,0.04)";
    ctx.fillRect(35, y - 14, 490, 26);
  }

  for (let r = 0; r < GRID_ROWS; r += 1) {
    for (let c = 0; c < GRID_COLS; c += 1) {
      const cell = world.grid[r][c];
      if (!cell) continue;
      const p = cellPos(c, r);
      drawBubble(ctx, p.x, p.y, cell);
    }
  }

  if (world.shot) drawBubble(ctx, world.shot.x, world.shot.y, world.shot.color);

  const shooterX = CANVAS_W / 2;
  const shooterY = CANVAS_H - 42;
  const tipX = shooterX + Math.cos(world.angle) * 38;
  const tipY = shooterY + Math.sin(world.angle) * 38;

  ctx.strokeStyle = "#f6e4c8";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(shooterX, shooterY);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  drawBubble(ctx, shooterX - 34, shooterY + 8, world.nextColor, 0.55);
  drawBubble(ctx, shooterX, shooterY, world.currentColor);

  drawPixelSprite(ctx, DRAGON[frame], shooterX - 24, shooterY + 14, 4, {
    G: "#65e88d",
    Y: "#71d0ff",
    W: "#ebfff2",
    R: "#ffd86a",
  });

  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fillRect(36, 32, 488, 4);

  if (!world.state.started || world.state.gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(130, 260, 300, 96);
    ctx.strokeStyle = world.state.gameOver ? "#ff8c73" : "#ffca96";
    ctx.strokeRect(130.5, 260.5, 299, 95);
    ctx.fillStyle = "#ffe0c8";
    ctx.textAlign = "center";
    ctx.font = "bold 24px Courier New";
    ctx.fillText(world.state.gameOver ? "GAME OVER" : "PUZZLE BOBBLE", 280, 298);
    ctx.font = "14px Courier New";
    ctx.fillText(world.state.gameOver ? "Pulsa R para reiniciar" : "Pulsa SPACE para iniciar", 280, 325);
  }
}
