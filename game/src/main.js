// Lantern Cove — main loop and game state. One day, twenty casts, three
// spots, four kinds of light. Charge a cast into the sweet ring, read the
// nibbles, strike on the plunge, then play the fish: hold to reel, ease off
// when it runs, and never let the tension needle touch the red.

import { W, H, drawSky, drawWater, drawReeds, drawDockAndLanterns, drawAngler, drawLine, drawBobber, drawRipples, drawSplash } from './cove.js';
import { SPOTS, PHASES, pickSpecies, rollCatch, drawFish, speciesById } from './species.js';
import { GEAR, CASTS_PER_DAY, START_COINS, castLanding, planBite, hookFish, stepFight, clamp, lerp, makeRng } from './mechanics.js';
import { drawHud, drawSpotBar, drawPrompt, drawPowerMeter, drawTensionBar, drawCatchCard, drawLogShop, drawTitle, drawDayEnd, hitButton } from './logshop.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('cove');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const rng = makeRng(parseInt(params.get('seed') || '20261213', 10));
const shotMode = params.get('shot');

const g = {
  state: 'title', // title | idle | charging | flying | waiting | bite | reeling | caught | lost | dayend
  spotId: 'reeds',
  coins: START_COINS,
  log: [],
  gear: { rod: 0, bait: 0, line: 0 },
  castsUsed: 0,
  panel: null, // 'logshop' overlay
  power: 0, powerDir: 1,
  castSwing: 0, bend: 0.08,
  bobber: null, landing: null, flyT: 0, flyFrom: null,
  bitePlan: null, waitT: 0, nibbleT: 0, hookT: 0,
  fight: null, caughtFish: null, cardT: 0,
  message: '', messageSub: '', messageT: 0,
  holding: false,
  ripples: [], drops: [],
  t: 0,
};
Object.defineProperty(g, 'castsLeft', { get: () => CASTS_PER_DAY - g.castsUsed });
Object.defineProperty(g, 'phaseIndex', { get: () => Math.min(3, Math.floor(g.castsUsed / 5)) });
const phase = () => PHASES[g.phaseIndex];

function say(msg, sub = '', secs = 2.6) { g.message = msg; g.messageSub = sub; g.messageT = secs; }
function ripple(x, y, speed = 46, life = 1.1) { g.ripples.push({ x, y, age: 0, speed, life }); }
function splash(x, y, n = 16, power = 1) {
  for (let i = 0; i < n; i++) {
    g.drops.push({
      x: x + (rng() - 0.5) * 26, y,
      vx: (rng() - 0.5) * 130 * power, vy: -(90 + rng() * 190) * power,
      r: 2 + rng() * 3.4,
    });
  }
}

// ---------- flow ----------

function startDay() {
  g.log = [];
  g.castsUsed = 0;
  g.state = 'idle';
  g.panel = null;
  say('🌅 Dawn on the cove', 'Pick a spot (1·2·3), hold SPACE to charge your cast');
}

function beginCharge() {
  if (g.state !== 'idle' || g.panel) return;
  g.state = 'charging';
  g.power = 0;
  g.powerDir = 1;
}

function releaseCast() {
  if (g.state !== 'charging') return;
  g.landing = castLanding(g.spotId, g.power, g.gear.rod);
  const rod = drawAnglerRod();
  g.flyFrom = { x: rod.tipX, y: rod.tipY };
  g.flyT = 0;
  g.state = 'flying';
  g.castsUsed++;
  g.castSwing = -1;
  sfx.cast();
  say(g.landing.sweet ? '★ Sweet ring!' : '', g.landing.sweet ? 'Rarer fish notice a cast like that' : '', 1.6);
}

function landBobber() {
  g.bobber = { x: g.landing.x, y: g.landing.y, dip: 0 };
  g.bitePlan = planBite(g.gear.bait, g.landing.sweet, rng);
  g.waitT = 0;
  g.nibbleT = 0;
  g.state = 'waiting';
  ripple(g.bobber.x, g.bobber.y + 6, 60, 1.2);
  splash(g.bobber.x, g.bobber.y, 8, 0.55);
  sfx.plip();
}

function strike() {
  if (g.state === 'waiting') {
    // Struck at a nibble or at nothing: the fish is gone, the cast is spent.
    splash(g.bobber.x, g.bobber.y, 12, 0.8);
    sfx.slipped();
    endCast('💨 Too eager!', 'That was only a nibble — wait for the plunge');
  } else if (g.state === 'bite') {
    const species = pickSpecies(g.spotId, phase().id, g.gear.bait, g.landing.sweet, rng);
    const caught = rollCatch(species, rng);
    g.caughtFish = caught;
    g.fight = hookFish(species, caught.kg, g.bobber.x);
    g.state = 'reeling';
    splash(g.bobber.x, g.bobber.y, 26, 1.25);
    sfx.hook();
    say(`🎣 Hooked! Something ${caught.kg > 2.5 ? 'heavy' : 'lively'}…`, 'Hold to reel — ease off when it runs', 2.2);
  }
}

function endCast(msg, sub) {
  g.bobber = null;
  g.fight = null;
  g.state = 'lost';
  g.cardT = 1.5;
  say(msg, sub, 2.4);
}

function landFish() {
  const c = g.caughtFish;
  g.log.push(c);
  g.coins += c.coins;
  g.state = 'caught';
  g.cardT = 3.4;
  splash(430, 500, 30, 1.4);
  sfx.caught(c.rarity);
  setTimeout(() => sfx.coin(), 420);
  g.fight = null;
  g.bobber = null;
}

function afterCast() {
  if (g.castsLeft <= 0) {
    g.state = 'dayend';
    g.panel = null;
  } else {
    g.state = 'idle';
    const spot = SPOTS.find((s) => s.id === g.spotId);
    say(`${phase().name} · ${spot.name}`, 'Hold SPACE to cast · L log & shop · T wait for light', 2.2);
  }
}

function waitForLight() {
  if (g.state !== 'idle' || g.castsLeft <= 0) return;
  g.castsUsed = Math.min(CASTS_PER_DAY, (g.phaseIndex + 1) * 5);
  sfx.click();
  if (g.castsLeft <= 0) { g.state = 'dayend'; return; }
  say(`⏳ You watch the light change…`, `Now ${phase().name} ${phase().clock} — different fish wake up`, 2.6);
}

function buy(kind) {
  const next = GEAR[kind][g.gear[kind] + 1];
  if (!next) return;
  if (g.coins < next.price) { sfx.denied(); say('🪙 Not enough coins', `${next.name} costs ${next.price} — land a few more fish`, 2); return; }
  g.coins -= next.price;
  g.gear[kind]++;
  sfx.buy();
  say(`✦ ${next.name} is yours`, 'Feel the difference on the next cast', 2.2);
}

// ---------- update ----------

let lastMood = 'cruise';
function update(dt) {
  g.t += dt;
  if (g.messageT > 0) g.messageT -= dt;
  g.castSwing = lerp(g.castSwing, 0, dt * 5);
  for (const r of g.ripples) r.age += dt;
  g.ripples = g.ripples.filter((r) => r.age < r.life);
  for (const d of g.drops) { d.x += d.vx * dt; d.y += d.vy * dt; d.vy += 640 * dt; }
  g.drops = g.drops.filter((d) => d.y < 640);

  if (g.state === 'charging') {
    const speed = 1.15 * GEAR.rod[g.gear.rod].steady;
    g.power += g.powerDir * speed * dt;
    if (g.power >= 1) { g.power = 1; g.powerDir = -1; }
    if (g.power <= 0) { g.power = 0; g.powerDir = 1; }
    g.bend = 0.15 + g.power * 0.5;
  } else if (g.state === 'flying') {
    g.flyT += dt / 0.78;
    if (g.flyT >= 1) landBobber();
    g.bend = lerp(g.bend, 0.12, dt * 6);
  } else if (g.state === 'waiting') {
    g.waitT += dt;
    g.bend = 0.1;
    const plan = g.bitePlan;
    if (plan.nibbleAt.length && g.waitT >= plan.nibbleAt[0]) {
      plan.nibbleAt.shift();
      g.nibbleT = 0.55;
      ripple(g.bobber.x, g.bobber.y + 6, 34, 0.9);
      sfx.nibble();
    }
    if (g.nibbleT > 0) g.nibbleT -= dt;
    if (rng() < dt * 0.5) ripple(g.bobber.x + (rng() - 0.5) * 90, g.bobber.y + (rng() - 0.5) * 26, 26, 1.4);
    if (g.waitT >= plan.wait) {
      g.state = 'bite';
      g.hookT = GEAR.bait[g.gear.bait].hookWindow;
      splash(g.bobber.x, g.bobber.y, 22, 1.15);
      ripple(g.bobber.x, g.bobber.y + 6, 88, 1.3);
      sfx.bite();
    }
  } else if (g.state === 'bite') {
    g.hookT -= dt;
    g.bend = 0.42;
    if (rng() < dt * 9) splash(g.bobber.x, g.bobber.y, 3, 0.7);
    if (g.hookT <= 0) {
      sfx.slipped();
      endCast('🐟 It stole the bait!', 'Strike the moment the bobber plunges');
    }
  } else if (g.state === 'reeling') {
    const f = g.fight;
    const event = stepFight(f, g.holding, g.gear.line, dt, rng);
    g.bend = 0.25 + f.tension * 0.75;
    if (f.mood === 'run' && lastMood !== 'run') { sfx.run(); splash(fishX(), fishY(), 14, 1); }
    lastMood = f.mood;
    if (rng() < dt * (f.mood === 'run' ? 14 : 5)) splash(fishX(), fishY() + 8, 4, 0.9);
    if (rng() < dt * 3) ripple(fishX(), fishY() + 14, 52, 1);
    if (event === 'caught') landFish();
    else if (event === 'broke') { sfx.broke(); endCast('💥 The line snapped!', 'Ease off during a run — or buy stronger line (B)'); }
    else if (event === 'slipped') { sfx.slipped(); endCast('🌀 It shook the hook!', 'Slack line lets them slip free — keep gentle tension'); }
  } else if (g.state === 'caught' || g.state === 'lost') {
    g.bend = lerp(g.bend, 0.08, dt * 4);
    g.cardT -= dt;
    if (g.cardT <= 0) afterCast();
  } else {
    g.bend = lerp(g.bend, 0.08, dt * 4);
  }
}

// Where the hooked fish is on screen: distance maps back toward the dock,
// and a hard fight pulls it up to the surface where you can see it.
function fishX() {
  const f = g.fight;
  return 428 + clamp(f.distance, 0, 26) * 27;
}
function fishY() {
  const f = g.fight;
  const surface = 484 + clamp(f.distance, 0, 26) * -2.2;
  const depth = f.mood === 'run' ? 6 : f.tension > 0.55 ? 16 : 44;
  return surface + depth + Math.sin(g.t * 7) * 4;
}

function drawAnglerRod() {
  // Geometry only (no paint) for the cast launch point.
  const handX = 292 + 34, handY = 486 - 92;
  const ang = -0.72 + g.castSwing * 0.9 + g.bend * 0.34;
  return { tipX: handX + Math.cos(ang) * 252 - g.bend * 34, tipY: handY + Math.sin(ang) * 252 + g.bend * 46 };
}

// ---------- draw ----------

function draw() {
  const phaseId = phase().id;
  drawSky(ctx, phaseId, g.t);
  drawWater(ctx, phaseId, g.spotId, g.t);
  drawReeds(ctx, phaseId, g.t);
  drawDockAndLanterns(ctx, phaseId, g.t);
  const rod = drawAngler(ctx, phaseId, g.bend, g.castSwing, g.t);

  if (g.state === 'flying') {
    const k = g.flyT;
    const x = lerp(g.flyFrom.x, g.landing.x, k);
    const y = lerp(g.flyFrom.y, g.landing.y, k) - Math.sin(k * Math.PI) * 150;
    drawLine(ctx, rod, x, y, 0.15);
    drawBobber(ctx, x, y, 0);
  } else if ((g.state === 'waiting' || g.state === 'bite') && g.bobber) {
    const dip = g.state === 'bite' ? 17 + Math.sin(g.t * 26) * 3 :
      g.nibbleT > 0 ? Math.sin((0.55 - g.nibbleT) / 0.55 * Math.PI) * 8 :
      Math.sin(g.t * 2.2) * 2.6;
    // A shadow circles the bobber as the bite nears.
    if (g.state === 'waiting' && g.waitT > g.bitePlan.wait - 1.6) {
      const a = g.t * 2.6;
      ctx.fillStyle = 'rgba(10,16,36,0.4)';
      ctx.beginPath();
      ctx.ellipse(g.bobber.x + Math.cos(a) * 44, g.bobber.y + 20 + Math.sin(a) * 9, 34, 9, Math.sin(a) * 0.3, 0, 7);
      ctx.fill();
    }
    drawLine(ctx, rod, g.bobber.x, g.bobber.y + dip - 18, g.state === 'bite' ? 0.55 : 0.08);
    drawRipples(ctx, g.ripples);
    drawBobber(ctx, g.bobber.x, g.bobber.y, dip);
    if (g.state === 'bite') {
      ctx.fillStyle = '#ff5347';
      ctx.font = '900 54px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', g.bobber.x, g.bobber.y - 58 + Math.sin(g.t * 18) * 4);
      ctx.strokeStyle = 'rgba(255,83,71,0.9)';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(g.bobber.x, g.bobber.y + 8, 46, 15, 0, 0, 7); ctx.stroke();
    } else if (g.nibbleT > 0) {
      ctx.fillStyle = 'rgba(244,236,217,0.9)';
      ctx.font = '800 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('…', g.bobber.x, g.bobber.y - 44);
    }
  } else if (g.state === 'reeling' && g.fight) {
    const f = g.fight;
    const fx = fishX(), fy = fishY();
    // Shadow under the fish, then the fish itself fighting at the surface.
    ctx.fillStyle = 'rgba(8,12,30,0.45)';
    ctx.beginPath(); ctx.ellipse(fx, fy + 30, 74, 15, 0, 0, 7); ctx.fill();
    const leap = f.mood === 'run' ? Math.max(0, Math.sin(g.t * 5.2)) * 20 : 0;
    ctx.save();
    ctx.translate(fx, fy - leap);
    ctx.scale(-1, 1); // head toward the dock, pulling away
    ctx.rotate(-0.12 - f.tension * 0.22 + Math.sin(g.t * 9) * 0.06);
    const len = 104 + Math.min(96, g.caughtFish.kg * 25);
    drawFish(ctx, f.species, len, Math.sin(g.t * 11) * 0.9);
    ctx.restore();
    drawLine(ctx, rod, fx - len * 0.47, fy - leap - 4, clamp(f.tension, 0, 1));
    drawRipples(ctx, g.ripples);
    if (f.mood === 'run') {
      ctx.fillStyle = '#ff9d8a';
      ctx.font = '900 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('💨 RUN!', fx, fy - 86 - leap);
    }
  } else {
    drawRipples(ctx, g.ripples);
  }
  drawSplash(ctx, g.drops);

  drawHud(ctx, g);
  if (g.state !== 'title' && g.state !== 'dayend') drawSpotBar(ctx, g);

  if (g.state === 'bite') drawPrompt(ctx, '❗ STRIKE! Press SPACE / click NOW!', '');
  else if (g.messageT > 0 && g.message) drawPrompt(ctx, g.message, g.messageSub);
  else if (g.state === 'idle' && !g.panel) {
    const spot = SPOTS.find((s) => s.id === g.spotId);
    drawPrompt(ctx, `${phase().name} · ${spot.name}`, spot.blurb + '  Hold SPACE to cast.');
  } else if (g.state === 'waiting') drawPrompt(ctx, '🎣 Waiting… watch the bobber', 'Nibbles tease with "…" — strike only on the plunge');
  else if (g.state === 'charging') drawPrompt(ctx, 'Charging the cast…', 'Release inside the ★ band for the sweet ring');

  if (g.state === 'charging') drawPowerMeter(ctx, g.power, g.gear.rod);
  if (g.state === 'reeling' && g.fight) drawTensionBar(ctx, g.fight, g.gear.line);
  if (g.state === 'caught' && g.caughtFish) drawCatchCard(ctx, g.caughtFish, g.t);
  if (g.panel === 'logshop') drawLogShop(ctx, g);
  if (g.state === 'title') drawTitle(ctx, g);
  if (g.state === 'dayend') drawDayEnd(ctx, g);
}

// ---------- input ----------

function pressAction() {
  if (g.panel) return;
  if (g.state === 'title') { startDay(); return; }
  if (g.state === 'dayend') { startDay(); return; }
  if (g.state === 'idle') beginCharge();
  else if (g.state === 'waiting' || g.state === 'bite') strike();
  else if (g.state === 'reeling') g.holding = true;
  else if (g.state === 'caught' || g.state === 'lost') { g.cardT = Math.min(g.cardT, 0.05); }
}
function releaseAction() {
  if (g.state === 'charging') releaseCast();
  g.holding = false;
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'enter') { e.preventDefault(); pressAction(); }
  else if (k === '1' || k === '2' || k === '3') {
    if (g.state === 'idle') { g.spotId = SPOTS[Number(k) - 1].id; sfx.click(); }
  } else if (k === 'l' || k === 'b') {
    if (g.state === 'idle' || g.panel) { g.panel = g.panel ? null : 'logshop'; sfx.click(); }
  } else if (k === 'escape') g.panel = null;
  else if (k === 't') waitForLight();
  else if (k === 'm') { setMuted(!isMuted()); say(isMuted() ? '🔇 Sound off' : '🔊 Sound on', '', 1.4); }
  else if (k === 'r' && (g.state === 'dayend' || g.state === 'idle')) startDay();
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ') { e.preventDefault(); releaseAction(); }
});

function canvasPos(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) / r.width * W, y: (e.clientY - r.top) / r.height * H };
}
canvas.addEventListener('mousedown', (e) => {
  const p = canvasPos(e);
  const id = hitButton(p.x, p.y);
  if (id) {
    if (id === 'start' || id === 'restart') startDay();
    else if (id.startsWith('spot:')) { if (g.state === 'idle') { g.spotId = id.slice(5); sfx.click(); } }
    else if (id === 'log' || id === 'shop') { if (g.state === 'idle' || g.panel) g.panel = g.panel ? null : 'logshop'; }
    else if (id === 'close-panel') g.panel = null;
    else if (id === 'wait') waitForLight();
    else if (id.startsWith('buy:')) buy(id.slice(4));
    return;
  }
  pressAction();
});
window.addEventListener('mouseup', releaseAction);

// ---------- screenshot staging (?shot=cover|title|catch|logshop) ----------
// Deterministic real states of the game, used to take the entry screenshots.

function stageShot(name) {
  g.t = 12.6;
  const sampleLog = [
    { speciesId: 'perch', name: 'Ember Perch', kg: 0.84, cm: 31, coins: 13, rarity: 1 },
    { speciesId: 'trout', name: 'Copper Trout', kg: 1.62, cm: 44, coins: 27, rarity: 2 },
    { speciesId: 'minnow', name: 'Glass Minnow', kg: 0.21, cm: 17, coins: 5, rarity: 1 },
    { speciesId: 'carp', name: 'Mossback Carp', kg: 3.18, cm: 58, coins: 38, rarity: 2 },
    { speciesId: 'pike', name: 'Channel Pike', kg: 2.74, cm: 66, coins: 47, rarity: 3 },
    { speciesId: 'perch', name: 'Ember Perch', kg: 1.02, cm: 34, coins: 15, rarity: 1 },
  ];
  if (name === 'title') {
    g.state = 'title';
    g.castsUsed = 10; // dusk behind the title
    g.spotId = 'reeds';
  } else if (name === 'cover') {
    g.log = sampleLog;
    g.coins = 137;
    g.castsUsed = 11; // dusk, 9 casts left
    g.spotId = 'reeds';
    g.gear = { rod: 1, bait: 1, line: 1 };
    const koi = speciesById('koi');
    g.caughtFish = { speciesId: 'koi', name: 'Lantern Koi', kg: 2.86, cm: 57, coins: 96, rarity: 4 };
    g.fight = hookFish(koi, 2.86, 852);
    g.fight.distance = 12.4;
    g.fight.tension = 0.71;
    g.fight.mood = 'run';
    g.fight.stamina = 0.55;
    g.state = 'reeling';
    g.bend = 0.78;
    g.holding = false;
    say('🎣 Hooked! Something heavy…', 'Hold to reel — ease off when it runs', 99);
    ripple(762, 478, 60, 9); ripple(762, 478, 30, 9);
    splash(762, 462, 20, 1.1);
  } else if (name === 'catch') {
    g.log = [...sampleLog, { speciesId: 'koi', name: 'Lantern Koi', kg: 2.86, cm: 57, coins: 96, rarity: 4 }];
    g.coins = 233;
    g.castsUsed = 12;
    g.spotId = 'reeds';
    g.caughtFish = g.log[g.log.length - 1];
    g.state = 'caught';
    g.cardT = 99;
    splash(430, 500, 18, 1.1);
  } else if (name === 'logshop') {
    g.log = [...sampleLog, { speciesId: 'koi', name: 'Lantern Koi', kg: 2.86, cm: 57, coins: 96, rarity: 4 }];
    g.coins = 214;
    g.castsUsed = 12;
    g.spotId = 'channel';
    g.gear = { rod: 1, bait: 1, line: 0 };
    g.state = 'idle';
    g.panel = 'logshop';
  }
}

// ---------- loop ----------

if (shotMode) {
  stageShot(shotMode);
  draw();
  // Keep painting the staged frame so screenshot tools catch a settled render.
  const paint = () => { draw(); requestAnimationFrame(paint); };
  requestAnimationFrame(paint);
} else {
  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!g.panel) update(dt); else g.t += dt;
    draw();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
