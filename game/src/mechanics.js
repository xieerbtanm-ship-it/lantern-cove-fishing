// The rules of the cast, the bite and the fight. Pure functions the main loop
// steps each frame: where a cast lands, how long a fish takes to bite, and how
// line tension, fish runs and stamina trade off while reeling. Reading the
// fish — easing off during a run, leaning in when it tires — beats mashing.

import { SPOT_WATER } from './cove.js';

// Gear tiers bought in the shop. Each tier genuinely changes the cast:
// rods reach farther and steady the power meter, bait bites sooner and
// widens the hook window, line widens the safe tension band.
export const GEAR = {
  rod: [
    { name: 'Bamboo Rod', price: 0, reach: 0.82, steady: 1 },
    { name: 'Cedar Rod', price: 60, reach: 0.93, steady: 0.8 },
    { name: 'Lanternwood Rod', price: 150, reach: 1.04, steady: 0.62 },
  ],
  bait: [
    { name: 'Bread Crumb', price: 0, biteRate: 1, hookWindow: 0.72 },
    { name: 'River Worms', price: 45, biteRate: 1.45, hookWindow: 0.92 },
    { name: 'Glow Midge Lure', price: 120, biteRate: 1.95, hookWindow: 1.15 },
  ],
  line: [
    { name: 'Hemp Line', price: 0, safeHi: 0.78, strain: 1 },
    { name: 'Silk Line', price: 50, safeHi: 0.86, strain: 0.8 },
    { name: 'Moonthread Line', price: 140, safeHi: 0.93, strain: 0.62 },
  ],
};

export const CASTS_PER_DAY = 20;
export const START_COINS = 25;

// Power 0..1 maps across the spot's water band; better rods reach the far
// edge and past it. Landing inside the sweet ring flags a better table.
export function castLanding(spotId, power, rodTier) {
  const s = SPOT_WATER[spotId];
  const reach = GEAR.rod[rodTier].reach;
  const x = s.x0 + (s.x1 - s.x0) * Math.min(1.08, power * reach);
  const y = s.ringY + 58 - power * 96;
  const dx = (x - s.ringX) / 74, dy = (y - s.ringY) / 24;
  return { x, y, sweet: dx * dx + dy * dy <= 1 };
}

// Seconds until the real bite, plus how many teasing nibbles come first.
// Bait and a sweet-ring landing both shorten the wait.
export function planBite(baitTier, sweet, rng) {
  const rate = GEAR.bait[baitTier].biteRate * (sweet ? 1.5 : 1);
  const wait = (2.6 + rng() * 4.6) / rate;
  const nibbles = Math.floor(rng() * 3);
  const nibbleAt = [];
  for (let i = 0; i < nibbles; i++) nibbleAt.push(wait * (0.25 + 0.55 * rng()));
  return { wait, nibbleAt: nibbleAt.sort((a, b) => a - b) };
}

// A hooked fish: distance to the dock in metres, stamina, and its mood cycle
// (cruise, run, tire). Stronger species run longer and pull harder.
export function hookFish(species, kg, castX) {
  const weightPull = 0.75 + Math.min(1.1, kg * 0.16);
  return {
    species, kg,
    distance: 14 + (castX - 480) / 46,
    startDistance: 14 + (castX - 480) / 46,
    stamina: 1,
    tension: 0.34,
    mood: 'cruise',
    moodTime: 1.1,
    pull: species.fight * weightPull,
    slackTime: 0,
    x: castX,
  };
}

// Advance the fight one step. `holding` is the reel input. Returns an event
// string when the fight resolves: 'caught', 'broke' or 'slipped', else null.
export function stepFight(f, holding, lineTier, dt, rng) {
  const line = GEAR.line[lineTier];
  f.moodTime -= dt;
  if (f.moodTime <= 0) {
    if (f.mood === 'run') { f.mood = 'tire'; f.moodTime = 1.3 + rng() * 1.2; }
    else if (f.mood === 'tire') { f.mood = 'cruise'; f.moodTime = 1 + rng() * 1.4; }
    else if (f.stamina > 0.22 && rng() < 0.62) { f.mood = 'run'; f.moodTime = (0.85 + rng() * 0.9) * Math.min(1.5, f.pull); }
    else { f.mood = 'tire'; f.moodTime = 1 + rng(); }
  }

  const running = f.mood === 'run';
  const tired = f.mood === 'tire' || f.stamina < 0.25;
  // Tension: reeling loads the line, a running fish loads it far more;
  // easing off always bleeds tension but lets the fish take line back.
  let dT = -0.55;
  if (holding) dT += running ? 0.95 * f.pull : tired ? 0.34 : 0.52;
  if (running && !holding) dT += 0.22 * f.pull;
  f.tension = clamp(f.tension + dT * line.strain * dt * 1.55, 0, 1.12);

  // Distance: win line while holding inside the safe band; a run takes it back.
  if (holding && f.tension <= line.safeHi) {
    f.distance -= dt * (tired ? 4.6 : 3.1) * (1.25 - f.pull * 0.22);
    f.stamina -= dt * (tired ? 0.16 : 0.085);
  } else if (running) {
    f.distance += dt * (holding ? 1.1 : 2.5) * f.pull;
  } else if (!holding) {
    f.distance += dt * 0.55;
  }
  f.stamina = clamp(f.stamina, 0, 1);
  f.distance = Math.min(f.distance, f.startDistance + 7);

  // Slack line for too long and the hook shakes free.
  if (f.tension < 0.07 && !holding) f.slackTime += dt; else f.slackTime = 0;

  if (f.tension >= 1) return 'broke';
  if (f.slackTime > 1.7) return 'slipped';
  if (f.distance <= 0) return 'caught';
  return null;
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }

// Small deterministic RNG so ?seed= replays the same day.
export function makeRng(seed) {
  let s = (seed >>> 0) || 123456789;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
