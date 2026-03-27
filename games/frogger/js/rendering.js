import { TILE, ROWS, CANVAS_W, CANVAS_H, GOAL_SLOTS } from "./constants.js";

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

const FROG = [
  [
    "..GGGG..",
    ".GWWWWG.",
    "GGGGGGGG",
    "GGDDDDGG",
    "GGGGGGGG",
    ".G.GG.G.",
    "G.G..G.G",
  ],
  [
    "..GGGG..",
    ".GWWWWG.",
    "GGGGGGGG",
    "GGDDDDGG",
    "GGGGGGGG",
    ".GG..GG.",
    "G......G",
  ],
];

const CAR = [
  ".CCCCCCCC.",
  "CCCCCCCCCC",
  "CCWWCCWWCC",
  "CCCCCCCCCC",
  ".C......C.",
];

const TRUCK = [
  ".TTTTTTTTTTTT.",
  "TTTTTTTTTTTTTT",
  "TTWWTTTTWWTTTT",
  "TTTTTTTTTTTTTT",
  ".T...........T.",
];

function drawBackground(ctx) {
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  for (let y = 0; y < ROWS; y += 1) {
    const py = y * TILE;
    if (y === 0) ctx.fillStyle = "#11345b";
    else if (y >= 1 && y <= 4) ctx.fillStyle = "#1d487d";
    else if (y === 5 || y === 13) ctx.fillStyle = "#216e22";
    else ctx.fillStyle = "#2a2a2a";
    ctx.fillRect(0, py, CANVAS_W, TILE);
  }

  // Water currents.
  ctx.fillStyle = "rgba(120,170,230,0.25)";
  for (let y = 1; y <= 4; y += 1) {
    for (let x = 0; x < CANVAS_W; x += 30) {
      const off = y % 2 ? 8 : 0;
      ctx.fillRect(x + off, y * TILE + 10, 16, 2);
      ctx.fillRect(x + 8 + off, y * TILE + 22, 16, 2);
    }
  }

  // Lane separators.
  ctx.fillStyle = "rgba(255,255,255,0.16)";
  for (let y = 6; y <= 10; y += 1) {
    for (let x = 20; x < CANVAS_W; x += 34) {
      ctx.fillRect(x, y * TILE + TILE / 2 - 1, 16, 2);
    }
  }
}

function drawGoals(ctx, homes) {
  for (let i = 0; i < GOAL_SLOTS.length; i += 1) {
    const col = GOAL_SLOTS[i];
    const x = col * TILE;
    const y = 0;
    ctx.fillStyle = homes.has(i) ? "#6eff7f" : "#11243f";
    ctx.fillRect(x + 4, y + 4, TILE - 8, TILE - 8);
    ctx.strokeStyle = homes.has(i) ? "#d6ffdb" : "#406094";
    ctx.strokeRect(x + 4.5, y + 4.5, TILE - 9, TILE - 9);
    if (homes.has(i)) {
      drawPixelSprite(ctx, FROG[0], x + 8, y + 10, 2, { G: "#67ff62", W: "#d9ffd8", D: "#174d15" });
    }
  }
}

function drawVehicle(ctx, car) {
  const px = Math.round(car.x + 2);
  const py = Math.round(car.y + 8);
  const isTruck = car.w > TILE * 1.4;
  if (isTruck) {
    drawPixelSprite(ctx, TRUCK, px, py, 2, { T: car.color, W: "#d9ecff" }, car.speed < 0);
  } else {
    drawPixelSprite(ctx, CAR, px, py, 2, { C: car.color, W: "#d9ecff" }, car.speed < 0);
  }

  ctx.fillStyle = "#0c0c0c";
  ctx.fillRect(px + 4, py + 18, 8, 4);
  ctx.fillRect(px + (isTruck ? 40 : 20), py + 18, 8, 4);
}

function drawLog(ctx, log) {
  const y = Math.round(log.y + 9);
  ctx.fillStyle = "#8c5b31";
  ctx.fillRect(Math.round(log.x), y, Math.round(log.w), TILE - 18);
  ctx.fillStyle = "#b57a43";
  for (let x = Math.round(log.x + 6); x < log.x + log.w - 10; x += 14) {
    ctx.fillRect(x, y + 2, 6, 2);
  }
  ctx.fillStyle = "#5e3a1e";
  ctx.fillRect(Math.round(log.x), y, 2, TILE - 18);
  ctx.fillRect(Math.round(log.x + log.w - 2), y, 2, TILE - 18);
}

function drawFrog(ctx, frog) {
  const frame = Math.floor(performance.now() / 160) % 2;
  drawPixelSprite(ctx, FROG[frame], frog.x + 4, frog.y + 6, 3, {
    G: "#60ef56",
    W: "#d9ffd8",
    D: "#1a5518",
  });
}

export function drawScene(ctx, world) {
  drawBackground(ctx);
  drawGoals(ctx, world.homes);

  for (const log of world.logs) drawLog(ctx, log);
  for (const car of world.cars) drawVehicle(ctx, car);

  drawFrog(ctx, world.frog);

  if (!world.state.started || world.state.paused || world.state.gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.56)";
    ctx.fillRect(130, 230, 300, 96);
    ctx.strokeStyle = "#ffca96";
    ctx.strokeRect(130.5, 230.5, 299, 95);
    ctx.fillStyle = "#ffe0c8";
    ctx.font = "bold 24px Courier New";
    ctx.textAlign = "center";
    const title = !world.state.started ? "FROGGER" : world.state.gameOver ? "GAME OVER" : "PAUSA";
    ctx.fillText(title, 280, 268);
    ctx.font = "14px Courier New";
    const sub = world.state.gameOver ? "Pulsa R para reiniciar" : "Pulsa una tecla para continuar";
    ctx.fillText(sub, 280, 295);
  }
}
