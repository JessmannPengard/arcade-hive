import { BRICK_COLORS } from "./constants.js";

function alphaClamp(value) {
  return Math.max(0, Math.min(1, value));
}

function shade(hex, amount) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amount));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amount));
  return `rgb(${r},${g},${b})`;
}

function drawBackground(ctx, canvas, frame) {
  const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
  grad.addColorStop(0, "#0a1738");
  grad.addColorStop(1, "#02040a");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // CRT scanlines.
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  for (let y = 0; y < canvas.height; y += 4) {
    ctx.fillRect(0, y, canvas.width, 1);
  }

  ctx.fillStyle = "rgba(180,220,255,0.08)";
  for (let i = 0; i < 65; i += 1) {
    const x = (i * 149 + frame * 0.22) % canvas.width;
    const y = (i * 73) % canvas.height;
    ctx.fillRect(x, y, 2, 2);
  }

  // Cabinet inner bezel.
  ctx.strokeStyle = "rgba(102,154,255,0.35)";
  ctx.lineWidth = 2;
  ctx.strokeRect(18.5, 18.5, canvas.width - 37, canvas.height - 37);
}

function drawBricks(ctx, bricks) {
  for (const brick of bricks) {
    const color = BRICK_COLORS[brick.code] || "#ffffff";
    ctx.fillStyle = color;
    ctx.fillRect(brick.x, brick.y, brick.w, brick.h);

    ctx.fillStyle = shade(color, 46);
    ctx.fillRect(brick.x + 1, brick.y + 1, brick.w - 2, 3);
    ctx.fillStyle = shade(color, -52);
    ctx.fillRect(brick.x + 1, brick.y + brick.h - 4, brick.w - 2, 3);
    ctx.strokeStyle = "rgba(0,0,0,0.3)";
    ctx.strokeRect(brick.x + 0.5, brick.y + 0.5, brick.w - 1, brick.h - 1);

    if (brick.code === "S" || brick.code === "G") {
      ctx.strokeStyle = "rgba(255,255,255,0.45)";
      ctx.strokeRect(brick.x + 1.5, brick.y + 1.5, brick.w - 3, brick.h - 3);
      ctx.fillStyle = "rgba(10,10,10,0.45)";
      ctx.font = "bold 11px Courier New";
      ctx.textAlign = "center";
      const label = brick.code === "G" ? "G" : String(Math.max(1, brick.hp));
      ctx.fillText(label, brick.x + brick.w / 2, brick.y + brick.h - 6);
    }
  }
}

function drawPaddle(ctx, paddle) {
  const isLaser = paddle.power.laser > 0;
  ctx.fillStyle = isLaser ? "#ff7f66" : "#d4d8e6";
  ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
  ctx.fillStyle = isLaser ? "#ffc2a8" : "#f4f5fa";
  ctx.fillRect(paddle.x + 2, paddle.y + 2, paddle.w - 4, 3);
  ctx.fillStyle = "rgba(0,0,0,0.28)";
  ctx.fillRect(paddle.x + 2, paddle.y + paddle.h - 4, paddle.w - 4, 3);

  if (isLaser) {
    ctx.fillStyle = "#ff2f1a";
    ctx.fillRect(paddle.x + 10, paddle.y - 7, 8, 7);
    ctx.fillRect(paddle.x + paddle.w - 18, paddle.y - 7, 8, 7);
  }
}

function drawBalls(ctx, balls, paddle) {
  for (const ball of balls) {
    const color = paddle.power.break > 0 || ball.through ? "#ffcc6d" : "#eaf4ff";
    const glow = ctx.createRadialGradient(ball.x - 2, ball.y - 2, 1, ball.x, ball.y, ball.r + 2);
    glow.addColorStop(0, "rgba(255,255,255,0.9)");
    glow.addColorStop(1, "rgba(255,255,255,0)");

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r + 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCapsules(ctx, capsules) {
  for (const c of capsules) {
    ctx.fillStyle = "#121c34";
    ctx.fillRect(c.x, c.y, c.w, c.h);
    ctx.strokeStyle = "#ffba93";
    ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
    ctx.fillStyle = "#ffd8bc";
    ctx.font = "bold 11px Courier New";
    ctx.textAlign = "center";
    ctx.fillText(c.type, c.x + c.w / 2, c.y + 11);
  }
}

function drawLasers(ctx, lasers) {
  ctx.fillStyle = "#ff5f43";
  for (const shot of lasers) {
    ctx.fillRect(shot.x, shot.y, shot.w, shot.h);
    ctx.fillStyle = "#ffd1ba";
    ctx.fillRect(shot.x, shot.y, shot.w, 2);
    ctx.fillStyle = "#ff5f43";
  }
}

function drawParticles(ctx, particles) {
  for (const p of particles) {
    ctx.globalAlpha = alphaClamp(p.life / 28);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function drawOverlay(ctx, canvas, state) {
  if (!state.started) {
    ctx.fillStyle = "rgba(4,9,18,0.65)";
    ctx.fillRect(190, 236, 420, 124);
    ctx.strokeStyle = "#ff7f56";
    ctx.strokeRect(190.5, 236.5, 419, 123);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd8bc";
    ctx.font = "bold 28px Courier New";
    ctx.fillText("ARKANOID", canvas.width / 2, 282);
    ctx.font = "16px Courier New";
    ctx.fillText("Pulsa ESPACIO o toca FIRE para iniciar", canvas.width / 2, 315);
  }

  if (state.levelClearTimer > 0 && !state.gameOver) {
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(10,16,30,0.6)";
    ctx.fillRect(250, 272, 300, 58);
    ctx.strokeStyle = "#ffd390";
    ctx.strokeRect(250.5, 272.5, 299, 57);
    ctx.fillStyle = "#ffe8c8";
    ctx.font = "bold 22px Courier New";
    ctx.fillText("NIVEL COMPLETADO", canvas.width / 2, 307);
  }

  if (state.gameOver) {
    ctx.fillStyle = "rgba(7,8,16,0.72)";
    ctx.fillRect(190, 228, 420, 144);
    ctx.strokeStyle = "#ff6f5c";
    ctx.strokeRect(190.5, 228.5, 419, 143);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffd6c2";
    ctx.font = "bold 26px Courier New";
    ctx.fillText("GAME OVER", canvas.width / 2, 286);
    ctx.font = "16px Courier New";
    ctx.fillText(`Puntuacion final: ${state.score}`, canvas.width / 2, 315);
    ctx.fillText("Pulsa R para reiniciar", canvas.width / 2, 339);
  }

  if (state.paused && !state.gameOver) {
    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(8,10,20,0.6)";
    ctx.fillRect(320, 275, 160, 48);
    ctx.strokeStyle = "#ff9a72";
    ctx.strokeRect(320.5, 275.5, 159, 47);
    ctx.fillStyle = "#ffe0c8";
    ctx.font = "bold 22px Courier New";
    ctx.fillText("PAUSA", canvas.width / 2, 307);
  }
}

export function drawScene(ctx, canvas, world) {
  drawBackground(ctx, canvas, world.frame);
  drawBricks(ctx, world.bricks);
  drawCapsules(ctx, world.capsules);
  drawLasers(ctx, world.lasers);
  drawPaddle(ctx, world.paddle);
  drawBalls(ctx, world.balls, world.paddle);
  drawParticles(ctx, world.particles);
  drawOverlay(ctx, canvas, world.state);
}
