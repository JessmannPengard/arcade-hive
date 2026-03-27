import { CANVAS_W, CANVAS_H } from "./constants.js";

function drawBackground(ctx, frame) {
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  grad.addColorStop(0, "#060d1f");
  grad.addColorStop(1, "#02050c");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.fillStyle = "rgba(255,255,255,0.08)";
  for (let y = 12; y < CANVAS_H; y += 24) {
    const wobble = Math.sin((frame + y) * 0.02) * 2;
    ctx.fillRect(CANVAS_W / 2 - 2 + wobble, y, 4, 10);
  }

  ctx.fillStyle = "rgba(0,0,0,0.14)";
  for (let y = 0; y < CANVAS_H; y += 4) ctx.fillRect(0, y, CANVAS_W, 1);
}

function drawPaddle(ctx, paddle, color) {
  ctx.fillStyle = color;
  ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);
  ctx.fillStyle = "rgba(255,255,255,0.25)";
  ctx.fillRect(paddle.x + 2, paddle.y + 2, paddle.w - 4, 3);
}

function drawBall(ctx, ball) {
  ctx.fillStyle = "#f2f5ff";
  ctx.fillRect(ball.x, ball.y, ball.w, ball.h);
  ctx.fillStyle = "rgba(255,255,255,0.35)";
  ctx.fillRect(ball.x + 2, ball.y + 2, ball.w - 4, 2);
}

function drawOverlay(ctx, state) {
  if (!state.started || state.paused || state.gameOver) {
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fillRect(180, 232, 440, 130);
    ctx.strokeStyle = "#ffc79d";
    ctx.strokeRect(180.5, 232.5, 439, 129);
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffe2c8";
    ctx.font = "bold 34px Courier New";
    const title = !state.started ? "PONG" : state.gameOver ? "PARTIDA TERMINADA" : "PAUSA";
    ctx.fillText(title, 400, 286);
    ctx.font = "16px Courier New";
    const sub = state.gameOver ? "Pulsa R para reiniciar" : "Pulsa una tecla para continuar";
    ctx.fillText(sub, 400, 320);
  }
}

export function drawScene(ctx, world) {
  drawBackground(ctx, world.frame);
  drawPaddle(ctx, world.player, "#8dff7b");
  drawPaddle(ctx, world.cpu, "#7dd3ff");
  drawBall(ctx, world.ball);
  drawOverlay(ctx, world.state);
}
