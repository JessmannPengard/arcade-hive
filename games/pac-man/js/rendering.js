import { TILE_SIZE, CANVAS_W, CANVAS_H } from "./constants.js";

function isWall(maze, x, y) {
  if (y < 0 || y >= maze.length || x < 0 || x >= maze[0].length) return false;
  return maze[y][x] === "#";
}

function drawBackground(ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, "#070a14");
  grad.addColorStop(1, "#020409");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
}

function drawMaze(ctx, maze) {
  const wallFill = "#03050a";
  const wallGlow = "#2f6fff";

  for (let y = 0; y < maze.length; y += 1) {
    for (let x = 0; x < maze[y].length; x += 1) {
      const cell = maze[y][x];
      const px = x * TILE_SIZE;
      const py = y * TILE_SIZE;

      if (cell === "#") {
        ctx.fillStyle = wallFill;
        ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

        // Draw outer neon edges only when neighbor is not wall.
        ctx.strokeStyle = wallGlow;
        ctx.lineWidth = 3;

        if (!isWall(maze, x, y - 1)) {
          ctx.beginPath();
          ctx.moveTo(px + 2, py + 2);
          ctx.lineTo(px + TILE_SIZE - 2, py + 2);
          ctx.stroke();
        }
        if (!isWall(maze, x + 1, y)) {
          ctx.beginPath();
          ctx.moveTo(px + TILE_SIZE - 2, py + 2);
          ctx.lineTo(px + TILE_SIZE - 2, py + TILE_SIZE - 2);
          ctx.stroke();
        }
        if (!isWall(maze, x, y + 1)) {
          ctx.beginPath();
          ctx.moveTo(px + 2, py + TILE_SIZE - 2);
          ctx.lineTo(px + TILE_SIZE - 2, py + TILE_SIZE - 2);
          ctx.stroke();
        }
        if (!isWall(maze, x - 1, y)) {
          ctx.beginPath();
          ctx.moveTo(px + 2, py + 2);
          ctx.lineTo(px + 2, py + TILE_SIZE - 2);
          ctx.stroke();
        }
      }

      if (cell === "=") {
        ctx.fillStyle = "#ff9fd3";
        ctx.fillRect(px, py + TILE_SIZE / 2 - 2, TILE_SIZE, 4);
      }
    }
  }
}

function drawPellets(ctx, pellets, powerPellets, pulse) {
  ctx.fillStyle = "#ffd6a0";
  for (const p of pellets) {
    const [tx, ty] = p.split(",").map((n) => Number.parseInt(n, 10));
    ctx.fillRect(tx * TILE_SIZE + TILE_SIZE / 2 - 1, ty * TILE_SIZE + TILE_SIZE / 2 - 1, 3, 3);
  }

  const radius = 4 + Math.sin(pulse * 0.15) * 1.3;
  ctx.fillStyle = "#ffffff";
  for (const p of powerPellets) {
    const [tx, ty] = p.split(",").map((n) => Number.parseInt(n, 10));
    ctx.beginPath();
    ctx.arc(tx * TILE_SIZE + TILE_SIZE / 2, ty * TILE_SIZE + TILE_SIZE / 2, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPacman(ctx, pacman, pulse) {
  const mouth = 0.12 + (Math.sin(pulse * 0.28) + 1) * 0.2;
  let angle = 0;
  if (pacman.dir.x === 1) angle = 0;
  else if (pacman.dir.x === -1) angle = Math.PI;
  else if (pacman.dir.y === -1) angle = -Math.PI / 2;
  else if (pacman.dir.y === 1) angle = Math.PI / 2;

  ctx.fillStyle = "#ffd531";
  ctx.beginPath();
  ctx.moveTo(pacman.x, pacman.y);
  ctx.arc(pacman.x, pacman.y, pacman.r, angle + mouth, angle + Math.PI * 2 - mouth);
  ctx.closePath();
  ctx.fill();
}

function drawGhost(ctx, ghost, pulse) {
  const frightened = ghost.mode === "frightened";
  const eyes = ghost.mode === "eyes";
  const bodyColor = eyes ? "#13203d" : frightened ? (Math.sin(pulse * 0.35) > 0 ? "#315eff" : "#f4f4ff") : ghost.color;

  const r = ghost.r;
  const footPhase = Math.floor(pulse / 10) % 2;

  ctx.fillStyle = bodyColor;
  ctx.beginPath();
  ctx.arc(ghost.x, ghost.y - 1, r, Math.PI, Math.PI * 2);
  ctx.lineTo(ghost.x + r, ghost.y + r);
  for (let i = 0; i < 4; i += 1) {
    const waveX = ghost.x + r - i * (r / 2);
    const waveY = ghost.y + r + ((i + footPhase) % 2 === 0 ? 2 : -2);
    ctx.lineTo(waveX, waveY);
  }
  ctx.lineTo(ghost.x - r, ghost.y + r);
  ctx.closePath();
  ctx.fill();

  const eyeBase = eyes ? "#7ecbff" : "#fff";
  ctx.fillStyle = eyeBase;
  ctx.beginPath();
  ctx.arc(ghost.x - 4, ghost.y - 2, 3, 0, Math.PI * 2);
  ctx.arc(ghost.x + 4, ghost.y - 2, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#1f2f59";
  ctx.beginPath();
  ctx.arc(ghost.x - 4 + ghost.dir.x * 1.2, ghost.y - 2 + ghost.dir.y * 1.2, 1.5, 0, Math.PI * 2);
  ctx.arc(ghost.x + 4 + ghost.dir.x * 1.2, ghost.y - 2 + ghost.dir.y * 1.2, 1.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawTextOverlay(ctx, state) {
  if (!state.started) {
    ctx.fillStyle = "rgba(4,9,18,0.64)";
    ctx.fillRect(100, 250, 360, 110);
    ctx.strokeStyle = "#ffca96";
    ctx.strokeRect(100.5, 250.5, 359, 109);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe0c8";
    ctx.font = "bold 26px Courier New";
    ctx.fillText("PAC-MAN", 280, 290);
    ctx.font = "15px Courier New";
    ctx.fillText("Pulsa una direccion para iniciar", 280, 320);
  }

  if (state.paused && !state.gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(205, 286, 150, 48);
    ctx.strokeStyle = "#ffca96";
    ctx.strokeRect(205.5, 286.5, 149, 47);
    ctx.fillStyle = "#ffe0c8";
    ctx.textAlign = "center";
    ctx.font = "bold 20px Courier New";
    ctx.fillText("PAUSA", 280, 316);
  }

  if (state.gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.65)";
    ctx.fillRect(120, 248, 320, 120);
    ctx.strokeStyle = "#ff8c73";
    ctx.strokeRect(120.5, 248.5, 319, 119);
    ctx.fillStyle = "#ffd8c2";
    ctx.textAlign = "center";
    ctx.font = "bold 24px Courier New";
    ctx.fillText("GAME OVER", 280, 292);
    ctx.font = "15px Courier New";
    ctx.fillText("Pulsa R para reiniciar", 280, 323);
  }
}

export function drawScene(ctx, world) {
  drawBackground(ctx);
  drawMaze(ctx, world.maze);
  drawPellets(ctx, world.pellets, world.powerPellets, world.frame);
  drawPacman(ctx, world.pacman, world.frame);
  for (const ghost of world.ghosts) drawGhost(ctx, ghost, world.frame);
  drawTextOverlay(ctx, world.state);
}
