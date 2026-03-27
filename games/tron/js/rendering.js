import { CANVAS_W, CANVAS_H, CELL } from "./constants.js";

function drawBackground(ctx, frame) {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, "#040916");
  grad.addColorStop(1, "#02040a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.strokeStyle = "rgba(70,120,255,0.08)";
  for (let x = 0; x <= CANVAS_W; x += CELL) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, CANVAS_H);
    ctx.stroke();
  }
  for (let y = 0; y <= CANVAS_H; y += CELL) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(CANVAS_W, y + 0.5);
    ctx.stroke();
  }

  ctx.fillStyle = "rgba(0,0,0,0.14)";
  for (let y = 0; y < CANVAS_H; y += 4) ctx.fillRect(0, y, CANVAS_W, 1);

  const pulse = 0.1 + (Math.sin(frame * 0.04) + 1) * 0.08;
  ctx.strokeStyle = `rgba(120,220,255,${pulse})`;
  ctx.strokeRect(1.5, 1.5, CANVAS_W - 3, CANVAS_H - 3);
}

function drawTrail(ctx, points, color) {
  ctx.fillStyle = color;
  for (const p of points) {
    ctx.fillRect(p.x * CELL + 2, p.y * CELL + 2, CELL - 4, CELL - 4);
  }
}

function drawBike(ctx, bike, color) {
  ctx.fillStyle = color;
  ctx.fillRect(bike.x * CELL + 1, bike.y * CELL + 1, CELL - 2, CELL - 2);
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.fillRect(bike.x * CELL + 3, bike.y * CELL + 3, CELL - 8, 3);
}

function drawOverlay(ctx, state) {
  if (!state.started || state.paused || state.gameOver || state.roundOver) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(165, 230, 470, 140);
    ctx.strokeStyle = "#a9dcff";
    ctx.strokeRect(165.5, 230.5, 469, 139);
    ctx.textAlign = "center";
    ctx.fillStyle = "#d9f0ff";
    ctx.font = "bold 32px Courier New";
    let title = "TRON";
    if (state.gameOver) title = state.winner === "player" ? "VICTORIA" : "DERROTA";
    else if (state.paused) title = "PAUSA";
    else if (state.roundOver) title = "SIGUIENTE RONDA";
    ctx.fillText(title, 400, 285);
    ctx.font = "16px Courier New";
    const sub = state.gameOver ? "Pulsa R para reiniciar" : "Pulsa una tecla para continuar";
    ctx.fillText(sub, 400, 320);
  }
}

export function drawScene(ctx, world) {
  drawBackground(ctx, world.frame);
  drawTrail(ctx, world.playerTrail, "#70f0ff");
  drawTrail(ctx, world.cpuTrail, "#ff956f");
  drawBike(ctx, world.player, "#8effff");
  drawBike(ctx, world.cpu, "#ffb390");
  drawOverlay(ctx, world.state);
}
