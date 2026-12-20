// TURBO CAOS — físicas (unidades en metros, basadas en las de Rocket League)
import * as THREE from 'three';

export const A = { W: 81.92, L: 102.4, H: 20.44, GW: 17.86, GH: 6.43, GD: 8.8, C: 11.5 };
export const CAR = { hx: 0.42, hy: 0.18, hz: 0.59, ride: 0.32, rad: 0.72, wheel: 0.14 };
export const BALL_R = 0.93;
export const G = 6.5;
export const MAX_CAR = 23, SUPERSONIC = 21.9, MAX_BALL = 60;

const V = () => new THREE.Vector3();
const F = V(), U = V(), R = V(), T1 = V(), T2 = V(), T3 = V();
const Qi = new THREE.Quaternion(), Qd = new THREE.Quaternion();
const UP = new THREE.Vector3(0, 1, 0);
const SQ2 = Math.SQRT1_2;

// Mundo: lo modifican los eventos de caos
export function newWorld() {
  return { grav: 1, speedMul: 1, infBoost: false, ice: false, ballScale: 1, magnet: false, crazy: false, bouncy: false };
}

function lerp(a, b, t) { return a + (b - a) * t; }
const CURV = [[0, 0.69], [5, 0.398], [10, 0.235], [15, 0.1375], [17.5, 0.11], [25, 0.088]];
function curvature(s) {
  for (let i = 1; i < CURV.length; i++) if (s <= CURV[i][0]) {
    const [a, ca] = CURV[i - 1], [b, cb] = CURV[i];
    return lerp(ca, cb, (s - a) / (b - a));
  }
  return 0.088;
}

export class Car {
  constructor(team, name, bot = false) {
    this.team = team; this.name = name; this.bot = bot;
    this.p = V(); this.v = V(); this.q = new THREE.Quaternion(); this.w = V();
    this.input = { thr: 0, steer: 0, pitch: 0, yaw: 0, roll: 0, jump: false, boost: false, drift: false };
    this.spawn = { x: 0, z: 0, yaw: 0 };
    this.stats = { goals: 0, shots: 0, saves: 0, touches: 0, demos: 0 };
    this.reset(0, 0, 0);
  }
  reset(x, z, yaw) {
    this.spawn = { x, z, yaw };
    this.p.set(x, CAR.ride, z); this.v.set(0, 0, 0); this.w.set(0, 0, 0);
    this.yaw = yaw; this.q.setFromAxisAngle(UP, yaw);
    this.ground = true; this.jumped = false; this.dodged = false; this.airT = 0; this.holdT = 0;
    this.flipT = 0; this.lastJump = false; this.boost = 33.3; this.boosting = false;
    this.demoT = 0; this.sideT = 0; this.hitCd = 0; this.ceilCd = 0; this.wheelSpin = 0; this.speed = 0;
    this.supersonic = false; this.lastSteer = 0;
  }
}

export class Ball {
  constructor() { this.p = V(); this.v = V(); this.w = V(); this.rot = new THREE.Quaternion(); this.r = BALL_R; this.lastTouch = null; this.prevTouch = null; this.reset(); }
  reset(x = 0, y = BALL_R, z = 0) { this.p.set(x, y, z); this.v.set(0, 0, 0); this.w.set(0, 0, 0); this.lastTouch = null; this.prevTouch = null; }
}

function axes(car) {
  F.set(0, 0, 1).applyQuaternion(car.q);
  U.set(0, 1, 0).applyQuaternion(car.q);
  R.crossVectors(F, U);
}

export function stepCar(car, dt, world, ev) {
  if (car.demoT > 0) {
    car.demoT -= dt;
    if (car.demoT <= 0) { const s = car.spawn; const b = car.boost; car.reset(s.x, s.z, s.yaw); car.boost = 33.3; ev.respawn?.(car); }
    return;
  }
  const inp = car.input;
  const jumpPressed = inp.jump && !car.lastJump; car.lastJump = inp.jump;
  if (car.hitCd > 0) car.hitCd -= dt;
  if (car.ceilCd > 0) car.ceilCd -= dt;
  const g = G * world.grav;
  const maxS = MAX_CAR * world.speedMul;

  // Boost
  car.boosting = inp.boost && (car.boost > 0 || world.infBoost);
  if (car.boosting && !world.infBoost) car.boost = Math.max(0, car.boost - 33.3 * dt);
  if (world.infBoost) car.boost = 100;

  if (car.ground) {
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    let s = car.v.x * fx + car.v.z * fz;
    let lat = car.v.x * -fz + car.v.z * fx;
    const T = inp.thr;
    let acc = 0;
    if (T !== 0) {
      if (s * T < -0.2) acc = 35 * Math.sign(T);
      else { const as = Math.abs(s); acc = as < 14 ? T * (16 - 14.4 * as / 14) : 0; }
    } else acc = -Math.sign(s) * Math.min(5.25, Math.abs(s) / dt);
    if (car.boosting) acc += 9.92 * world.speedMul;
    s += acc * dt;
    // giro
    const drift = inp.drift;
    let yr = -inp.steer * curvature(Math.abs(s)) * s * (drift ? 1.35 : 1);
    const k = world.ice ? 0.35 : drift ? 1.3 : 16;
    lat *= Math.exp(-k * dt);
    // la velocidad sigue el rumbo viejo; al girar, el agarre lateral la acomoda (si derrapás, se desliza)
    car.v.set(fx * s - fz * lat, 0, fz * s + fx * lat);
    car.yaw += yr * dt;
    const s2 = s;
    const sp = car.v.length(); if (sp > maxS) car.v.multiplyScalar(maxS / sp);
    car.p.y = CAR.ride;
    car.q.setFromAxisAngle(UP, car.yaw);
    car.w.set(0, yr, 0);
    car.wheelSpin += s2 * dt / CAR.wheel;
    if (jumpPressed) {
      car.ground = false; car.jumped = true; car.dodged = false; car.airT = 0; car.holdT = 0.2;
      car.v.y = 2.92; car.p.y += 0.03; ev.jump?.(car);
    }
  } else {
    car.airT += dt;
    axes(car);
    if (inp.jump && car.holdT > 0 && !car.dodged) car.v.addScaledVector(U, 14.58 * dt);
    car.holdT = inp.jump ? car.holdT - dt : 0;
    // segundo salto / flip
    if (jumpPressed && !car.dodged && (car.airT < 1.25 || !car.jumped)) {
      car.dodged = true;
      const sx = inp.steer, sy = inp.pitch;
      const m = Math.hypot(sx, sy);
      if (m > 0.35) {
        const fwd = T1.set(F.x, 0, F.z); if (fwd.lengthSq() < 1e-4) fwd.set(Math.sin(car.yaw), 0, Math.cos(car.yaw)); fwd.normalize();
        const rgt = T2.set(-fwd.z, 0, fwd.x);
        const a = sy / m, b = sx / m;
        const fs = car.v.dot(fwd);
        const imp = 5.0 * (1 + 0.9 * Math.max(0, fs * a) / 23);
        car.v.addScaledVector(fwd, a * imp).addScaledVector(rgt, b * 5.0);
        if (car.v.y < 0) car.v.y = 0;
        car.flipT = 0.62;
        car.w.set(a * 10.1, 0, b * 10.1).applyQuaternion(car.q);
        ev.flip?.(car);
      } else { car.v.addScaledVector(U, 2.92); ev.jump?.(car); }
    }
    car.v.y -= g * dt;
    if (car.boosting) car.v.addScaledVector(F, 9.92 * dt * world.speedMul);
    car.v.addScaledVector(F, inp.thr * 0.667 * dt);
    // control en el aire (ejes locales: X izquierda, Y arriba, Z adelante)
    Qi.copy(car.q).invert();
    const wl = T3.copy(car.w).applyQuaternion(Qi);
    if (car.flipT > 0) {
      car.flipT -= dt;
      if (car.flipT <= 0) wl.multiplyScalar(0.12);
      wl.y += -inp.yaw * 9.11 * dt * 0.5;
    } else {
      const p = inp.pitch, y = inp.yaw, r = inp.roll;
      wl.x += (p * 12.46 - 2.8 * wl.x * (1 - Math.abs(p))) * dt;
      wl.y += (-y * 9.11 - 1.9 * wl.y * (1 - Math.abs(y))) * dt;
      wl.z += (r * 38.34 - 4.85 * wl.z) * dt;
      const l = wl.length(); if (l > 5.5) wl.multiplyScalar(5.5 / l);
    }
    car.w.copy(wl).applyQuaternion(car.q);
    const ang = car.w.length() * dt;
    if (ang > 1e-6) { Qd.setFromAxisAngle(T1.copy(car.w).normalize(), ang); car.q.premultiply(Qd).normalize(); }
    const sp = car.v.length(); const capS = Math.max(maxS, 23); if (sp > capS) car.v.multiplyScalar(capS / sp);
    car.wheelSpin += 4 * dt;
  }
  car.p.addScaledVector(car.v, dt);
  collideCarArena(car, ev);
  car.speed = car.v.length();
  car.supersonic = car.speed > SUPERSONIC * Math.min(world.speedMul, 1.2);
}

function collideCarArena(car, ev) {
  axes(car);
  const { W, L, H, GW, GH, GD, C } = A;
  const p = car.p, v = car.v;
  // Piso
  const ext = CAR.hx * Math.abs(R.y) + (CAR.hy + (U.y > 0 ? CAR.wheel : 0)) * Math.abs(U.y) + CAR.hz * Math.abs(F.y);
  if (!car.ground && p.y - ext < 0) {
    p.y = ext;
    if (U.y > (car.dodged ? 0.15 : 0.4)) {
      car.ground = true; car.jumped = false; car.dodged = false; car.flipT = 0; car.sideT = 0;
      const fx = F.x, fz = F.z; car.yaw = (fx * fx + fz * fz > 0.01) ? Math.atan2(fx, fz) : car.yaw;
      v.y = 0; car.w.set(0, 0, 0); car.p.y = CAR.ride; car.q.setFromAxisAngle(UP, car.yaw);
      ev.land?.(car);
    } else {
      if (v.y < 0) v.y = -v.y * 0.15;
      v.x *= 1 - 2.5 * 0.0083; v.z *= 1 - 2.5 * 0.0083; car.w.multiplyScalar(0.94);
      car.sideT += 1 / 120;
      if (car.sideT > 0.3) { // se da vuelta solo
        car.sideT = 0; v.y = 3.4; car.jumped = true; car.dodged = false; car.airT = 0;
        const ax = T1.crossVectors(U, UP); if (ax.lengthSq() < 1e-3) ax.copy(F); ax.normalize();
        car.w.copy(ax).multiplyScalar(7.5);
      }
    }
  }
  // Techo
  const top = CAR.hx * Math.abs(R.y) + CAR.hy * Math.abs(U.y) + CAR.hz * Math.abs(F.y);
  const inGoal = Math.abs(p.z) > L / 2;
  const ceil = inGoal ? GH : H;
  if (p.y + top > ceil) { p.y = ceil - top; if (v.y > 0) v.y = -v.y * 0.1; if (!inGoal && car.ceilCd <= 0) { car.ceilCd = 1; ev.ceiling?.(car); } }
  const r = CAR.rad;
  if (inGoal) {
    const sz = Math.sign(p.z);
    if (Math.abs(p.x) > GW / 2 - r) { p.x = Math.sign(p.x) * (GW / 2 - r); v.x *= -0.1; }
    if (Math.abs(p.z) > L / 2 + GD - r) { p.z = sz * (L / 2 + GD - r); v.z *= -0.1; }
  } else {
    if (Math.abs(p.x) > W / 2 - r) { p.x = Math.sign(p.x) * (W / 2 - r); if (v.x * p.x > 0) v.x *= -0.1; }
    const open = Math.abs(p.x) < GW / 2 - r && p.y < GH - 0.4;
    if (!open && Math.abs(p.z) > L / 2 - r) { p.z = Math.sign(p.z) * (L / 2 - r); if (v.z * p.z > 0) v.z *= -0.1; }
    // esquinas
    const sx = Math.sign(p.x) || 1, sz = Math.sign(p.z) || 1;
    const o = (W / 2 + L / 2 - C) * SQ2;
    const d = (Math.abs(p.x) + Math.abs(p.z)) * SQ2;
    if (d > o - r) {
      const e = d - (o - r); p.x -= sx * SQ2 * e; p.z -= sz * SQ2 * e;
      const vn = (v.x * sx + v.z * sz) * SQ2; if (vn > 0) { v.x -= sx * SQ2 * vn * 1.1; v.z -= sz * SQ2 * vn * 1.1; }
    }
  }
}

// ---------- Pelota ----------
function spherePlane(b, nx, ny, nz, d, e) {
  const p = b.p, v = b.v, r = b.r;
  const dist = nx * p.x + ny * p.y + nz * p.z - d;
  if (dist >= r) return false;
  const pen = r - dist; p.x += nx * pen; p.y += ny * pen; p.z += nz * pen;
  const vn = v.x * nx + v.y * ny + v.z * nz;
  if (vn < 0) {
    v.x -= (1 + e) * vn * nx; v.y -= (1 + e) * vn * ny; v.z -= (1 + e) * vn * nz;
    // fricción tangencial
    const vn2 = v.x * nx + v.y * ny + v.z * nz;
    const tx = v.x - vn2 * nx, ty = v.y - vn2 * ny, tz = v.z - vn2 * nz;
    v.x -= tx * 0.08; v.y -= ty * 0.08; v.z -= tz * 0.08;
    return -vn;
  }
  return 0.001;
}
function sphereSeg(b, ax, ay, az, bx, by, bz, e) {
  const p = b.p;
  const dx = bx - ax, dy = by - ay, dz = bz - az;
  let t = ((p.x - ax) * dx + (p.y - ay) * dy + (p.z - az) * dz) / (dx * dx + dy * dy + dz * dz);
  t = Math.max(0, Math.min(1, t));
  const cx = ax + dx * t, cy = ay + dy * t, cz = az + dz * t;
  let nx = p.x - cx, ny = p.y - cy, nz = p.z - cz;
  const l = Math.hypot(nx, ny, nz);
  if (l >= b.r || l < 1e-6) return 0;
  nx /= l; ny /= l; nz /= l;
  return spherePlane(b, nx, ny, nz, nx * cx + ny * cy + nz * cz, e);
}

// curva invisible entre piso y pared: la pelota sube por la pared en vez de trabarse
function fillet(b, nx, nz, d, e) {
  const Rc = 1.7, p = b.p, v = b.v;
  const dw = nx * p.x + nz * p.z - d;
  const a = dw - Rc, c = p.y - Rc;
  if (a >= 0 || c >= 0) return 0;
  const l = Math.hypot(a, c), lim = Rc - b.r;
  if (l <= lim) return 0;
  const ux = nx * (-a / l), uy = -c / l, uz = nz * (-a / l);
  const pen = l - lim; p.x += ux * pen; p.y += uy * pen; p.z += uz * pen;
  const vn = v.x * ux + v.y * uy + v.z * uz;
  if (vn < 0) { v.x -= (1 + e) * vn * ux; v.y -= (1 + e) * vn * uy; v.z -= (1 + e) * vn * uz; return -vn; }
  return 0;
}

export function stepBall(b, dt, world, ev) {
  const g = G * world.grav;
  b.r = BALL_R * world.ballScale;
  b.v.y -= g * dt;
  b.v.multiplyScalar(1 - 0.03 * dt);
  const sp = b.v.length(); if (sp > MAX_BALL) b.v.multiplyScalar(MAX_BALL / sp);
  b.p.addScaledVector(b.v, dt);
  const { W, L, H, GW, GH, GD, C } = A;
  const e = world.bouncy ? 0.95 : 0.6;
  let hit = 0;
  const p = b.p, r = b.r;
  hit = Math.max(hit, spherePlane(b, 0, 1, 0, 0, e) || 0);
  const inGoal = Math.abs(p.z) > L / 2;
  if (inGoal) {
    const s = Math.sign(p.z);
    hit = Math.max(hit, spherePlane(b, 0, -1, 0, -GH, e) || 0);
    hit = Math.max(hit, spherePlane(b, -1, 0, 0, -GW / 2, 0.3) || 0);
    hit = Math.max(hit, spherePlane(b, 1, 0, 0, -GW / 2, 0.3) || 0);
    hit = Math.max(hit, spherePlane(b, 0, 0, -s, -(L / 2 + GD), 0.2) || 0);
  } else {
    hit = Math.max(hit, spherePlane(b, 0, -1, 0, -H, e) || 0);
    hit = Math.max(hit, spherePlane(b, -1, 0, 0, -W / 2, e) || 0);
    hit = Math.max(hit, spherePlane(b, 1, 0, 0, -W / 2, e) || 0);
    const open = Math.abs(p.x) < GW / 2 && p.y < GH;
    if (!open) {
      hit = Math.max(hit, spherePlane(b, 0, 0, -1, -L / 2, e) || 0);
      hit = Math.max(hit, spherePlane(b, 0, 0, 1, -L / 2, e) || 0);
    }
    const o = (W / 2 + L / 2 - C) * SQ2;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) hit = Math.max(hit, spherePlane(b, -sx * SQ2, 0, -sz * SQ2, -o, e) || 0);
    if (p.y < 1.7) {
      fillet(b, -1, 0, -W / 2, 0.3); fillet(b, 1, 0, -W / 2, 0.3);
      if (Math.abs(p.x) > GW / 2 + 1) { fillet(b, 0, -1, -L / 2, 0.3); fillet(b, 0, 1, -L / 2, 0.3); }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) fillet(b, -sx * SQ2, -sz * SQ2, -o, 0.3);
    }
  }
  // postes y travesaño
  for (const s of [-1, 1]) {
    const z = s * L / 2;
    if (Math.abs(p.z - z) < r + 0.1) {
      hit = Math.max(hit, sphereSeg(b, -GW / 2, 0, z, -GW / 2, GH, z, 0.6));
      hit = Math.max(hit, sphereSeg(b, GW / 2, 0, z, GW / 2, GH, z, 0.6));
      const ch = sphereSeg(b, -GW / 2, GH, z, GW / 2, GH, z, 0.6);
      if (ch > 2) ev.crossbar?.(b);
      hit = Math.max(hit, ch);
    }
  }
  if (hit > 3) ev.bounce?.(b, hit);
  // giro visual
  if (p.y < r + 0.05) b.w.set(b.v.z / r, 0, -b.v.x / r);
  else b.w.multiplyScalar(1 - 0.3 * dt);
  const a = b.w.length() * dt;
  if (a > 1e-6) { Qd.setFromAxisAngle(T1.copy(b.w).normalize(), a); b.rot.premultiply(Qd); }
}

// ---------- Choques ----------
export function carBall(car, b) {
  if (car.demoT > 0) return 0;
  Qi.copy(car.q).invert();
  const lp = T1.copy(b.p).sub(car.p).applyQuaternion(Qi);
  const cx = Math.max(-CAR.hx, Math.min(CAR.hx, lp.x));
  const cy = Math.max(-CAR.hy, Math.min(CAR.hy, lp.y));
  const cz = Math.max(-CAR.hz, Math.min(CAR.hz, lp.z));
  const n = T2.set(lp.x - cx, lp.y - cy, lp.z - cz);
  let dist = n.length();
  if (dist >= b.r) return 0;
  if (dist < 1e-5) { n.copy(lp).normalize(); dist = 0; } else n.divideScalar(dist);
  n.applyQuaternion(car.q);
  b.p.addScaledVector(n, b.r - dist + 0.001);
  const rel = T3.copy(b.v).sub(car.v);
  const vn = rel.dot(n);
  const relSpeed = rel.length();
  if (vn < 0) {
    const mb = 30, mc = 180;
    const j = -(1 + 0.25) * vn / (1 / mb + 1 / mc);
    b.v.addScaledVector(n, j / mb);
    car.v.addScaledVector(n, -j / mc);
  }
  let strength = 0;
  if (car.hitCd <= 0) {
    const s = Math.min(relSpeed, 46);
    const f = s <= 5 ? 0.65 : s <= 23 ? lerp(0.65, 0.55, (s - 5) / 18) : lerp(0.55, 0.3, (s - 23) / 23);
    const dir = T1.copy(b.p).sub(car.p); dir.y *= 0.35; dir.normalize();
    b.v.addScaledVector(dir, s * f);
    car.hitCd = 0.1;
    strength = s;
  }
  return strength || 0.01;
}

export function carCar(a, b, ev) {
  if (a.demoT > 0 || b.demoT > 0) return;
  const d = T1.copy(b.p).sub(a.p);
  const dist = d.length();
  if (dist > 1.25 || dist < 1e-5) return;
  const n = d.divideScalar(dist);
  const push = (1.25 - dist) / 2;
  a.p.addScaledVector(n, -push); b.p.addScaledVector(n, push);
  const rel = T2.copy(a.v).sub(b.v).dot(n);
  if (rel <= 0) return;
  if (a.team !== b.team) {
    if (a.supersonic && a.v.dot(n) > 12) { demo(b, a, ev); return; }
    if (b.supersonic && -b.v.dot(n) > 12) { demo(a, b, ev); return; }
  }
  const dv = rel * 0.7;
  a.v.addScaledVector(n, -dv); b.v.addScaledVector(n, dv);
  if (b.ground) { b.ground = false; b.v.y += 2.5; b.jumped = true; b.dodged = true; }
  ev.bump?.(a, b, rel);
}
function demo(victim, attacker, ev) {
  victim.demoT = 2.5; attacker.stats.demos++;
  ev.demo?.(victim, attacker);
}

// ---------- Boost ----------
export function makePads() {
  const big = [[-30.72, -40.96], [30.72, -40.96], [-30.72, 40.96], [30.72, 40.96], [-35.84, 0], [35.84, 0]];
  const small = [[0, -42.24], [0, 42.24], [-17.92, -28.16], [17.92, -28.16], [-17.92, 28.16], [17.92, 28.16],
    [0, -23.04], [0, 23.04], [-9.4, -10.24], [9.4, -10.24], [-9.4, 10.24], [9.4, 10.24],
    [-30.72, -20.48], [30.72, -20.48], [-30.72, 20.48], [30.72, 20.48], [-20.48, 0], [20.48, 0], [0, 0.0001]];
  return [...big.map(([x, z]) => ({ x, z, big: true, t: 0 })), ...small.map(([x, z]) => ({ x, z, big: false, t: 0 }))];
}
export function stepPads(pads, cars, dt, ev) {
  for (const pd of pads) {
    if (pd.t > 0) { pd.t -= dt; continue; }
    for (const c of cars) {
      if (c.demoT > 0 || c.p.y > 2.5 || c.boost >= 100) continue;
      const dx = c.p.x - pd.x, dz = c.p.z - pd.z;
      const rr = pd.big ? 2.1 : 1.45;
      if (dx * dx + dz * dz < rr * rr) {
        c.boost = pd.big ? 100 : Math.min(100, c.boost + 12);
        pd.t = pd.big ? 10 : 4; ev.pad?.(c, pd); break;
      }
    }
  }
}

// Posiciones de saque (azul defiende -Z)
export const KICKOFF = [[-20.48, -25.6], [20.48, -25.6], [-2.56, -38.4], [2.56, -38.4], [0, -46.08]];
