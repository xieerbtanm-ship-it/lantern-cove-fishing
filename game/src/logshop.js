// Everything that is not water: the HUD counting the catch and the day's
// worth, spot buttons, the catch log, the gear shop, the catch card, the
// title and day-end panels, and the power / tension meters. Panels stay at
// the edges so the interface never covers the water it is about.

import { W, H } from './cove.js';
import { SPOTS, PHASES, drawFish, speciesById } from './species.js';
import { GEAR, CASTS_PER_DAY } from './mechanics.js';

// Clickable rects rebuilt every frame; main.js hit-tests mouse clicks here.
export const buttons = [];
function button(id, x, y, w, h) { buttons.push({ id, x, y, w, h }); }
export function hitButton(x, y) {
  for (let i = buttons.length - 1; i >= 0; i--) {
    const b = buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

const INK = '#f4ecd9';
const DIM = '#c9bfa5';
const GOLD = '#ffce6b';

function panel(ctx, x, y, w, h, r = 16) {
  ctx.fillStyle = 'rgba(18,22,42,0.88)';
  ctx.strokeStyle = 'rgba(255,206,107,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill(); ctx.stroke();
}

function text(ctx, str, x, y, size, colour = INK, align = 'left', weight = 600) {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function dayTotal(log) { return log.reduce((sum, c) => sum + c.coins, 0); }

export function drawHud(ctx, g) {
  buttons.length = 0;
  panel(ctx, 14, 12, W - 28, 58, 14);
  const phase = PHASES[g.phaseIndex];
  text(ctx, '🏮 Lantern Cove', 34, 42, 25, GOLD, 'left', 800);
  text(ctx, `🪙 ${g.coins}`, 322, 42, 23);
  text(ctx, `🐟 Caught: ${g.log.length}`, 452, 42, 23);
  text(ctx, `Day's catch worth ${dayTotal(g.log)} 🪙`, 648, 42, 23, GOLD);
  text(ctx, `${phase.name} ${phase.clock}`, 982, 42, 21, DIM);
  text(ctx, `🎣 ${g.castsLeft} casts left`, 1246, 42, 21, g.castsLeft <= 4 ? '#ff9d8a' : INK, 'right');
}

export function drawSpotBar(ctx, g) {
  // Spot choice, bottom left, clear of the water's centre.
  SPOTS.forEach((spot, i) => {
    const x = 16 + i * 196, y = H - 62, w = 186, h = 48;
    const active = g.spotId === spot.id;
    ctx.fillStyle = active ? 'rgba(255,170,60,0.92)' : 'rgba(18,22,42,0.82)';
    ctx.strokeStyle = active ? '#ffe2a8' : 'rgba(255,206,107,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
    text(ctx, `${spot.key} · ${spot.name}`, x + w / 2, y + h / 2, 19, active ? '#33200c' : INK, 'center', 750);
    button('spot:' + spot.id, x, y, w, h);
  });
  const tools = [
    ['log', '📖 Log (L)'], ['shop', '🛒 Shop (B)'], ['wait', '⏳ Wait for light (T)'],
  ];
  tools.forEach(([id, label], i) => {
    const x = W - 16 - (tools.length - i) * 196, y = H - 62, w = 186, h = 48;
    ctx.fillStyle = 'rgba(18,22,42,0.82)';
    ctx.strokeStyle = 'rgba(255,206,107,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill(); ctx.stroke();
    text(ctx, label, x + w / 2, y + h / 2, 18, INK, 'center', 700);
    button(id, x, y, w, h);
  });
}

export function drawPrompt(ctx, str, sub = '') {
  if (!str) return;
  const w = Math.max(430, str.length * 13.5);
  panel(ctx, W / 2 - w / 2, 82, w, sub ? 74 : 50, 14);
  text(ctx, str, W / 2, sub ? 106 : 107, 24, GOLD, 'center', 800);
  if (sub) text(ctx, sub, W / 2, 136, 17, DIM, 'center', 550);
}

export function drawPowerMeter(ctx, power, rodTier) {
  const x = 470, y = 596, w = 430, h = 30;
  panel(ctx, x - 14, y - 40, w + 28, 92, 14);
  text(ctx, 'CAST POWER — release to let fly!', x + w / 2, y - 18, 19, GOLD, 'center', 800);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#57b06a'); grad.addColorStop(0.62, '#ffce6b'); grad.addColorStop(1, '#e4572e');
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill();
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(x, y, Math.max(12, w * power), h, 9); ctx.fill();
  // The sweet-ring band on the meter, widened by a better rod's steadiness.
  const band = 0.16 / GEAR.rod[rodTier].steady * 0.62;
  ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
  ctx.strokeRect(x + w * (0.62 - band / 2), y - 3, w * band, h + 6);
  text(ctx, '★', x + w * 0.62, y + h / 2 + 1, 20, '#ffffff', 'center', 900);
}

export function drawTensionBar(ctx, fight, lineTier) {
  const x = 400, y = 592, w = 560, h = 34;
  const safeHi = GEAR.line[lineTier].safeHi;
  panel(ctx, x - 16, y - 46, w + 32, 104, 14);
  const moodLabel = fight.mood === 'run' ? '⚠ IT RUNS — ease off!' :
    fight.mood === 'tire' ? 'It tires — reel now!' : 'Steady… hold to reel, release to ease';
  text(ctx, moodLabel, x + w / 2, y - 24, 21, fight.mood === 'run' ? '#ff9d8a' : GOLD, 'center', 800);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill();
  // Safe band, danger zone, then the needle.
  ctx.fillStyle = 'rgba(87,176,106,0.75)';
  ctx.fillRect(x + w * 0.12, y, w * (safeHi - 0.12), h);
  ctx.fillStyle = 'rgba(228,60,46,0.8)';
  ctx.fillRect(x + w * safeHi, y, w * (1 - safeHi), h);
  ctx.fillStyle = 'rgba(120,170,230,0.7)';
  ctx.fillRect(x, y, w * 0.12, h);
  const nx = x + w * Math.min(1, fight.tension);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(nx, y - 8); ctx.lineTo(nx - 9, y - 22); ctx.lineTo(nx + 9, y - 22);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(nx - 2.5, y - 4, 5, h + 8);
  text(ctx, 'slack', x + w * 0.06, y + h + 16, 15, DIM, 'center');
  text(ctx, 'LINE TENSION', x + w / 2, y + h + 16, 16, INK, 'center', 800);
  text(ctx, 'SNAP!', x + w * (safeHi + (1 - safeHi) / 2), y + h + 16, 15, '#ff9d8a', 'center', 800);
  // Distance + stamina readouts beside the bar.
  text(ctx, `${Math.max(0, fight.distance).toFixed(1)} m`, x + w + 58, y + 4, 24, GOLD, 'left', 800);
  text(ctx, 'to dock', x + w + 58, y + 30, 15, DIM, 'left');
}

export function drawCatchCard(ctx, caught, t) {
  const s = speciesById(caught.speciesId);
  const w = 560, h = 356, x = W / 2 - w / 2, y = 138;
  panel(ctx, x, y, w, h, 20);
  text(ctx, '🎣 CAUGHT!', W / 2, y + 42, 34, GOLD, 'center', 900);
  ctx.save();
  ctx.translate(W / 2, y + 146);
  ctx.rotate(Math.sin(t * 6) * 0.05);
  drawFish(ctx, s, 272, Math.sin(t * 9) * 0.7);
  ctx.restore();
  text(ctx, caught.name, W / 2, y + 244, 32, INK, 'center', 850);
  text(ctx, '★'.repeat(caught.rarity) + '☆'.repeat(5 - caught.rarity), W / 2, y + 278, 22, GOLD, 'center');
  text(ctx, `${caught.kg.toFixed(2)} kg · ${caught.cm} cm · worth ${caught.coins} 🪙`, W / 2, y + 314, 23, DIM, 'center', 700);
}

export function drawLogShop(ctx, g) {
  const x = 150, y = 92, w = 980, h = 520;
  panel(ctx, x, y, w, h, 20);
  text(ctx, '📖 Catch Log', x + 36, y + 42, 30, GOLD, 'left', 850);
  text(ctx, `🛒 Gear Shop · 🪙 ${g.coins}`, x + 520, y + 42, 30, GOLD, 'left', 850);
  ctx.strokeStyle = 'rgba(255,206,107,0.35)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 490, y + 74); ctx.lineTo(x + 490, y + h - 64); ctx.stroke();

  // Log rows, newest first, each with a little portrait of the species.
  if (g.log.length === 0) text(ctx, 'Nothing yet — the cove is waiting.', x + 36, y + 110, 20, DIM);
  g.log.slice(-9).reverse().forEach((c, i) => {
    const ry = y + 96 + i * 42;
    ctx.save();
    ctx.translate(x + 62, ry);
    drawFish(ctx, speciesById(c.speciesId), 74, 0);
    ctx.restore();
    text(ctx, c.name, x + 116, ry, 20, INK, 'left', 700);
    text(ctx, `${c.kg.toFixed(2)} kg`, x + 392, ry, 19, DIM, 'right');
    text(ctx, `${c.coins} 🪙`, x + 466, ry, 20, GOLD, 'right', 800);
  });
  text(ctx, `Day's catch: ${g.log.length} fish worth ${dayTotal(g.log)} 🪙`, x + 36, y + h - 34, 22, GOLD, 'left', 850);

  // Shop rows: current gear, next tier, price, what it changes.
  const rows = [
    ['rod', '🎣 Rod — reach + steady power', 'farther casts, calmer meter'],
    ['bait', '🪱 Bait — bite rate + hook window', 'sooner bites, rarer fish'],
    ['line', '🧵 Line — tension tolerance', 'wider safe band, fewer snaps'],
  ];
  rows.forEach(([kind, label, blurb], i) => {
    const ry = y + 104 + i * 118;
    const tier = g.gear[kind];
    const cur = GEAR[kind][tier];
    const next = GEAR[kind][tier + 1];
    text(ctx, label, x + 520, ry, 20, INK, 'left', 800);
    text(ctx, `Now: ${cur.name} (tier ${tier + 1}/3)`, x + 520, ry + 30, 18, DIM);
    text(ctx, blurb, x + 520, ry + 56, 16, DIM);
    if (next) {
      const afford = g.coins >= next.price;
      const bx = x + 520, by = ry + 64, bw = 420, bh = 38;
      ctx.fillStyle = afford ? 'rgba(255,170,60,0.92)' : 'rgba(90,90,110,0.6)';
      ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 10); ctx.fill();
      text(ctx, `Buy ${next.name} — ${next.price} 🪙`, bx + bw / 2, by + bh / 2, 19, afford ? '#33200c' : '#b8b4a8', 'center', 800);
      button('buy:' + kind, bx, by, bw, bh);
    } else {
      text(ctx, '✦ Best gear owned', x + 520, ry + 88, 19, GOLD, 'left', 800);
    }
  });
  text(ctx, 'L / B / Esc closes · every landed fish pays coins', x + 940, y + h - 34, 16, DIM, 'right');
  button('close-panel', x + w - 58, y + 16, 42, 42);
  text(ctx, '✕', x + w - 37, y + 38, 24, INK, 'center', 800);
}

export function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(10,14,32,0.42)';
  ctx.fillRect(0, 0, W, H);
  const w = 760, h = 470, x = W / 2 - w / 2, y = 104;
  panel(ctx, x, y, w, h, 24);
  text(ctx, '🏮 LANTERN COVE 🏮', W / 2, y + 64, 54, GOLD, 'center', 900);
  text(ctx, 'One day of fishing under the paper lanterns', W / 2, y + 112, 22, DIM, 'center', 600);
  const lines = [
    '🎣  Hold SPACE (or mouse) to charge the cast, release to let fly.',
    '★  Land in the sweet ring for rarer fish. Spots 1 · 2 · 3, light changes all day.',
    '❗  Nibbles tease — strike only when the bobber plunges!',
    '🧵  Reel by holding, ease off when it runs. Mash and the line snaps.',
    '🛒  Sell the day in the log, spend coins on rod, bait and line (L / B).',
    `🌅  ${CASTS_PER_DAY} casts from dawn to night. What will the day be worth?`,
  ];
  lines.forEach((line, i) => text(ctx, line, x + 58, y + 168 + i * 40, 20.5, INK, 'left', 600));
  const bx = W / 2 - 170, by = y + h - 78, bw = 340, bh = 56;
  ctx.fillStyle = 'rgba(255,170,60,0.95)';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill();
  text(ctx, '▶  Start fishing', W / 2, by + bh / 2, 26, '#33200c', 'center', 900);
  button('start', bx, by, bw, bh);
}

export function drawDayEnd(ctx, g) {
  ctx.fillStyle = 'rgba(10,14,32,0.5)';
  ctx.fillRect(0, 0, W, H);
  const w = 680, h = 460, x = W / 2 - w / 2, y = 118;
  panel(ctx, x, y, w, h, 24);
  text(ctx, '🌙 The lanterns dim — day done', W / 2, y + 56, 36, GOLD, 'center', 900);
  const best = g.log.reduce((a, c) => (c.coins > (a?.coins ?? -1) ? c : a), null);
  text(ctx, `🐟 ${g.log.length} fish caught`, W / 2, y + 124, 27, INK, 'center', 750);
  text(ctx, `Day's catch worth ${dayTotal(g.log)} 🪙`, W / 2, y + 168, 30, GOLD, 'center', 900);
  if (best) {
    ctx.save(); ctx.translate(W / 2, y + 238); drawFish(ctx, speciesById(best.speciesId), 250, 0.3); ctx.restore();
    text(ctx, `Best fish: ${best.name} · ${best.kg.toFixed(2)} kg · ${best.coins} 🪙`, W / 2, y + 302, 22, INK, 'center', 700);
  } else {
    text(ctx, 'The cove keeps its secrets tonight.', W / 2, y + 240, 22, DIM, 'center');
  }
  text(ctx, `Coins in purse: ${g.coins} 🪙 · gear carries to tomorrow`, W / 2, y + 344, 20, DIM, 'center');
  const bx = W / 2 - 190, by = y + h - 76, bw = 380, bh = 54;
  ctx.fillStyle = 'rgba(255,170,60,0.95)';
  ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 14); ctx.fill();
  text(ctx, '🌅  Fish another day (R)', W / 2, by + bh / 2, 24, '#33200c', 'center', 900);
  button('restart', bx, by, bw, bh);
}
