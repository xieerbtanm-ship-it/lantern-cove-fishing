// The fish of Lantern Cove: eight species, each with its own shape, colours,
// weight range, coin value, fight strength, and the spots and light it favours.
// drawFish paints one fish on the canvas so a catch looks like its species.

export const SPOTS = [
  { id: 'shallows', name: 'Dock Shallows', key: '1', blurb: 'Warm planks, bold little fish. Easy bites, modest coins.' },
  { id: 'reeds',    name: 'Reed Bed',      key: '2', blurb: 'Weed and shadow. Carp and trout hide where the reeds bend.' },
  { id: 'channel',  name: 'Deep Channel',  key: '3', blurb: 'Cold dark water past the lantern line. Big fish, hard runs.' },
];

export const PHASES = [
  { id: 'dawn',  name: 'Dawn',  clock: '06:10' },
  { id: 'noon',  name: 'Midday', clock: '12:40' },
  { id: 'dusk',  name: 'Dusk',  clock: '19:25' },
  { id: 'night', name: 'Night', clock: '22:50' },
];

// spots/phases: affinity multipliers (missing = 0.15, a stray visitor).
// fight: how hard it runs while reeling. rarity drives the log's star row.
export const SPECIES = [
  { id: 'minnow', name: 'Glass Minnow', kg: [0.08, 0.3], coins: 4, fight: 0.35, rarity: 1,
    body: '#bcd8e8', belly: '#eef6fb', fin: '#8fb6cc', pattern: 'plain', shape: 'slim',
    spots: { shallows: 5, reeds: 2 }, phases: { dawn: 2, noon: 3, dusk: 1 } },
  { id: 'perch', name: 'Ember Perch', kg: [0.3, 1.1], coins: 11, fight: 0.6, rarity: 1,
    body: '#e08a3c', belly: '#f6d9a8', fin: '#b35a24', pattern: 'bars', shape: 'deep',
    spots: { shallows: 4, reeds: 3 }, phases: { dawn: 3, noon: 2, dusk: 2 } },
  { id: 'trout', name: 'Copper Trout', kg: [0.6, 2.2], coins: 22, fight: 0.95, rarity: 2,
    body: '#a86a4a', belly: '#ecd9c0', fin: '#7c4a30', pattern: 'spots', shape: 'torpedo',
    spots: { reeds: 4, channel: 2 }, phases: { dawn: 3, dusk: 3, noon: 1 } },
  { id: 'carp', name: 'Mossback Carp', kg: [1.2, 4.5], coins: 30, fight: 1.05, rarity: 2,
    body: '#7d8f57', belly: '#d8ddba', fin: '#55663a', pattern: 'scales', shape: 'deep',
    spots: { reeds: 5, shallows: 1 }, phases: { noon: 3, dusk: 2, dawn: 1 } },
  { id: 'pike', name: 'Channel Pike', kg: [1.5, 5.5], coins: 44, fight: 1.35, rarity: 3,
    body: '#5d7a68', belly: '#cfdcc8', fin: '#3e5546', pattern: 'spots', shape: 'pike',
    spots: { channel: 5, reeds: 1 }, phases: { dawn: 2, dusk: 3, night: 1 } },
  { id: 'eel', name: 'Moon Eel', kg: [0.8, 3.0], coins: 52, fight: 1.25, rarity: 3,
    body: '#4a5a8a', belly: '#aebfe0', fin: '#33406a', pattern: 'glow', shape: 'eel',
    spots: { channel: 4, reeds: 2 }, phases: { night: 6, dusk: 1 } },
  { id: 'koi', name: 'Lantern Koi', kg: [1.0, 3.8], coins: 85, fight: 1.2, rarity: 4,
    body: '#f2ede2', belly: '#fffaf0', fin: '#e8b04b', pattern: 'koi', shape: 'deep',
    spots: { shallows: 1.4, reeds: 2, channel: 0.7 }, phases: { dusk: 3.2, dawn: 0.6 } },
  { id: 'catfish', name: 'Old Lantern Catfish', kg: [4.0, 11.0], coins: 160, fight: 1.8, rarity: 5,
    body: '#5a4a63', belly: '#b8a8c4', fin: '#3d3049', pattern: 'plain', shape: 'catfish',
    spots: { channel: 1.6 }, phases: { night: 3, dusk: 1.2 } },
];

export function speciesById(id) { return SPECIES.find((s) => s.id === id); }

// Weighted pick for a spot + phase. baitTier lifts rare fish; sweetSpot is the
// cast landing in the ring, which also tilts the table toward bigger fish.
export function pickSpecies(spotId, phaseId, baitTier, sweetSpot, rng) {
  let total = 0;
  const weights = SPECIES.map((s) => {
    let w = (s.spots[spotId] ?? 0.15) * (s.phases[phaseId] ?? 0.12);
    if (s.rarity >= 3) w *= 1 + baitTier * 0.55 + (sweetSpot ? 0.8 : 0);
    if (s.rarity <= 1 && sweetSpot) w *= 0.55;
    total += w;
    return w;
  });
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

// Roll one caught fish: weight inside the species range (skewed small),
// coins scale with weight so a heavy one is worth bragging about.
export function rollCatch(species, rng) {
  const [lo, hi] = species.kg;
  const t = Math.pow(rng(), 1.35);
  const kg = lo + (hi - lo) * t;
  const coins = Math.max(1, Math.round(species.coins * (0.55 + 0.9 * t)));
  const cm = Math.round(14 + Math.cbrt(kg) * 26 + rng() * 4);
  return { speciesId: species.id, name: species.name, kg, cm, coins, rarity: species.rarity };
}

// Paint a fish centred at (0,0), facing right, `len` pixels nose to tail.
// `flap` (-1..1) bends the tail for swimming / flopping animation.
export function drawFish(ctx, species, len, flap = 0) {
  const s = species;
  const h = len * (s.shape === 'eel' ? 0.16 : s.shape === 'pike' ? 0.2 : s.shape === 'deep' ? 0.33 : 0.3);
  ctx.save();
  ctx.lineJoin = 'round';

  // Tail fin, bent by the flap.
  ctx.fillStyle = s.fin;
  ctx.beginPath();
  const tx = -len * 0.42, ty = flap * len * 0.1;
  ctx.moveTo(tx, 0);
  ctx.lineTo(tx - len * 0.2, ty - Math.min(h, len * 0.2) * 0.95);
  ctx.quadraticCurveTo(tx - len * 0.1, ty, tx - len * 0.2, ty + Math.min(h, len * 0.2) * 0.95);
  ctx.closePath();
  ctx.fill();

  // Body silhouette per shape.
  ctx.beginPath();
  if (s.shape === 'eel') {
    ctx.moveTo(len * 0.5, 0);
    ctx.bezierCurveTo(len * 0.1, -h, -len * 0.2, -h * 0.6 + flap * 6, tx, ty * 0.6);
    ctx.bezierCurveTo(-len * 0.2, h * 0.6 + flap * 6, len * 0.1, h, len * 0.5, 0);
  } else if (s.shape === 'pike') {
    ctx.moveTo(len * 0.52, h * 0.08);
    ctx.quadraticCurveTo(len * 0.3, -h * 0.75, -len * 0.05, -h * 0.8);
    ctx.quadraticCurveTo(tx, -h * 0.35, tx, 0);
    ctx.quadraticCurveTo(tx, h * 0.35, -len * 0.05, h * 0.8);
    ctx.quadraticCurveTo(len * 0.3, h * 0.7, len * 0.52, h * 0.08);
  } else {
    ctx.moveTo(len * 0.5, 0);
    ctx.bezierCurveTo(len * 0.28, -h, -len * 0.18, -h * 0.95, tx, 0);
    ctx.bezierCurveTo(-len * 0.18, h * 0.95, len * 0.28, h, len * 0.5, 0);
  }
  ctx.closePath();
  const grad = ctx.createLinearGradient(0, -h, 0, h);
  grad.addColorStop(0, s.body);
  grad.addColorStop(0.62, s.body);
  grad.addColorStop(1, s.belly);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.save();
  ctx.clip();

  // Pattern clipped to the body.
  if (s.pattern === 'bars') {
    ctx.fillStyle = 'rgba(90,40,10,0.45)';
    for (let i = 0; i < 5; i++) ctx.fillRect(len * (0.28 - i * 0.15), -h, len * 0.055, h * 2);
  } else if (s.pattern === 'spots') {
    ctx.fillStyle = 'rgba(40,26,16,0.5)';
    const spots = [[0.3, -0.3], [0.12, 0.25], [-0.02, -0.45], [-0.16, 0.1], [0.22, 0.45], [-0.28, -0.2], [0.02, 0.55]];
    for (const [px, py] of spots) { ctx.beginPath(); ctx.arc(len * px, h * py, len * 0.028, 0, 7); ctx.fill(); }
  } else if (s.pattern === 'scales') {
    ctx.strokeStyle = 'rgba(40,52,26,0.4)';
    ctx.lineWidth = Math.max(1, len * 0.012);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
      ctx.beginPath();
      ctx.arc(len * (0.32 - c * 0.11) + (r % 2) * len * 0.05, -h * 0.6 + r * h * 0.4, len * 0.055, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
  } else if (s.pattern === 'koi') {
    ctx.fillStyle = '#e4572e';
    const patches = [[0.26, -0.35, 0.13], [-0.05, 0.3, 0.16], [-0.3, -0.25, 0.1], [0.05, -0.55, 0.09]];
    for (const [px, py, pr] of patches) { ctx.beginPath(); ctx.ellipse(len * px, h * py, len * pr, h * pr * 1.6, 0.4, 0, 7); ctx.fill(); }
    ctx.fillStyle = '#2e2a33';
    ctx.beginPath(); ctx.ellipse(len * 0.12, h * 0.05, len * 0.06, h * 0.22, -0.3, 0, 7); ctx.fill();
  } else if (s.pattern === 'glow') {
    ctx.fillStyle = 'rgba(190,220,255,0.9)';
    for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc(len * (0.34 - i * 0.12), Math.sin(i * 1.7) * h * 0.3, len * 0.02, 0, 7); ctx.fill(); }
  }
  ctx.restore();

  // Dorsal + pectoral fins.
  ctx.fillStyle = s.fin;
  ctx.beginPath();
  ctx.moveTo(len * 0.18, -h * 0.82);
  ctx.quadraticCurveTo(-len * 0.05, -h * 1.22, -len * 0.24, -h * 0.72);
  ctx.quadraticCurveTo(-len * 0.02, -h * 0.62, len * 0.18, -h * 0.82);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(len * 0.16, h * 0.45, len * 0.08, h * 0.2, 0.7 + flap * 0.3, 0, 7);
  ctx.fill();

  // Gill curve and eye.
  ctx.strokeStyle = 'rgba(20,20,30,0.35)';
  ctx.lineWidth = Math.max(1, len * 0.014);
  ctx.beginPath();
  ctx.arc(len * 0.3, 0, h * 0.72, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#14141c';
  ctx.beginPath(); ctx.arc(len * 0.38, -h * 0.22, Math.max(1.6, len * 0.032), 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.arc(len * 0.39, -h * 0.28, Math.max(0.8, len * 0.013), 0, 7); ctx.fill();

  // Catfish whiskers.
  if (s.shape === 'catfish') {
    ctx.strokeStyle = s.fin;
    ctx.lineWidth = Math.max(1.2, len * 0.016);
    for (const dy of [-0.25, 0.05, 0.35]) {
      ctx.beginPath();
      ctx.moveTo(len * 0.47, h * dy * 0.5);
      ctx.quadraticCurveTo(len * 0.66, h * dy, len * 0.72, h * (dy + 0.45));
      ctx.stroke();
    }
  }
  ctx.restore();
}
