// Painting Lantern Cove: sky and light by time of day, the water, the dock,
// the angler with a bending rod, reeds, lanterns and their reflections.
// Everything is drawn with canvas paths — no image files anywhere.

export const W = 1280;
export const H = 720;
export const HORIZON = 302;
export const DECK_Y = 486;
export const ANGLER_X = 292;

// One palette per phase of the day; the whole cove re-lights as time passes.
export const PALETTES = {
  dawn:  { skyTop: '#7d94c4', skyMid: '#e8b48c', skyLow: '#f7d9ae', sun: '#fff2cf', sunY: 268,
           hillFar: '#5d6f96', hillNear: '#44557a', waterTop: '#8fa8c8', waterLow: '#4d6a94',
           glint: 'rgba(255,230,190,', dark: 0.12, lantern: 0.55 },
  noon:  { skyTop: '#5ea9dd', skyMid: '#9fd2ee', skyLow: '#dff2f7', sun: '#fffbe8', sunY: 92,
           hillFar: '#6f9a8a', hillNear: '#4a7a63', waterTop: '#6db3cf', waterLow: '#2f6d8f',
           glint: 'rgba(255,255,255,', dark: 0, lantern: 0.12 },
  dusk:  { skyTop: '#3b3a6e', skyMid: '#a04e7d', skyLow: '#f59a56', sun: '#ffd9a0', sunY: 282,
           hillFar: '#4a4478', hillNear: '#2f2c55', waterTop: '#7a5a8c', waterLow: '#2c2f5e',
           glint: 'rgba(255,180,110,', dark: 0.28, lantern: 1 },
  night: { skyTop: '#0b1026', skyMid: '#1c2450', skyLow: '#33406e', sun: '#eef2ff', sunY: 104,
           hillFar: '#232c52', hillNear: '#161d3a', waterTop: '#2a3468', waterLow: '#101736',
           glint: 'rgba(190,205,255,', dark: 0.55, lantern: 1 },
};

// Where each spot sits on the water: x band, bobber depth, sweet ring centre.
export const SPOT_WATER = {
  shallows: { x0: 500, x1: 725, ringX: 612, ringY: 520, label: 'Dock Shallows' },
  reeds:    { x0: 738, x1: 968, ringX: 852, ringY: 478, label: 'Reed Bed' },
  channel:  { x0: 982, x1: 1215, ringX: 1100, ringY: 432, label: 'Deep Channel' },
};

function seeded(n) { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); }

export function drawSky(ctx, phase, t) {
  const p = PALETTES[phase];
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON + 30);
  g.addColorStop(0, p.skyTop); g.addColorStop(0.62, p.skyMid); g.addColorStop(1, p.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, HORIZON + 30);

  if (phase === 'night' || phase === 'dusk') {
    ctx.fillStyle = '#ffffff';
    const n = phase === 'night' ? 130 : 45;
    for (let i = 0; i < n; i++) {
      const x = seeded(i + 3) * W, y = seeded(i + 40) * 220;
      ctx.globalAlpha = 0.25 + 0.65 * Math.abs(Math.sin(t * 0.7 + i));
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Sun low over the water, or the moon at night.
  const sx = phase === 'noon' ? 1010 : 905;
  const glow = ctx.createRadialGradient(sx, p.sunY, 4, sx, p.sunY, 190);
  glow.addColorStop(0, p.glint + '0.55)');
  glow.addColorStop(1, p.glint + '0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 200, p.sunY - 200, 400, 400);
  ctx.fillStyle = p.sun;
  ctx.beginPath(); ctx.arc(sx, p.sunY, phase === 'night' ? 30 : 40, 0, 7); ctx.fill();
  if (phase === 'night') {
    ctx.fillStyle = p.skyTop;
    ctx.beginPath(); ctx.arc(sx + 16, p.sunY - 8, 26, 0, 7); ctx.fill();
  }

  // Slow clouds catching the light.
  ctx.fillStyle = phase === 'noon' ? 'rgba(255,255,255,0.8)' : 'rgba(255,190,160,0.22)';
  for (let i = 0; i < 5; i++) {
    const cx = ((seeded(i + 9) * 1400 + t * (4 + i * 2)) % 1500) - 110;
    const cy = 52 + i * 38 + seeded(i) * 18;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 104, 11, 0, 0, 7);
    ctx.ellipse(cx + 52, cy + 6, 64, 13, 0, 0, 7);
    ctx.ellipse(cx - 58, cy + 7, 56, 12, 0, 0, 7);
    ctx.fill();
  }

  // Two hill ridges and a pine shore.
  ridge(ctx, p.hillFar, 236, 34, 7);
  ridge(ctx, p.hillNear, 272, 26, 21);
  ctx.fillStyle = p.hillNear;
  for (let i = 0; i < 46; i++) {
    const x = seeded(i + 60) * W, base = HORIZON - 4 - seeded(i + 61) * 16, th = 20 + seeded(i + 62) * 26;
    ctx.beginPath();
    ctx.moveTo(x, base - th); ctx.lineTo(x - th * 0.3, base); ctx.lineTo(x + th * 0.3, base);
    ctx.closePath(); ctx.fill();
  }
}

function ridge(ctx, colour, baseY, amp, seed) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON + 4);
  for (let x = 0; x <= W; x += 32) {
    ctx.lineTo(x, baseY - Math.abs(Math.sin(x * 0.004 + seed)) * amp - seeded(x + seed) * 10);
  }
  ctx.lineTo(W, HORIZON + 4);
  ctx.closePath(); ctx.fill();
}

export function drawWater(ctx, phase, spotId, t) {
  const p = PALETTES[phase];
  const g = ctx.createLinearGradient(0, HORIZON, 0, H);
  g.addColorStop(0, p.waterTop); g.addColorStop(0.35, p.waterLow); g.addColorStop(1, p.waterLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);

  // Spot character: pale sand in the shallows, a dark gut in the channel.
  ctx.fillStyle = 'rgba(240,220,170,0.20)';
  ctx.beginPath(); ctx.ellipse(612, 545, 150, 66, 0, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(8,10,34,0.42)';
  ctx.beginPath(); ctx.ellipse(1105, 470, 165, 92, 0, 0, 7); ctx.fill();

  // Sun / moon glitter path.
  for (let i = 0; i < 130; i++) {
    const y = HORIZON + 8 + seeded(i + 100) * (H - HORIZON - 30);
    const spread = 26 + (y - HORIZON) * 0.55;
    const x = 905 + (seeded(i + 200) - 0.5) * spread * 2 + Math.sin(t * 1.6 + i * 2.1) * 7;
    ctx.fillStyle = p.glint + (0.14 + 0.38 * seeded(i + 300)) + ')';
    ctx.fillRect(x, y, 14 + seeded(i + 400) * 30, 2.4);
  }
  // Gentle wave strokes everywhere.
  ctx.strokeStyle = 'rgba(255,255,255,0.13)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 42; i++) {
    const y = HORIZON + 16 + seeded(i + 500) * (H - HORIZON - 44);
    const x = seeded(i + 600) * W + Math.sin(t * 0.8 + i) * 10;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 22, y - 3.5, x + 46, y);
    ctx.stroke();
  }

  // The sweet ring of the chosen spot: land the cast inside it for better fish.
  const s = SPOT_WATER[spotId];
  const pulse = 1 + Math.sin(t * 2.4) * 0.045;
  ctx.strokeStyle = 'rgba(255,214,120,0.85)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath(); ctx.ellipse(s.ringX, s.ringY, 74 * pulse, 24 * pulse, 0, 0, 7); ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = 'rgba(255,226,160,0.95)';
  ctx.font = '700 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('★ sweet ring', s.ringX, s.ringY + 46);
}

export function drawReeds(ctx, phase, t) {
  const dark = PALETTES[phase].dark;
  for (let i = 0; i < 64; i++) {
    const x = 742 + seeded(i + 700) * 228;
    const baseY = 512 + seeded(i + 701) * 66;
    const hgt = 86 + seeded(i + 702) * 96;
    const sway = Math.sin(t * 1.1 + i * 0.7) * 6;
    ctx.strokeStyle = `rgba(${44 - dark * 20},${86 - dark * 34},${52 - dark * 18},0.95)`;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + sway * 0.4, baseY - hgt * 0.6, x + sway, baseY - hgt);
    ctx.stroke();
    if (i % 4 === 0) { // cattail head
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath(); ctx.ellipse(x + sway, baseY - hgt + 12, 4.6, 15, sway * 0.02, 0, 7); ctx.fill();
    }
  }
  // Lily pads drifting by the reeds.
  for (let i = 0; i < 7; i++) {
    const x = 752 + seeded(i + 800) * 210 + Math.sin(t * 0.5 + i * 2) * 5;
    const y = 548 + seeded(i + 801) * 74;
    ctx.fillStyle = 'rgba(58,110,66,0.9)';
    ctx.beginPath(); ctx.ellipse(x, y, 21, 8, 0, 0.35, 6.6); ctx.fill();
    if (i === 2) { ctx.fillStyle = '#f2a7c3'; ctx.beginPath(); ctx.arc(x, y - 4, 5.5, 0, 7); ctx.fill(); }
  }
}

const LANTERNS = [ { x: 96, y: 372 }, { x: 238, y: 356 }, { x: 352, y: 392 } ];

export function drawDockAndLanterns(ctx, phase, t) {
  const p = PALETTES[phase];
  // Posts going into the water, with wobbly reflections.
  ctx.fillStyle = '#4a3527';
  for (const px of [46, 168, 300, 356]) {
    ctx.fillRect(px, DECK_Y, 17, 150);
    ctx.fillStyle = 'rgba(60,44,34,0.35)';
    for (let i = 0; i < 6; i++) ctx.fillRect(px + Math.sin(t * 2 + i + px) * 3, DECK_Y + 152 + i * 11, 17, 5);
    ctx.fillStyle = '#4a3527';
  }
  // Deck planks.
  for (let i = 0; i < 9; i++) {
    ctx.fillStyle = i % 2 ? '#7a5a3e' : '#86664a';
    ctx.fillRect(-6, DECK_Y - 4 + i * 0, 392, 15);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(38 + i * 44, DECK_Y - 4, 3, 15);
  }
  ctx.fillStyle = '#5d4230';
  ctx.fillRect(-6, DECK_Y + 11, 392, 9);
  // A crate, a bucket and the day's lantern string.
  ctx.fillStyle = '#8a6a48'; ctx.fillRect(58, DECK_Y - 46, 52, 44);
  ctx.strokeStyle = '#5d4230'; ctx.lineWidth = 3; ctx.strokeRect(58, DECK_Y - 46, 52, 44);
  ctx.beginPath(); ctx.moveTo(58, DECK_Y - 46); ctx.lineTo(110, DECK_Y - 2); ctx.stroke();
  ctx.fillStyle = '#7e8a96';
  ctx.beginPath();
  ctx.moveTo(196, DECK_Y - 34); ctx.lineTo(232, DECK_Y - 34); ctx.lineTo(226, DECK_Y - 2); ctx.lineTo(202, DECK_Y - 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(120,190,220,0.8)';
  ctx.beginPath(); ctx.ellipse(214, DECK_Y - 34, 18, 4.5, 0, 0, 7); ctx.fill();

  // Lantern poles and glowing paper lanterns.
  for (const L of LANTERNS) {
    ctx.fillStyle = '#3d2c20';
    ctx.fillRect(L.x - 3, L.y + 16, 6, DECK_Y - L.y - 14);
    const flicker = 0.9 + Math.sin(t * 7 + L.x) * 0.06 + Math.sin(t * 13.7 + L.x * 2) * 0.04;
    if (p.lantern > 0.05) {
      const glow = ctx.createRadialGradient(L.x, L.y, 4, L.x, L.y, 96 * flicker);
      glow.addColorStop(0, `rgba(255,186,92,${0.5 * p.lantern})`);
      glow.addColorStop(1, 'rgba(255,186,92,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(L.x - 100, L.y - 100, 200, 200);
      // Reflection shimmering down the water.
      for (let i = 0; i < 9; i++) {
        ctx.fillStyle = `rgba(255,180,92,${0.16 * p.lantern * (1 - i / 10)})`;
        ctx.fillRect(L.x - 13 + Math.sin(t * 2.6 + i * 1.4 + L.x) * 6, DECK_Y + 34 + i * 17, 26 - i * 1.6, 4);
      }
    }
    ctx.fillStyle = '#ffca7a';
    ctx.beginPath(); ctx.ellipse(L.x, L.y, 17, 21, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(160,90,30,0.65)'; ctx.lineWidth = 1.6;
    for (const k of [-0.55, 0, 0.55]) {
      ctx.beginPath(); ctx.ellipse(L.x, L.y, 17 * Math.abs(Math.cos(k * 1.4)) + 2, 21, 0, 0, 7); ctx.stroke();
    }
    ctx.fillStyle = '#8a4a24';
    ctx.fillRect(L.x - 8, L.y - 25, 16, 6);
    ctx.fillRect(L.x - 8, L.y + 19, 16, 6);
    ctx.strokeStyle = '#c0392b'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(L.x, L.y + 25); ctx.lineTo(L.x + Math.sin(t * 2 + L.x) * 3, L.y + 44); ctx.stroke();
  }
}

// Rod geometry: hand position and tip, bent by `bend` (0 relaxed, 1 full load).
export function rodTip(bend, castSwing = 0) {
  const handX = ANGLER_X + 34, handY = DECK_Y - 92;
  const ang = -0.72 + castSwing * 0.9 + bend * 0.34;
  const len = 252;
  return {
    handX, handY,
    tipX: handX + Math.cos(ang) * len - bend * 34,
    tipY: handY + Math.sin(ang) * len + bend * 46,
    midX: handX + Math.cos(ang) * len * 0.52,
    midY: handY + Math.sin(ang) * len * 0.52 + bend * 12,
  };
}

export function drawAngler(ctx, phase, bend, castSwing, t) {
  const dark = PALETTES[phase].dark;
  const ink = `rgb(${38 - dark * 14},${34 - dark * 12},${52 - dark * 16})`;
  const x = ANGLER_X, feet = DECK_Y - 2;
  const bob = Math.sin(t * 1.8) * 1.6;
  const hipY = feet - 74 + bob, shY = feet - 128 + bob;

  ctx.strokeStyle = ink; ctx.lineCap = 'round';
  // Legs and boots.
  ctx.lineWidth = 15;
  ctx.beginPath(); ctx.moveTo(x - 4, hipY); ctx.lineTo(x - 16, feet - 34); ctx.lineTo(x - 18, feet - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 8, hipY); ctx.lineTo(x + 24, feet - 36); ctx.lineTo(x + 30, feet - 4); ctx.stroke();
  ctx.fillStyle = ink;
  ctx.fillRect(x - 30, feet - 8, 26, 8);
  ctx.fillRect(x + 20, feet - 8, 28, 8);
  // Coat body.
  ctx.fillStyle = phase === 'noon' ? '#c96f3b' : '#8a4a56';
  ctx.beginPath();
  ctx.moveTo(x - 24, hipY + 12);
  ctx.quadraticCurveTo(x - 27, shY + 6, x - 6, shY - 4);
  ctx.quadraticCurveTo(x + 24, shY - 2, x + 26, hipY + 10);
  ctx.quadraticCurveTo(x, hipY + 22, x - 24, hipY + 12);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,220,160,0.9)';
  ctx.fillRect(x - 24, hipY + 2, 50, 7); // belt sash
  // Head with a wide straw hat.
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(x + 4, shY - 20, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#d9a94e';
  ctx.beginPath(); ctx.ellipse(x + 4, shY - 32, 34, 8.5, -0.06, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x + 2, shY - 38, 18, 11, 0, Math.PI, 7); ctx.fill();
  ctx.fillStyle = '#b03a3a';
  ctx.fillRect(x - 15, shY - 36, 36, 5);
  // Arms reaching to the rod handle.
  const rod = rodTip(bend, castSwing);
  ctx.strokeStyle = phase === 'noon' ? '#c96f3b' : '#8a4a56';
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(x + 14, shY + 8); ctx.quadraticCurveTo(x + 40, shY + 34, rod.handX, rod.handY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + 6, shY + 12); ctx.quadraticCurveTo(x + 26, shY + 44, rod.handX - 16, rod.handY + 12); ctx.stroke();
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath(); ctx.arc(rod.handX, rod.handY, 8, 0, 7); ctx.fill();

  // The rod itself, curving under load, with guide rings.
  ctx.strokeStyle = '#3a2c22';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(rod.handX - 26, rod.handY + 18);
  ctx.quadraticCurveTo(rod.midX, rod.midY, rod.tipX, rod.tipY);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(220,225,235,0.8)';
  ctx.lineWidth = 1.6;
  for (const k of [0.45, 0.68, 0.88]) {
    const gx = rod.handX + (rod.tipX - rod.handX) * k;
    const gy = rod.handY + (rod.tipY - rod.handY) * k + bend * 22 * k;
    ctx.beginPath(); ctx.arc(gx, gy + 5, 4.5 - k * 1.6, 0, 7); ctx.stroke();
  }
  return rod;
}

// Fishing line from rod tip to a point; sag shrinks as tension rises.
export function drawLine(ctx, tip, x, y, tension) {
  const sag = Math.max(2, 64 * (1 - tension));
  ctx.strokeStyle = tension > 0.82 ? 'rgba(255,120,110,0.95)' : 'rgba(240,246,255,0.85)';
  ctx.lineWidth = tension > 0.82 ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.tipX, tip.tipY);
  ctx.quadraticCurveTo((tip.tipX + x) / 2, Math.max(tip.tipY, y) + sag, x, y);
  ctx.stroke();
}

export function drawBobber(ctx, x, y, dip) {
  ctx.save();
  ctx.translate(x, y + dip);
  ctx.fillStyle = '#e8e4da';
  ctx.beginPath(); ctx.arc(0, 0, 10, 0, 7); ctx.fill();
  ctx.fillStyle = '#d23c2e';
  ctx.beginPath(); ctx.arc(0, 0, 10, Math.PI, 7); ctx.fill();
  ctx.fillRect(-1.6, -22, 3.2, 14);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(0, -23, 4, 0, 7); ctx.fill();
  ctx.restore();
}

export function drawRipples(ctx, ripples) {
  for (const r of ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - r.age / r.life)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 8 + r.age * r.speed, (8 + r.age * r.speed) * 0.32, 0, 0, 7);
    ctx.stroke();
  }
}

export function drawSplash(ctx, drops) {
  ctx.fillStyle = 'rgba(225,242,255,0.92)';
  for (const d of drops) {
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
  }
}
