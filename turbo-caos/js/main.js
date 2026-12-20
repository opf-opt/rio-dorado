// TURBO CAOS — juego principal
import * as THREE from 'three';
import { RoomEnvironment } from '../lib/RoomEnvironment.js';
import { A, CAR, BALL_R, Car, Ball, newWorld, stepCar, stepBall, carBall, carCar, makePads, stepPads, KICKOFF, SUPERSONIC } from './physics.js';
import { buildArena, buildPads, updatePads, makeCar, applyPaint, makeBall, Particles, makeDisk, TEAM, TEAM_HEX } from './world.js';
import { Input } from './input.js';
import { Sfx } from './audio.js';
import * as Loot from './loot.js';

export const VERSION = '1.0.0';
const $ = id => document.getElementById(id);
const S = Loot.load();
const sfx = new Sfx(); sfx.setOn(S.set.sound, S.set.vol);
const input = new Input();
const V3 = () => new THREE.Vector3();

// ---------- Calidad ----------
const QSET = {
  bajo: { pr: 1, aa: false, shadows: false, crowd: 500, parts: 1200 },
  medio: { pr: 1.5, aa: true, shadows: false, crowd: 1400, parts: 2200 },
  alto: { pr: 2, aa: true, shadows: true, crowd: 2800, parts: 3000 },
};
function qName() { return S.set.quality === 'auto' ? (input.usingTouch ? 'medio' : 'alto') : S.set.quality; }
let Q = QSET[qName()];

// ---------- Render ----------
const canvas = $('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: Q.aa, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio, Q.pr));
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = Q.shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color('#060a18');
scene.fog = new THREE.Fog('#060a18', 90, 220);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.55;
const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 400);
scene.add(new THREE.HemisphereLight(0x9cc0ff, 0x1a1020, 0.9));
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(25, 50, 15);
sun.castShadow = Q.shadows; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 60, bottom: -60, near: 1, far: 140 }); sun.shadow.bias = -0.0005;
scene.add(sun);
for (const [z, c] of [[-A.L / 2, TEAM[0]], [A.L / 2, TEAM[1]]]) { const l = new THREE.PointLight(c, 120, 45, 1.6); l.position.set(0, 6, z); scene.add(l); }

const arena = buildArena(scene, Q);
const pads = makePads();
const padMats = buildPads(scene, pads);
const parts = new Particles(scene, Q.parts);
let world = newWorld();

// ---------- Pelotas ----------
const balls = [];
function addBall(x = 0, y = BALL_R, z = 0) {
  const b = new Ball(); b.reset(x, y, z);
  b.mesh = makeBall(Q); scene.add(b.mesh.g); scene.add(b.mesh.ring);
  balls.push(b); return b;
}
function removeExtraBalls() { while (balls.length > 1) { const b = balls.pop(); scene.remove(b.mesh.g); scene.remove(b.mesh.ring); } }
addBall();

// ---------- Autos ----------
let cars = [], player = null;
function makeCarObj(team, name, bot) {
  const c = new Car(team, name, bot);
  c.mesh = makeCar(team, Q); scene.add(c.mesh.root);
  c.mesh.root.remove(c.mesh.under); scene.add(c.mesh.under);
  if (bot) c.look = randomLook(team);
  cars.push(c); return c;
}
function clearCars() { for (const c of cars) { scene.remove(c.mesh.root); scene.remove(c.mesh.under); } cars = []; }
function randomLook(team) {
  const pool = Loot.ITEMS.filter(i => i.rar !== 'secreto' && i.rar !== 'unico');
  const pick = t => { const a = pool.filter(i => i.type === t); return a[(Math.random() * a.length) | 0]; };
  return { paint: Loot.byId[team ? 'p_naranja' : 'p_azul'], wheels: pick('wheels'), trail: Loot.byId[team ? 't_naranja' : 't_azul'], boom: Loot.byId['b_clasica'] };
}
function lookOf(c) {
  if (c === player || c === show) return { paint: Loot.byId[S.eq.paint], wheels: Loot.byId[S.eq.wheels], trail: Loot.byId[S.eq.trail], boom: Loot.byId[S.eq.boom] };
  return c.look;
}
// auto de muestra en menú / garage
const show = makeCarObj(0, 'VOS', false); cars = [];
show.mesh.root.position.set(0, CAR.ride, 0);

// ---------- Estado ----------
const G = { mode: 'menu', type: '1v1', time: 240, ot: false, score: [0, 0], phase: 'idle', phaseT: 0, paused: false, ev: null, evT: 0, evNext: 40, evUsed: [], ballcam: S.set.ballcam, ceil: 0, disk: null, timeScale: 1, matchT: 0 };
const EVENTS = [
  { id: 'luna', n: '🌙 GRAVEDAD LUNAR', d: 'Todo flota. Volá.', on: w => w.grav = 0.32 },
  { id: 'multi', n: '⚽ MULTIBOLA', d: '¡3 pelotas en la cancha!', on: () => { addBall(-12, 8, 0); addBall(12, 8, 0); for (const b of balls.slice(1)) b.v.set((Math.random() - .5) * 10, 6, (Math.random() - .5) * 10); }, off: () => removeExtraBalls() },
  { id: 'boost', n: '🔥 BOOST INFINITO', d: 'No se termina nunca', on: w => w.infBoost = true },
  { id: 'gigante', n: '🌕 PELOTA GIGANTE', d: 'Tamaño XXL', on: w => w.ballScale = 2.6 },
  { id: 'turbo', n: '⚡ MODO TURBO', d: 'Velocidad máxima x1.5', on: w => w.speedMul = 1.5 },
  { id: 'hielo', n: '🧊 PISTA DE HIELO', d: 'Nadie frena', on: w => w.ice = true },
  { id: 'loca', n: '🌀 PELOTA LOCA', d: 'Cambia de dirección sola', on: w => w.crazy = true },
  { id: 'rebote', n: '🏀 SÚPER REBOTE', d: 'Todo rebota el doble', on: w => w.bouncy = true },
  { id: 'iman', n: '🧲 IMÁN', d: 'La pelota persigue al más cercano', on: w => w.magnet = true },
];

// ---------- Eventos de físicas (sonidos, partículas, estadísticas) ----------
const ev = {
  jump: c => { if (c === player) sfx.jump(); },
  flip: c => { if (c === player) sfx.flip(); },
  land: c => { if (c === player && c.v.length() > 2) dust(c.p, 6); },
  pad: (c, p) => { if (c === player) sfx.pad(p.big); },
  ceiling: c => {
    if (c !== player || G.mode !== 'play') return;
    G.ceil++;
    if (G.ceil === 3 && Loot.unlockSecret(S, 'p_fantasma')) secretFound('p_fantasma', 'Tocaste el techo 3 veces en una partida.');
  },
  bump: (a, b, rel) => { if (a === player || b === player) sfx.bounce(rel * 2); },
  demo: (v, a) => {
    sfx.demo(); explode(v.p, v.team ? TEAM[1] : TEAM[0], 220, 'demo'); shake(0.6);
    feed(`💥 ${a.name} demolió a ${v.name}`);
    if (a === player) bigMsg('¡DEMOLICIÓN!', '', 1.2, '#ff5a3a');
  },
  respawn: c => { },
  bounce: (b, s) => { if (dist2(b.p, camera.position) < 900) sfx.bounce(s); },
  crossbar: b => { sfx.tone(1400, 0.4, 'triangle', 0.15); feed('🔔 ¡Travesaño!'); },
};
function dist2(a, b) { const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z; return dx * dx + dy * dy + dz * dz; }

// ---------- Partida ----------
function startMatch(type) {
  sfx.start();
  G.type = type; clearCars(); removeExtraBalls(); world = newWorld();
  show.mesh.root.visible = false; show.mesh.under.visible = false;
  player = makeCarObj(0, S.set.name || 'VOS', false);
  if (type === '1v1') makeCarObj(1, 'BOT', true);
  if (type === '2v2') { makeCarObj(0, 'ALIADO', true); makeCarObj(1, 'BOT 1', true); makeCarObj(1, 'BOT 2', true); }
  G.time = type === 'free' ? Infinity : 240; G.ot = false; G.score = [0, 0]; G.ceil = 0; G.matchT = 0;
  G.ev = null; G.evT = 0; G.evNext = type === 'free' ? 20 : 35; G.evUsed = [];
  G.ballcam = S.set.ballcam; $('bCam').classList.toggle('on', G.ballcam);
  removeDisk();
  setMode('play');
  kickoff();
}
function kickoff() {
  removeExtraBalls();
  const b = balls[0]; b.reset(0, BALL_R, 0);
  if (G.type === 'free') { b.reset(0, 4, 0); b.v.set(0, 3, 0); }
  for (const p of pads) p.t = 0;
  const idx = [0, 1, 2, 3, 4].sort(() => Math.random() - 0.5);
  const blue = cars.filter(c => c.team === 0), orange = cars.filter(c => c.team === 1);
  blue.forEach((c, i) => { const [x, z] = G.type === 'free' ? [0, -30] : KICKOFF[idx[i]]; c.reset(x, z, Math.atan2(-x, -z)); c.ai = null; });
  orange.forEach((c, i) => { const [x, z] = KICKOFF[idx[i]]; c.reset(-x, -z, Math.atan2(x, z)); c.ai = null; });
  if (G.type === 'free') { G.phase = 'play'; return; }
  G.phase = 'countdown'; G.phaseT = 3.2; G.lastCount = 4;
  camSnap = true;
}

function physicsStep(dt) {
  const rd = input.read(S.set.autoThr);
  const frozen = G.phase === 'countdown';
  for (const c of cars) {
    if (c.bot) botThink(c, dt); else Object.assign(c.input, rd);
    if (frozen) { const i = c.input; i.thr = 0; i.boost = false; i.jump = false; }
  }
  for (const c of cars) stepCar(c, dt, world, ev);
  for (let i = 0; i < cars.length; i++) for (let j = i + 1; j < cars.length; j++) carCar(cars[i], cars[j], ev);
  for (const b of balls) {
    if (frozen) { b.v.set(0, 0, 0); }
    else {
      if (world.crazy) { b.crazyT = (b.crazyT || 0) - dt; if (b.crazyT <= 0) { b.crazyT = 1.6 + Math.random(); b.v.x += (Math.random() - .5) * 26; b.v.z += (Math.random() - .5) * 26; b.v.y += 5; sparks(b.p, 40, 0x9b5cff); } }
      if (world.magnet) { let best = null, bd = 1e9; for (const c of cars) { const d = dist2(c.p, b.p); if (d < bd && c.demoT <= 0) { bd = d; best = c; } } if (best) { const d = T.copy(best.p).sub(b.p); const l = d.length(); if (l > 2) b.v.addScaledVector(d, 7 * dt / l); } }
      stepBall(b, dt, world, ev);
    }
    for (const c of cars) {
      const s = carBall(c, b);
      if (s) {
        if (b.lastTouch !== c) { b.prevTouch = b.lastTouch; }
        b.lastTouch = c;
        if (s > 0.5) {
          c.stats.touches++;
          const goalZ = c.team === 0 ? A.L / 2 : -A.L / 2;
          if (Math.sign(b.v.z) === Math.sign(goalZ) && Math.abs(b.v.z) > 12 && Math.abs(goalZ - b.p.z) < 40) c.stats.shots++;
          if (c === player || dist2(c.p, camera.position) < 400) sfx.hit(s);
          if (s > 12) sparks(b.p, Math.min(60, s * 2), 0xffffff);
          if (c === player && s > 18) shake(Math.min(0.35, s / 100));
        }
      }
    }
  }
  stepPads(pads, cars, dt, ev);
  // goles
  if (G.phase === 'play') {
    for (const b of balls) {
      if (Math.abs(b.p.z) > A.L / 2 + b.r) { goal(b, b.p.z > 0 ? 0 : 1); break; }
    }
  }
  // disco misterioso
  if (G.disk && player.demoT <= 0) {
    if (G.disk.position.distanceTo(player.p) < 2.4) {
      const got = Loot.unlockSecret(S, 'p_agencia');
      explode(G.disk.position, new THREE.Color('#ff1a1a'), 160);
      removeDisk();
      if (got) secretFound('p_agencia', 'ARCHIVO DISCO-07 RECUPERADO. No deberías tener esto…');
      else feed('📀 Otro disco… alguien los está dejando acá.');
    }
  }
}
const T = V3(), T2 = V3();

function goal(b, team) {
  if (G.phase !== 'play') return;
  G.score[team]++;
  let scorer = b.lastTouch && b.lastTouch.team === team ? b.lastTouch : (b.prevTouch && b.prevTouch.team === team ? b.prevTouch : null);
  const speed = b.v.length() * 3.6;
  if (scorer) scorer.stats.goals++;
  const look = scorer ? lookOf(scorer) : null;
  const boomItem = look ? look.boom : Loot.byId.b_clasica;
  explodeGoal(b.p.clone(), boomItem, TEAM[team]);
  sfx.goal(); shake(1);
  flash(TEAM_HEX[team]);
  const who = scorer ? scorer.name : (b.lastTouch ? `En contra (${b.lastTouch.name})` : '');
  bigMsg('¡GOL!', `${who} · ${Math.round(speed)} km/h`, 2.6, TEAM_HEX[team]);
  b.p.set(0, -50, 0); b.v.set(0, 0, 0);
  if (scorer === player && speed > 120 && Loot.unlockSecret(S, 't_meteoro')) setTimeout(() => secretFound('t_meteoro', `Gol a ${Math.round(speed)} km/h.`), 1500);
  G.phase = 'goal'; G.phaseT = 3;
  if (G.ot) G.phaseT = 2.5;
}

function endMatch() {
  G.phase = 'over'; endEvent();
  const win = G.score[0] > G.score[1];
  const me = player.stats;
  const rows = [];
  let xp = 100; rows.push(['Partida jugada', '+100 XP']);
  if (me.goals) { xp += me.goals * 100; rows.push([`Goles (${me.goals})`, `+${me.goals * 100} XP`]); }
  if (me.demos) { xp += me.demos * 40; rows.push([`Demoliciones (${me.demos})`, `+${me.demos * 40} XP`]); }
  if (win) { xp += 250; rows.push(['Victoria', '+250 XP']); }
  let caps = 1 + (win ? 1 : 0);
  S.caps += caps; rows.push(['Cápsulas', `+${caps} 🎁`]);
  const ups = Loot.addXP(S, xp);
  if (ups) rows.push(['¡Subiste de nivel!', `Nivel ${S.lvl} · +${ups} 🎁`]);
  S.stats.matches++; if (win) S.stats.wins++; S.stats.goals += me.goals; S.stats.demos += me.demos;
  Loot.save(S);
  $('endT').textContent = win ? '¡GANASTE!' : (G.score[0] === G.score[1] ? 'EMPATE' : 'PERDISTE');
  $('endT').style.color = win ? '#7fe7ff' : '#ff8a6a';
  $('endS').innerHTML = `<span style="color:${TEAM_HEX[0]}">${G.score[0]}</span> – <span style="color:${TEAM_HEX[1]}">${G.score[1]}</span>`;
  $('endR').innerHTML = rows.map(([a, b]) => `<div>${a}<b>${b}</b></div>`).join('');
  setTimeout(() => setMode('end'), 1200);
  if (win) sfx.reveal(2);
}

// ---------- Eventos de caos ----------
function startEvent() {
  let pool = EVENTS.filter(e => !G.evUsed.includes(e.id));
  if (!pool.length) { G.evUsed = []; pool = EVENTS; }
  const e = pool[(Math.random() * pool.length) | 0];
  G.evUsed.push(e.id); G.ev = e; G.evT = 15;
  e.on(world);
  $('evtN').textContent = e.n; $('evtD').textContent = e.d; $('evt').classList.add('show');
  sfx.event(); flash('#b02cff', 0.35);
  if (e.id === 'luna' && Math.random() < 0.7) spawnDisk();
}
function endEvent() {
  if (!G.ev) return;
  G.ev.off?.(world);
  const keep = world; world = newWorld();
  G.ev = null; $('evt').classList.remove('show');
  removeDisk();
}
function spawnDisk() {
  const d = makeDisk();
  const sx = Math.random() < .5 ? -1 : 1, sz = Math.random() < .5 ? -1 : 1;
  d.position.set(sx * 26, 13 + Math.random() * 4, sz * 36);
  scene.add(d); G.disk = d;
  setTimeout(() => { if (G.disk) feed('📡 Señal desconocida detectada…'); }, 2500);
}
function removeDisk() { if (G.disk) { scene.remove(G.disk); G.disk = null; } }

function secretFound(id, why) {
  const it = Loot.byId[id];
  sfx.reveal(5); flash('#ffffff', 0.6);
  bigMsg('🔓 SECRETO', it.name, 3.2, '#ffffff');
  feed(`🔓 ${it.name}: ${why}`, 6000);
  Loot.save(S);
}

// ---------- IA ----------
function botThink(c, dt) {
  const inp = c.input; const diff = S.set.diff;
  const ai = c.ai || (c.ai = { seq: null, t: 0, stuck: 0, rev: 0, react: 0 });
  inp.jump = false; inp.boost = false; inp.drift = false; inp.pitch = 0; inp.roll = 0; inp.yaw = 0;
  if (c.demoT > 0) return;
  // pelota más cercana
  let b = balls[0], bd = 1e9; for (const bb of balls) { const d = dist2(bb.p, c.p); if (d < bd) { bd = d; b = bb; } }
  const own = c.team === 0 ? -A.L / 2 : A.L / 2, tgt = -own, side = Math.sign(tgt);
  const dBall = Math.sqrt(bd);
  const t = Math.min(1.3, dBall / Math.max(12, c.speed + 6));
  const P = T.copy(b.p).addScaledVector(b.v, t);
  P.x = Math.max(-A.W / 2 + 2, Math.min(A.W / 2 - 2, P.x)); P.z = Math.max(-A.L / 2 - 1, Math.min(A.L / 2 + 1, P.z));
  let go = true;
  for (const m of cars) if (m !== c && m.team === c.team && m.demoT <= 0 && m.p.distanceTo(b.p) < dBall - 4) go = false;
  let tx, tz;
  const ahead = (P.z - c.p.z) * side;
  const kickoffish = Math.abs(b.p.x) < 0.5 && Math.abs(b.p.z) < 0.5 && b.v.lengthSq() < 0.1;
  if (kickoffish && go) { tx = 0; tz = 0; }
  else if (!go) { tx = P.x * 0.35; tz = own * 0.62; }
  else if (ahead < -1.5) { tx = P.x + (c.p.x < P.x ? -7 : 7); tz = P.z - side * 9; }
  else {
    const dx = P.x - 0, dz = P.z - tgt; const l = Math.hypot(dx, dz) || 1;
    const off = Math.max(0.6, Math.min(4, dBall / 5));
    tx = P.x + dx / l * off; tz = P.z + dz / l * off;
    if (dBall < 5) { tx = P.x; tz = P.z; }
  }
  const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
  const dx = tx - c.p.x, dz = tz - c.p.z;
  const dist = Math.hypot(dx, dz);
  const ang = Math.atan2(dx * -fz + dz * fx, dx * fx + dz * fz); // + = derecha
  let steer = Math.max(-1, Math.min(1, ang * 3)), thr = 1;
  if (Math.abs(ang) > 2.2 && dist < 12) { thr = -1; steer = -steer; }
  if (Math.abs(ang) > 1.3 && c.speed > 9) inp.drift = true;
  const maxThr = [0.8, 1, 1][diff];
  // atascado
  if (c.speed < 1.2 && c.ground && !kickoffish) ai.stuck += dt; else ai.stuck = 0;
  if (ai.stuck > 1.2) { ai.rev = 0.8; ai.stuck = 0; }
  if (ai.rev > 0) { ai.rev -= dt; thr = -1; steer = -steer; }
  inp.thr = thr * maxThr; inp.steer = steer;
  // boost
  const boostOk = [0.25, 0.6, 1][diff];
  if (Math.abs(ang) < 0.3 && c.speed < 22.5 && thr > 0 && (dist > 9 || dBall < 6 || kickoffish) && Math.random() < boostOk) inp.boost = true;
  // secuencias de salto / flip
  if (ai.seq) {
    ai.t += dt; const s = ai.seq;
    if (s === 'flip') {
      if (ai.t < 0.07) inp.jump = true; else if (ai.t < 0.12) inp.jump = false;
      else if (ai.t < 0.18) { inp.jump = true; inp.pitch = 1; inp.steer = Math.max(-1, Math.min(1, ang * 1.5)); }
      else ai.seq = null;
    } else if (s === 'air') {
      inp.jump = ai.t < 0.22; inp.boost = ai.t > 0.15 && diff === 2 && b.p.y > 4;
      const hd = Math.hypot(b.p.x - c.p.x, b.p.z - c.p.z);
      if (ai.t > 0.35 && ai.t < 0.42 && hd < 2.8 && Math.abs(b.p.y - c.p.y) < 2) { inp.jump = true; inp.pitch = 1; }
      if (ai.t > 1.3 || c.ground && ai.t > 0.3) ai.seq = null;
    }
    return;
  }
  if (!c.ground) return;
  ai.react -= dt; if (ai.react > 0) return;
  const hd = Math.hypot(b.p.x - c.p.x, b.p.z - c.p.z);
  if (go && diff >= 1 && kickoffish && hd < 7.5 && c.speed > 12) { ai.seq = 'flip'; ai.t = 0; return; }
  if (go && b.p.y > 2.3 && b.p.y < [3.6, 5.5, 8.5][diff] && hd < b.p.y * 1.2 + 1.5 && Math.abs(ang) < 0.45 && ahead > -1) { ai.seq = 'air'; ai.t = 0; return; }
  if (go && diff >= 1 && hd < 3.6 && b.p.y < 2.2 && Math.abs(ang) < 0.25 && c.speed > 9 && ahead > 0 && Math.random() < 0.5) { ai.seq = 'flip'; ai.t = 0; return; }
  if (diff === 0) ai.react = 0.25 + Math.random() * 0.3;
}

// ---------- Efectos ----------
const _col = new THREE.Color();
function sparks(p, n, hex) {
  _col.set(hex);
  for (let i = 0; i < n; i++) parts.emit(p.x, p.y, p.z, (Math.random() - .5) * 14, Math.random() * 9, (Math.random() - .5) * 14, _col.r, _col.g, _col.b, 0.35, 0.4 + Math.random() * 0.4, 9);
}
function dust(p, n) { for (let i = 0; i < n; i++) parts.emit(p.x, 0.1, p.z, (Math.random() - .5) * 4, Math.random() * 2, (Math.random() - .5) * 4, 0.5, 0.55, 0.7, 0.5, 0.5); }
function explode(p, col, n, kind) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, u = Math.random() * 2 - 1, s = 4 + Math.random() * 12, r = Math.sqrt(1 - u * u);
    parts.emit(p.x, p.y, p.z, Math.cos(a) * r * s, u * s + 3, Math.sin(a) * r * s, col.r, col.g, col.b, 0.5 + Math.random() * 0.6, 0.8 + Math.random() * 0.7, 5);
  }
  for (let i = 0; i < n / 4; i++) parts.emit(p.x, p.y, p.z, (Math.random() - .5) * 6, Math.random() * 5, (Math.random() - .5) * 6, 1, 1, 1, 1.4, 0.4, 0);
}
function explodeGoal(p, item, teamCol) {
  const fx = item.fx;
  const n = fx === 'bigbang' ? 1400 : fx === 'big' || fx === 'nova' ? 800 : 500;
  const multi = item.color === 'multi';
  const base = item.color && !multi ? new THREE.Color(item.color) : teamCol;
  p.z = Math.sign(p.z) * (A.L / 2 + 2); p.y = Math.max(p.y, 2);
  const pull = fx === 'blackhole' ? p.clone() : null;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 6.283, u = Math.random() * 2 - 1, r = Math.sqrt(1 - u * u);
    const s = (fx === 'nova' || fx === 'bigbang' ? 14 : 8) + Math.random() * 18;
    if (multi) _col.setHSL(Math.random(), 1, 0.55); else _col.copy(base).offsetHSL((Math.random() - .5) * 0.06, 0, (Math.random() - .5) * 0.2);
    parts.emit(p.x, p.y, p.z, Math.cos(a) * r * s, u * s + 4, Math.sin(a) * r * s, _col.r, _col.g, _col.b, 0.6 + Math.random() * 0.9, 1 + Math.random() * 1.4, pull ? 0 : 4, pull && Math.random() < 0.8 ? pull : null);
  }
  if (fx === 'nova' || fx === 'bigbang') for (let i = 0; i < 200; i++) { const a = Math.random() * 6.283; parts.emit(p.x, p.y, p.z, Math.cos(a) * 30, (Math.random() - .5) * 3, Math.sin(a) * 30, 1, 1, 1, 1.2, 0.9, 0); }
}
let shakeA = 0;
function shake(a) { shakeA = Math.max(shakeA, a); }
function flash(hex, a = 0.5) {
  const f = $('flash'); f.style.transition = 'none'; f.style.background = `radial-gradient(circle, ${hex}cc, ${hex}00 70%)`; f.style.opacity = a;
  requestAnimationFrame(() => { f.style.transition = 'opacity .8s'; f.style.opacity = 0; });
}
let msgTimer = 0;
function bigMsg(t, sub, dur = 2, color = '#fff') {
  const m = $('msg'); m.textContent = t; m.style.color = color; m.classList.remove('show'); void m.offsetWidth; m.classList.add('show');
  $('sub').textContent = sub || ''; $('sub').classList.toggle('show', !!sub);
  clearTimeout(msgTimer); msgTimer = setTimeout(() => { m.classList.remove('show'); $('sub').classList.remove('show'); }, dur * 1000);
}
function feed(t, ms = 3500) {
  const f = $('feed'); const d = document.createElement('div'); d.textContent = t; f.prepend(d);
  while (f.children.length > 4) f.lastChild.remove();
  setTimeout(() => d.remove(), ms);
}
function toast(t, ms = 2600) { const e = $('toast'); e.textContent = t; e.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('show'), ms); }

// ---------- Visuales por cuadro ----------
const nozzle = V3(), tmpQ = new THREE.Quaternion();
function syncCar(c, dt, now) {
  const m = c.mesh;
  const vis = c.demoT <= 0;
  m.root.visible = vis; m.under.visible = vis;
  if (!vis) return;
  m.root.position.copy(c.p); m.root.quaternion.copy(c.q);
  for (const w of m.wheels) { w.spin.rotation.x = c.wheelSpin; if (w.front) w.g.rotation.y = -c.input.steer * 0.45; }
  const lk = lookOf(c);
  applyPaint(m, lk.paint, lk.wheels, now);
  const h = c.p.y;
  m.under.position.set(c.p.x, 0.03, c.p.z); m.under.material.opacity = Math.max(0, 0.55 - h * 0.12);
  // boost
  m.flame.visible = c.boosting;
  if (c.boosting) {
    m.flame.scale.set(1, 1, 0.8 + Math.random() * 0.6);
    const tr = lk.trail;
    if (tr.fx === 'rainbow') _col.setHSL((now * 0.6) % 1, 1, 0.55);
    else if (tr.fx === 'glitch') _col.setHSL(Math.random(), 1, 0.5);
    else _col.set(tr.color);
    m.flameMat.color.copy(_col);
    nozzle.set(0, 0.06, -0.8).applyQuaternion(c.q).add(c.p);
    const n = tr.fx === 'big' || tr.fx === 'comet' || tr.fx === 'meteor' ? 4 : 2;
    for (let i = 0; i < n; i++) {
      const sp = 1.5;
      parts.emit(nozzle.x + (Math.random() - .5) * 0.15, nozzle.y + (Math.random() - .5) * 0.15, nozzle.z + (Math.random() - .5) * 0.15,
        c.v.x * 0.3 + (Math.random() - .5) * sp, c.v.y * 0.3 + (Math.random() - .5) * sp, c.v.z * 0.3 + (Math.random() - .5) * sp,
        _col.r, _col.g, _col.b, tr.fx === 'comet' ? 0.9 : 0.55, tr.fx === 'meteor' ? 0.9 : 0.45);
      if (tr.fx === 'meteor' && Math.random() < 0.5) parts.emit(nozzle.x, nozzle.y, nozzle.z, (Math.random() - .5) * 3, Math.random() * 2, (Math.random() - .5) * 3, 1, 0.8, 0.3, 0.3, 0.6, 3);
    }
  }
  if (c.supersonic && Math.random() < 0.6) { nozzle.set((Math.random() - .5) * 0.8, 0.1, -0.5).applyQuaternion(c.q).add(c.p); parts.emit(nozzle.x, nozzle.y, nozzle.z, 0, 0, 0, 0.8, 0.9, 1, 0.25, 0.35); }
}
function syncBall(b, now) {
  const m = b.mesh; m.g.visible = b.p.y > -10;
  m.g.position.copy(b.p); m.g.quaternion.copy(b.rot); m.g.scale.setScalar(b.r);
  m.ring.position.set(b.p.x, 0.04, b.p.z); m.ring.scale.setScalar(b.r * (1 + b.p.y * 0.04));
  m.ring.material.opacity = Math.max(0.08, 0.45 - b.p.y * 0.02); m.ring.visible = m.g.visible;
  const sp = b.v.length();
  m.edges.material.color.setHSL(0.53 - Math.min(0.5, sp / 120), 1, 0.6);
}

// ---------- Cámara ----------
const cam = { pos: new THREE.Vector3(0, 6, -40), look: V3() };
let camSnap = true;
function updateCamera(dt, now) {
  const W = innerWidth, H = innerHeight, asp = W / H;
  camera.aspect = asp;
  if (G.mode === 'play' || G.mode === 'pause' || G.mode === 'end') {
    const c = player, b = balls[0];
    const ballOk = b.p.y > -10;
    const dir = T2;
    if (G.ballcam && ballOk) { dir.set(b.p.x - c.p.x, 0, b.p.z - c.p.z); if (dir.lengthSq() < 1) dir.set(Math.sin(c.yaw), 0, Math.cos(c.yaw)); }
    else if (c.ground || c.speed < 4) dir.set(Math.sin(c.yaw), 0, Math.cos(c.yaw));
    else dir.set(c.v.x, 0, c.v.z);
    dir.normalize();
    const dist = 3.2 + (c.supersonic ? 0.35 : 0), h = 1.3;
    const want = T.copy(c.p).addScaledVector(dir, -dist); want.y = c.p.y + h;
    if (G.ballcam && ballOk) want.y += Math.max(0, Math.min(1.6, (b.p.y - c.p.y) * 0.12));
    const inGoal = Math.abs(want.z) > A.L / 2;
    want.x = Math.max(-A.W / 2 + 0.4, Math.min(A.W / 2 - 0.4, want.x));
    want.z = Math.max(-A.L / 2 - (inGoal ? A.GD - 0.5 : 0) + 0.4, Math.min(A.L / 2 + (inGoal ? A.GD - 0.5 : 0) - 0.4, want.z));
    want.y = Math.max(0.5, Math.min((inGoal ? A.GH : A.H) - 0.4, want.y));
    const k = camSnap ? 1 : 1 - Math.exp(-14 * dt);
    cam.pos.lerp(want, k);
    const lookWant = (G.ballcam && ballOk) ? T.copy(c.p).lerp(b.p, 0.32).add({ x: 0, y: 0.6, z: 0 }) : T.copy(c.p).addScaledVector(dir, 3).add({ x: 0, y: 0.8, z: 0 });
    if (G.ballcam && ballOk) lookWant.y = Math.min(lookWant.y, c.p.y + 5);
    cam.look.lerp(lookWant, camSnap ? 1 : 1 - Math.exp(-16 * dt));
    camSnap = false;
    const hf = 100 * Math.PI / 180 + (c.supersonic ? 0.1 : 0);
    const vf = 2 * Math.atan(Math.tan(hf / 2) / Math.max(1, asp)) * 180 / Math.PI;
    camera.fov += (Math.min(85, vf) - camera.fov) * Math.min(1, dt * 5);
  } else {
    // menú: vuelta alrededor del auto
    const garage = G.mode === 'garage';
    const r = garage ? 3.1 : 4.6, a = now * 0.25;
    const off = garage ? -0.9 : -1.6;
    cam.pos.set(Math.sin(a) * r, garage ? 1.3 : 1.8, Math.cos(a) * r);
    cam.look.set(0, 0.35, 0);
    // corre el auto hacia la derecha de la pantalla
    T.set(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(off);
    cam.pos.add(T); cam.look.add(T);
    camera.fov = asp < 1.2 ? 60 : 42;
    camSnap = true;
  }
  camera.position.copy(cam.pos);
  if (shakeA > 0) { camera.position.x += (Math.random() - .5) * shakeA * 0.6; camera.position.y += (Math.random() - .5) * shakeA * 0.6; shakeA = Math.max(0, shakeA - dt * 2); }
  camera.lookAt(cam.look);
  camera.updateProjectionMatrix();
}

// ---------- HUD ----------
let lastHud = {};
function setTxt(id, v) { if (lastHud[id] !== v) { lastHud[id] = v; $(id).textContent = v; } }
function fmtTime(t) { t = Math.max(0, Math.ceil(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; }
function updateHUD() {
  setTxt('sB', String(G.score[0])); setTxt('sO', String(G.score[1]));
  setTxt('sT', G.type === 'free' ? 'LIBRE' : G.ot ? '+' + fmtTime(G.otT) : fmtTime(G.time));
  $('sT').classList.toggle('ot', G.ot);
  const bst = Math.round(player.boost);
  setTxt('boostN', String(bst));
  if (lastHud.arc !== bst) { lastHud.arc = bst; $('boostArc').setAttribute('stroke-dasharray', `${bst * 1.98} 264`); }
  setTxt('spd', String(Math.round(player.speed * 3.6)));
  setTxt('ssTxt', player.supersonic ? 'SUPERSÓNICO' : '');
  $('speed').classList.toggle('ss', player.supersonic);
  if (G.ev) $('evtBar').firstElementChild.style.width = (G.evT / 15 * 100) + '%';
  if (S.set.inputs) {
    const i = player.input;
    $('iStick').firstElementChild.style.transform = `translate(calc(-50% + ${i.steer * 18}px), calc(-50% + ${-i.pitch * 18}px))`;
    $('iJ').classList.toggle('on', i.jump); $('iB').classList.toggle('on', i.boost); $('iD').classList.toggle('on', i.drift);
  }
}

// ---------- Bucle ----------
const STEP = 1 / 120;
let last = performance.now(), acc = 0, fpsN = 0, fpsT = 0;
function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = nowMs / 1000;
  let dt = Math.min(0.1, (nowMs - last) / 1000); last = nowMs;
  fpsN++; fpsT += dt; if (fpsT > 0.5) { if (S.set.fps) $('fps').textContent = Math.round(fpsN / fpsT) + ' FPS'; fpsN = 0; fpsT = 0; }
  const touchNow = input.usingTouch;
  if (touchNow !== lastHud.touch) { lastHud.touch = touchNow; document.body.classList.toggle('touchUI', touchNow); showTouch(); }

  if (G.mode === 'play') {
    // teclas de sistema
    if (input.pressed('Escape') || input.pressed('KeyP') || input.padEdges?.pause) { pause(); }
    if (input.pressed('KeyY') || input.pressed('Tab') || input.padEdges?.cam) toggleCam();
    if (G.type === 'free' && (input.pressed('KeyR') || input.padEdges?.reset)) kickoff();
    acc += dt * G.timeScale;
    let n = 0;
    while (acc >= STEP && n < 12) { physicsStep(STEP); acc -= STEP; n++; }
    if (n >= 12) acc = 0;
    tickMatch(dt);
    updateHUD();
    sfx.engine(player.speed, player.boosting, player.demoT <= 0);
  } else {
    sfx.engine(0, false, false);
    if (G.mode === 'pause' && (input.pressed('Escape') || input.padEdges?.pause)) resume();
    input.read(false);
  }
  // visuales
  if (G.mode === 'menu' || G.mode === 'garage') {
    show.mesh.root.visible = true; show.mesh.under.visible = true;
    show.p.set(0, CAR.ride, 0); show.q.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, 0.6); show.boosting = false; show.supersonic = false;
    show.wheelSpin = 0; syncCar(show, dt, now);
    for (const b of balls) b.mesh.g.visible = b.mesh.ring.visible = false;
  } else {
    for (const c of cars) syncCar(c, dt, now);
    for (const b of balls) syncBall(b, now);
  }
  if (G.disk) { G.disk.rotation.y = now * 2; G.disk.position.y += Math.sin(now * 2) * 0.005; G.disk.userData.halo.lookAt(camera.position); G.disk.userData.led.visible = Math.sin(now * 10) > 0; }
  updatePads(pads, padMats, now);
  parts.update(dt);
  updateCamera(dt, now);
  if (fpsN % 2 === 0) arena.crowd.material.opacity = 0.75 + Math.sin(now * 7) * 0.1;
  renderer.render(scene, camera);
}

function tickMatch(dt) {
  if (G.phase === 'countdown') {
    G.phaseT -= dt;
    const n = Math.ceil(G.phaseT);
    if (n !== G.lastCount && n <= 3 && n >= 1) { G.lastCount = n; bigMsg(String(n), '', 0.8); sfx.beep(false); }
    if (G.phaseT <= 0) { G.phase = 'play'; bigMsg('¡YA!', '', 0.7, '#7fe7ff'); sfx.beep(true); }
    return;
  }
  if (G.phase === 'goal') {
    G.phaseT -= dt;
    if (G.phaseT <= 0) {
      if (G.ot || (G.time <= 0 && G.score[0] !== G.score[1])) endMatch();
      else kickoff();
    }
    return;
  }
  if (G.phase !== 'play') return;
  G.matchT += dt;
  if (G.type !== 'free') {
    if (G.ot) G.otT += dt;
    else {
      G.time -= dt;
      if (G.time <= 0) {
        G.time = 0;
        if (G.score[0] === G.score[1]) { G.ot = true; G.otT = 0; bigMsg('ALARGUE', 'El próximo gol gana', 2.2, '#ffd23a'); kickoffSoon(); }
        else endMatch();
        return;
      }
    }
  }
  // caos
  if (S.set.chaos) {
    if (G.ev) { G.evT -= dt; if (G.evT <= 0) endEvent(); }
    else { G.evNext -= dt; if (G.evNext <= 0) { startEvent(); G.evNext = G.type === 'free' ? 25 : 40; } }
  }
}
function kickoffSoon() { G.phase = 'goal'; G.phaseT = 2.2; endEvent(); }

// ---------- Pantallas ----------
const SCREENS = ['menu', 'garage', 'settings', 'pause', 'end', 'caps'];
let backTo = 'menu';
function setMode(m) {
  G.mode = m;
  for (const s of SCREENS) $(s).classList.toggle('hide', s !== m);
  const inGame = m === 'play';
  $('hud').classList.toggle('hide', !(m === 'play' || m === 'pause'));
  $('inputs').classList.toggle('hide', !S.set.inputs); $('fps').classList.toggle('hide', !S.set.fps);
  showTouch();
  if (m === 'menu' || m === 'garage') {
    clearCars(); removeExtraBalls(); world = newWorld(); G.ev = null; $('evt').classList.remove('show'); removeDisk();
    show.mesh.root.visible = true;
    refreshMenu();
  }
  if (m === 'garage') renderGarage();
  if (m === 'caps') renderCaps();
  if (m === 'settings') renderSettings();
}
function showTouch() {
  const on = G.mode === 'play' && input.usingTouch;
  $('touch').classList.toggle('hide', !on);
  document.documentElement.style.setProperty('--ts', S.set.touchSize);
}
function pause() { if (G.mode !== 'play') return; setMode('pause'); }
function resume() { setMode('play'); last = performance.now(); acc = 0; }
function toggleCam() { G.ballcam = !G.ballcam; $('bCam').classList.toggle('on', G.ballcam); }
function refreshMenu() {
  setTxt('mLvl', String(S.lvl));
  $('mXp').style.width = (S.xp / Loot.xpNeed(S.lvl) * 100) + '%';
  $('mXpT').textContent = `${S.xp} / ${Loot.xpNeed(S.lvl)} XP`;
  $('capN').textContent = S.caps; $('capN').style.display = S.caps ? '' : 'none';
  $('ver').textContent = `v${VERSION} · ${S.stats.matches} partidas · ${S.stats.wins} victorias · ${S.stats.goals} goles`;
}

document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
  sfx.start(); sfx.click();
  const g = b.dataset.go;
  if (g === '1v1' || g === '2v2' || g === 'free') startMatch(g);
  else { backTo = 'menu'; setMode(g); }
}));
document.querySelectorAll('[data-back]').forEach(b => b.addEventListener('click', () => { sfx.click(); setMode(backTo === 'pause' ? 'pause' : 'menu'); }));
$('bPause').addEventListener('touchstart', e => { e.preventDefault(); pause(); }, { passive: false });
$('bPause').addEventListener('click', pause);
$('bCam').addEventListener('touchstart', e => { e.preventDefault(); toggleCam(); }, { passive: false });
$('pRes').onclick = () => { sfx.click(); resume(); };
$('pSet').onclick = () => { sfx.click(); backTo = 'pause'; setMode('settings'); };
$('pRestart').onclick = () => { sfx.click(); endEvent(); startMatch(G.type); };
$('pQuit').onclick = () => { sfx.click(); endEvent(); setMode('menu'); };
$('eMenu').onclick = () => { sfx.click(); setMode('menu'); };
$('eAgain').onclick = () => { sfx.click(); startMatch(G.type); };
$('eCaps').onclick = () => { sfx.click(); backTo = 'menu'; setMode('caps'); };
document.addEventListener('visibilitychange', () => { if (document.hidden && G.mode === 'play' && G.type !== 'free') pause(); });

// ---------- Garage ----------
let gTab = 'paint';
function swatch(it) {
  if (it.fx === 'rainbow') return 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)';
  if (it.color === 'multi') return 'conic-gradient(#ff2e63,#ffae1a,#3dff7a,#26d4ff,#b15cff,#ff2e63)';
  if (it.color == null) return `linear-gradient(90deg,${TEAM_HEX[0]} 50%,${TEAM_HEX[1]} 50%)`;
  if (it.fx === 'glitch') return `repeating-linear-gradient(90deg,#00ff99 0 4px,#ff00aa 4px 8px,#000 8px 10px)`;
  if (it.fx === 'galaxy') return 'radial-gradient(circle at 30% 30%,#b15cff,#120a2a)';
  if (it.fx === 'lava') return 'radial-gradient(circle,#ffb02e,#ff3d00,#3a0d02)';
  return it.color;
}
function itemCard(it, owned, eq) {
  const r = Loot.RAR[it.rar];
  const secret = it.rar === 'secreto' && !owned;
  return `<button class="item ${owned ? '' : 'lock'} ${eq ? 'eq' : ''}" data-id="${it.id}" style="border-color:${eq ? '#fff' : r.c + '55'};background:linear-gradient(160deg,${r.c}22,rgba(255,255,255,.03))">
    <div class="sw" style="background:${secret ? '#222' : swatch(it)}"></div>${owned > 1 ? `<span class="cnt">x${owned}</span>` : ''}
    <div class="n">${secret ? '???' : it.name}</div><div class="r ${it.rar === 'unico' ? 'rainbow' : ''}" style="color:${r.c}">${r.n}</div></button>`;
}
function renderGarage() {
  $('gTabs').innerHTML = Object.entries(Loot.TYPES).map(([k, n]) => `<button class="tab ${k === gTab ? 'on' : ''}" data-t="${k}">${n}</button>`).join('');
  $('gTabs').querySelectorAll('.tab').forEach(b => b.onclick = () => { sfx.click(); gTab = b.dataset.t; renderGarage(); });
  const order = Object.keys(Loot.RAR);
  const list = Loot.ITEMS.filter(i => i.type === gTab).sort((a, b) => (!!S.owned[b.id] - !!S.owned[a.id]) || order.indexOf(b.rar) - order.indexOf(a.rar));
  $('gGrid').innerHTML = list.map(it => itemCard(it, S.owned[it.id] || 0, S.eq[gTab] === it.id)).join('');
  $('gGrid').querySelectorAll('.item').forEach(b => b.onclick = () => {
    const id = b.dataset.id; if (!S.owned[id]) { toast('Todavía no lo tenés: abrí cápsulas 🎁'); return; }
    S.eq[gTab] = id; Loot.save(S); sfx.click(); renderGarage();
    if (gTab === 'trail' || gTab === 'boom') previewFx(gTab, Loot.byId[id]);
  });
}
function previewFx(type, it) {
  if (type === 'boom') explodeGoal(new THREE.Vector3(0, 2, 0), it, TEAM[0]);
}

// ---------- Cápsulas ----------
let reelBusy = false, lastWon = null;
function renderCaps() {
  $('capLeft').textContent = S.caps;
  $('capOpen').textContent = S.caps ? '🎁 ABRIR' : 'Jugá partidas para ganar más';
  $('capOpen').disabled = !S.caps || reelBusy;
  if (!reelBusy && !lastWon) { $('capRes').innerHTML = '<div class="tt">Cada cápsula trae una pintura, ruedas, estela o explosión.<br>Rarezas: Común · Raro · Épico · Legendario · MÍTICO · ÚNICO</div>'; $('reel').innerHTML = ''; }
}
function randomForReel() {
  const pool = Loot.ITEMS.filter(i => i.rar !== 'secreto');
  const w = it => ({ comun: 30, raro: 18, epico: 10, legendario: 6, mitico: 3, unico: 1 })[it.rar];
  const tot = pool.reduce((a, i) => a + w(i), 0); let x = Math.random() * tot;
  for (const i of pool) if ((x -= w(i)) <= 0) return i; return pool[0];
}
$('capOpen').onclick = () => {
  if (reelBusy || !S.caps) return;
  sfx.start(); reelBusy = true; lastWon = null; $('capOpen').disabled = true; $('capEquip').style.display = 'none';
  $('capRes').innerHTML = '';
  const res = Loot.rollCapsule(S); Loot.save(S);
  const N = 44, WIN = 38;
  const items = Array.from({ length: N }, (_, i) => i === WIN ? res.item : randomForReel());
  const reel = $('reel');
  reel.innerHTML = items.map(it => itemCard(it, 1, false)).join('');
  reel.style.transition = 'none'; reel.style.transform = 'translateX(0)';
  const wrapW = $('reelWrap').clientWidth, cw = 120;
  const target = WIN * cw + 56 - wrapW / 2 + (Math.random() - .5) * 80;
  void reel.offsetWidth;
  const dur = 5200;
  reel.style.transition = `transform ${dur}ms cubic-bezier(.08,.6,.12,1)`;
  reel.style.transform = `translateX(${-target}px)`;
  // ticks
  let lastIdx = -1; const t0 = performance.now();
  const tick = () => {
    const m = new DOMMatrix(getComputedStyle(reel).transform); const x = -m.m41;
    const idx = Math.floor((x + wrapW / 2) / cw); if (idx !== lastIdx) { lastIdx = idx; sfx.tick(); }
    if (performance.now() - t0 < dur) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  setTimeout(() => {
    const it = res.item, r = Loot.RAR[it.rar]; const lvl = Object.keys(Loot.RAR).indexOf(it.rar);
    sfx.reveal(lvl); flash(r.c, lvl >= 3 ? 0.9 : 0.4);
    $('capRes').innerHTML = `<div class="rr ${it.rar === 'unico' || it.rar === 'mitico' ? 'rainbow' : ''}" style="color:${r.c}">${r.n}${lvl >= 3 ? '!' : ''}</div>
      <div class="nn">${it.name}</div><div class="tt">${Loot.TYPES[it.type]}${res.dup ? ` · repetido: +${res.bonus} XP` : ' · ¡NUEVO!'}${it.rar === 'unico' ? ' · solo sale una vez' : ''}</div>`;
    reelBusy = false; lastWon = it; renderCaps(); refreshMenu();
    $('capEquip').style.display = ''; $('capEquip').textContent = 'EQUIPAR';
  }, dur + 150);
};
$('capEquip').onclick = () => { if (!lastWon) return; S.eq[lastWon.type] = lastWon.id; Loot.save(S); sfx.click(); $('capEquip').textContent = '✓ EQUIPADO'; };

// ---------- Ajustes ----------
function renderSettings() {
  const s = S.set;
  const seg = (key, opts) => `<div class="seg" data-k="${key}">${opts.map(([v, n]) => `<button data-v="${v}" class="${String(s[key]) === String(v) ? 'on' : ''}">${n}</button>`).join('')}</div>`;
  const tg = key => `<div class="tg ${s[key] ? 'on' : ''}" data-tg="${key}"></div>`;
  $('setList').innerHTML = `
    <div class="set"><span>Tu nombre<small>Aparece en los goles</small></span><input id="sName" maxlength="12" value="${(s.name || 'VOS').replace(/"/g, '')}" style="background:rgba(255,255,255,.08);border:1px solid var(--line);border-radius:10px;padding:8px 10px;color:#fff;font:inherit;font-weight:800;width:140px;user-select:text;-webkit-user-select:text"></div>
    <div class="set"><span>Gráficos<small>Bajo = más FPS. Auto elige según tu equipo</small></span>${seg('quality', [['auto', 'Auto'], ['bajo', 'Bajo'], ['medio', 'Medio'], ['alto', 'Alto']])}</div>
    <div class="set"><span>Dificultad de los bots</span>${seg('diff', [[0, 'Novato'], [1, 'Normal'], [2, 'Pro']])}</div>
    <div class="set"><span>Eventos de caos<small>Un evento loco cada 40 segundos</small></span>${tg('chaos')}</div>
    <div class="set"><span>Cámara de pelota al empezar</span>${tg('ballcam')}</div>
    <div class="set"><span>Acelerar solo (táctil)<small>Tirá el joystick para abajo para frenar</small></span>${tg('autoThr')}</div>
    <div class="set"><span>Tamaño de botones (táctil)</span><input type="range" min="0.8" max="1.35" step="0.05" value="${s.touchSize}" id="sTs"></div>
    <div class="set"><span>Sonido</span><div style="display:flex;gap:10px;align-items:center"><input type="range" min="0" max="1" step="0.05" value="${s.vol}" id="sVol">${tg('sound')}</div></div>
    <div class="set"><span>Mostrar FPS</span>${tg('fps')}</div>
    <div class="set"><span>Visor de botones<small>Como en los speedruns</small></span>${tg('inputs')}</div>`;
  const L = $('setList');
  L.querySelectorAll('.seg').forEach(g => g.querySelectorAll('button').forEach(b => b.onclick = () => {
    const k = g.dataset.k; let v = b.dataset.v; if (k === 'diff') v = +v;
    s[k] = v; Loot.save(S); sfx.click(); renderSettings();
    if (k === 'quality') applyQuality();
  }));
  L.querySelectorAll('[data-tg]').forEach(t => t.onclick = () => {
    const k = t.dataset.tg; s[k] = !s[k]; Loot.save(S); sfx.click(); renderSettings();
    if (k === 'sound') sfx.setOn(s.sound, s.vol);
    $('inputs').classList.toggle('hide', !s.inputs); $('fps').classList.toggle('hide', !s.fps);
  });
  $('sVol').oninput = e => { s.vol = +e.target.value; sfx.setOn(s.sound, s.vol); Loot.save(S); };
  $('sTs').oninput = e => { s.touchSize = +e.target.value; Loot.save(S); showTouch(); };
  $('sName').onchange = e => { s.name = e.target.value.trim().slice(0, 12) || 'VOS'; Loot.save(S); if (player) player.name = s.name; };
  $('keysPC').style.display = input.usingTouch ? 'none' : '';
}
function applyQuality() {
  const nq = QSET[qName()];
  renderer.setPixelRatio(Math.min(devicePixelRatio, nq.pr));
  renderer.shadowMap.enabled = nq.shadows; sun.castShadow = nq.shadows;
  scene.traverse(o => { if (o.material) o.material.needsUpdate = true; });
  if (nq.aa !== Q.aa) toast('El suavizado de bordes se aplica la próxima vez que abras el juego');
  Q = nq; resize();
}

// ---------- Arranque ----------
function resize() { renderer.setSize(innerWidth, innerHeight, false); }
addEventListener('resize', resize); resize();
setMode('menu');
requestAnimationFrame(t => { last = t; frame(t); setTimeout(() => { $('loading').style.opacity = 0; setTimeout(() => $('loading').remove(), 500); }, 150); });
if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !location.hostname.match(/^(localhost|127\.)/) ) {
  navigator.serviceWorker.register('sw.js').catch(() => { });
  let had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('✨ Turbo Caos se actualizó. Reabrilo para ver lo nuevo.', 5000); had = true; });
}
window.__tc = { G, S, cars: () => cars, balls, startMatch, setMode, physicsStep, player: () => player, world: () => world, startEvent, camera, renderer, scene, frameOnce: (dt) => { } };
