import { BOARD_W, BOARD_H, CELL, CANVAS_W, CANVAS_H, COLORS, SHAPES } from "./constants.js";

const FIELD_X = 30;
const FIELD_Y = 30;
const FIELD_W = BOARD_W * CELL;
const FIELD_H = BOARD_H * CELL;

const PREVIEW_X = FIELD_X + FIELD_W + 36;
const PREVIEW_Y = 54;

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

function drawCell(ctx, x, y, color, alpha = 1) {
  const px = FIELD_X + x * CELL;
  const py = FIELD_Y + y * CELL;
  const size = CELL - 1;

  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(px, py, size, size);

  ctx.fillStyle = shade(color, 52);
  ctx.fillRect(px + 2, py + 2, size - 5, 4);

  ctx.fillStyle = shade(color, -60);
  ctx.fillRect(px + 2, py + size - 5, size - 5, 3);

  ctx.fillStyle = "rgba(255,255,255,0.16)";
  ctx.fillRect(px + 5, py + 7, 4, 4);

  ctx.strokeStyle = "rgba(0,0,0,0.35)";
  ctx.strokeRect(px + 0.5, py + 0.5, size - 1, size - 1);
  ctx.globalAlpha = 1;
}

function drawBackground(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, "#111426");
  grad.addColorStop(1, "#070911");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  // NES-like motif tiles.
  ctx.fillStyle = "rgba(170,170,190,0.08)";
  for (let y = 0; y < CANVAS_H; y += 28) {
    for (let x = 0; x < CANVAS_W; x += 28) {
      if ((x + y) % 56 === 0) ctx.fillRect(x + 6, y + 6, 6, 6);
    }
  }
}

function drawBoardFrame(ctx) {
  ctx.fillStyle = "#0a1020";
  ctx.fillRect(FIELD_X - 8, FIELD_Y - 8, FIELD_W + 16, FIELD_H + 16);
  ctx.strokeStyle = COLORS.FRAME;
  ctx.lineWidth = 2;
  ctx.strokeRect(FIELD_X - 8, FIELD_Y - 8, FIELD_W + 16, FIELD_H + 16);

  ctx.strokeStyle = COLORS.GRID;
  for (let x = 0; x <= BOARD_W; x += 1) {
    const px = FIELD_X + x * CELL;
    ctx.beginPath();
    ctx.moveTo(px, FIELD_Y);
    ctx.lineTo(px, FIELD_Y + FIELD_H);
    ctx.stroke();
  }
  for (let y = 0; y <= BOARD_H; y += 1) {
    const py = FIELD_Y + y * CELL;
    ctx.beginPath();
    ctx.moveTo(FIELD_X, py);
    ctx.lineTo(FIELD_X + FIELD_W, py);
    ctx.stroke();
  }
}

function drawLockedBoard(ctx, board) {
  for (let y = 0; y < BOARD_H; y += 1) {
    for (let x = 0; x < BOARD_W; x += 1) {
      const cell = board[y][x];
      if (!cell) continue;
      drawCell(ctx, x, y, COLORS[cell] || "#fff");
    }
  }
}

function drawPieceAt(ctx, piece, alpha = 1) {
  const shape = SHAPES[piece.type][piece.rot];
  for (const [cx, cy] of shape) {
    const x = piece.x + cx;
    const y = piece.y + cy;
    if (y < 0) continue;
    drawCell(ctx, x, y, COLORS[piece.type], alpha);
  }
}

function drawGhostPiece(ctx, ghostPiece) {
  const shape = SHAPES[ghostPiece.type][ghostPiece.rot];
  for (const [cx, cy] of shape) {
    const x = ghostPiece.x + cx;
    const y = ghostPiece.y + cy;
    if (y < 0) continue;
    drawCell(ctx, x, y, COLORS.GHOST, 1);
  }
}

function drawMiniTetromino(ctx, type, boxX, boxY) {
  const shape = SHAPES[type][0];
  for (const [cx, cy] of shape) {
    const px = boxX + 28 + cx * 24;
    const py = boxY + 30 + cy * 24;
    const color = COLORS[type];
    ctx.fillStyle = color;
    ctx.fillRect(px, py, 22, 22);
    ctx.fillStyle = shade(color, 42);
    ctx.fillRect(px + 2, py + 2, 17, 4);
    ctx.fillStyle = shade(color, -52);
    ctx.fillRect(px + 2, py + 17, 17, 3);
    ctx.strokeStyle = "rgba(0,0,0,0.35)";
    ctx.strokeRect(px + 0.5, py + 0.5, 21, 21);
  }
}

function drawPreview(ctx, nextType, holdType) {
  ctx.fillStyle = "#f6d7be";
  ctx.font = "bold 18px Courier New";
  ctx.textAlign = "left";
  ctx.fillText("NEXT", PREVIEW_X, PREVIEW_Y - 14);

  ctx.fillStyle = "#0a1020";
  ctx.fillRect(PREVIEW_X, PREVIEW_Y, 210, 160);
  ctx.strokeStyle = COLORS.FRAME;
  ctx.strokeRect(PREVIEW_X + 0.5, PREVIEW_Y + 0.5, 209, 159);
  drawMiniTetromino(ctx, nextType, PREVIEW_X, PREVIEW_Y);

  ctx.fillStyle = "#f6d7be";
  ctx.fillText("HOLD", PREVIEW_X, PREVIEW_Y + 190);

  ctx.fillStyle = "#0a1020";
  ctx.fillRect(PREVIEW_X, PREVIEW_Y + 205, 210, 160);
  ctx.strokeStyle = COLORS.FRAME;
  ctx.strokeRect(PREVIEW_X + 0.5, PREVIEW_Y + 205.5, 209, 159);

  if (holdType) drawMiniTetromino(ctx, holdType, PREVIEW_X, PREVIEW_Y + 205);
}

function drawOverlay(ctx, state) {
  if (!state.started || state.paused || state.gameOver) {
    ctx.fillStyle = "rgba(4,9,18,0.65)";
    ctx.fillRect(120, 250, 280, 118);
    ctx.strokeStyle = state.gameOver ? "#ff8c73" : "#ffca96";
    ctx.strokeRect(120.5, 250.5, 279, 117);
    ctx.fillStyle = "#ffe0c8";
    ctx.textAlign = "center";
    ctx.font = "bold 26px Courier New";
    const title = !state.started ? "TETRIS" : state.gameOver ? "GAME OVER" : "PAUSA";
    ctx.fillText(title, 260, 293);
    ctx.font = "14px Courier New";
    const sub = state.gameOver ? "Pulsa R para reiniciar" : "Pulsa una tecla para continuar";
    ctx.fillText(sub, 260, 323);
  }
}

export function drawScene(ctx, world) {
  drawBackground(ctx);
  drawBoardFrame(ctx);
  drawLockedBoard(ctx, world.board);
  if (world.ghostPiece) drawGhostPiece(ctx, world.ghostPiece);
  if (world.active) drawPieceAt(ctx, world.active, 1);
  drawPreview(ctx, world.nextType, world.holdType);
  drawOverlay(ctx, world.state);
}
