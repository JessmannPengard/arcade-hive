import {
  SPRITE_SCALE,
  UFO_SCALE,
  BUNKER_SCALE,
  COLOR_ARCADE,
  COLOR_BULLET,
  PLAYER_SPRITE,
  ENEMY_SPRITES,
  UFO_SPRITES,
  ENEMY_BULLET_SPRITES,
} from "./constants.js";
import { clamp } from "./utils.js";

function drawPixelSprite(ctx, sprite, x, y, color, scale) {
  ctx.fillStyle = color;
  for (let row = 0; row < sprite.length; row += 1) {
    const line = sprite[row];
    for (let col = 0; col < line.length; col += 1) {
      if (line[col] === "1") {
        ctx.fillRect(
          Math.round(x + col * scale),
          Math.round(y + row * scale),
          scale,
          scale
        );
      }
    }
  }
}

function drawBackground(ctx, canvas, frame) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Starfield.
  for (let i = 0; i < 68; i += 1) {
    const x = (i * 163 + frame * (i % 3 === 0 ? 0.45 : 0.2)) % canvas.width;
    const y = (i * 97 + frame * (i % 2 === 0 ? 0.18 : 0.35)) % canvas.height;
    const alpha = 0.35 + (i % 5) * 0.1;
    ctx.fillStyle = `rgba(199, 216, 255, ${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Ground line.
  ctx.fillStyle = "rgba(124, 255, 107, 0.35)";
  ctx.fillRect(0, canvas.height - 36, canvas.width, 2);

  // CRT scanlines.
  ctx.fillStyle = "rgba(0,0,0,0.12)";
  for (let y = 0; y < canvas.height; y += 4) {
    ctx.fillRect(0, y, canvas.width, 1);
  }
}

function drawPlayer(ctx, player) {
  drawPixelSprite(ctx, PLAYER_SPRITE, player.x, player.y, COLOR_ARCADE, SPRITE_SCALE);
}

function drawEnemies(ctx, enemies, frame) {
  const animFrame = Math.floor(frame / 24) % 2;
  for (const enemy of enemies) {
    const color = enemy.y < 170 ? "#ff7f79" : enemy.y < 230 ? "#8dff7b" : COLOR_ARCADE;
    drawPixelSprite(ctx, ENEMY_SPRITES[enemy.type][animFrame], enemy.x, enemy.y, color, SPRITE_SCALE);
  }
}

function drawUfo(ctx, ufo, frame) {
  if (!ufo.active) return;
  const animFrame = Math.floor(frame / 16) % 2;
  drawPixelSprite(ctx, UFO_SPRITES[animFrame], ufo.x, ufo.y, "#ff4f66", UFO_SCALE);
}

function drawBunkers(ctx, bunkers) {
  for (const bunker of bunkers) {
    for (const key of bunker.cells) {
      const [rowStr, colStr] = key.split(",");
      const row = Number.parseInt(rowStr, 10);
      const col = Number.parseInt(colStr, 10);
      const x = Math.round(bunker.x + col * BUNKER_SCALE);
      const y = Math.round(bunker.y + row * BUNKER_SCALE);
      ctx.fillStyle = COLOR_ARCADE;
      ctx.fillRect(x, y, BUNKER_SCALE, BUNKER_SCALE);
      if ((row + col) % 4 === 0) {
        ctx.fillStyle = "rgba(255,255,255,0.18)";
        ctx.fillRect(x, y, BUNKER_SCALE, 1);
      }
    }
  }
}

function drawBullets(ctx, playerBullets, enemyBullets, frame) {
  ctx.fillStyle = COLOR_BULLET;
  for (const bullet of playerBullets) {
    ctx.fillRect(Math.round(bullet.x), Math.round(bullet.y), bullet.w, bullet.h);
  }

  for (const bullet of enemyBullets) {
    const bulletFrame = ENEMY_BULLET_SPRITES[Math.floor((frame + bullet.y) / 8) % 2];
    drawPixelSprite(ctx, bulletFrame, bullet.x, bullet.y, COLOR_ARCADE, 2);
  }
}

function drawPopups(ctx, popups) {
  ctx.textAlign = "center";
  ctx.font = "bold 18px 'Courier New'";

  for (const popup of popups) {
    const alpha = clamp(popup.life / 52, 0, 1);
    ctx.fillStyle = popup.color ? popup.color : `rgba(255, 253, 144, ${alpha})`;
    ctx.globalAlpha = alpha;
    ctx.fillText(popup.text, popup.x, popup.y);
    ctx.globalAlpha = 1;
  }
}

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPanel(ctx, canvas, title, subtitle, accent) {
  ctx.fillStyle = "rgba(0, 0, 0, 0.58)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const w = 500;
  const h = 230;
  const x = (canvas.width - w) / 2;
  const y = (canvas.height - h) / 2;

  roundedRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = "rgba(10, 18, 33, 0.93)";
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.strokeStyle = accent;
  ctx.stroke();

  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 42px 'Courier New'";
  ctx.fillText(title, canvas.width / 2, y + 84);

  ctx.font = "20px 'Courier New'";
  ctx.fillStyle = "#d6e6ff";
  ctx.fillText(subtitle, canvas.width / 2, y + 138);
}

function drawOverlay(ctx, canvas, state) {
  if (!state.started) {
    drawPanel(ctx, canvas, "SPACE INVADERS", "ENTER o toca la pantalla para empezar", "#46d7ff");
    ctx.font = "17px 'Courier New'";
    ctx.fillStyle = "#9fbcdf";
    ctx.textAlign = "center";
    ctx.fillText("Mover: A/D o flechas | Disparo: Espacio", canvas.width / 2, canvas.height / 2 + 80);
    return;
  }

  if (state.paused) {
    drawPanel(ctx, canvas, "PAUSA", "Pulsa P para continuar", "#f8d66d");
    return;
  }

  if (state.gameOver) {
    drawPanel(ctx, canvas, "GAME OVER", "Pulsa R para reiniciar", "#ff596f");
    return;
  }

  if (state.won) {
    drawPanel(ctx, canvas, "VICTORIA", "Pulsa R para volver a jugar", "#5ef2a8");
  }
}

export function drawScene(ctx, canvas, world) {
  drawBackground(ctx, canvas, world.frame);
  drawUfo(ctx, world.ufo, world.frame);
  drawEnemies(ctx, world.enemies, world.frame);
  drawBunkers(ctx, world.bunkers);
  drawPlayer(ctx, world.player);
  drawBullets(ctx, world.playerBullets, world.enemyBullets, world.frame);
  drawPopups(ctx, world.popups);
  drawOverlay(ctx, canvas, world.state);
}
