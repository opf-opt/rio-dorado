// TURBO CAOS — gráficos
import * as THREE from 'three';
import { A, CAR, BALL_R } from './physics.js';

export const TEAM = [new THREE.Color('#2f7bff'), new THREE.Color('#ff7a1a')];
export const TEAM_HEX = ['#2f7bff', '#ff7a1a'];

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}

export function buildArena(scene, q) {
  const { W, L, H, GW, GH, GD, C } = A;
  const g = new THREE.Group(); scene.add(g);
  // Piso con líneas
  const floorTex = canvasTex(1024, 1280, (x, w, h) => {
    const grd = x.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, '#2a1408'); grd.addColorStop(0.5, '#0a0f1e'); grd.addColorStop(1, '#081633');
    x.fillStyle = grd; x.fillRect(0, 0, w, h);
    // hexágonos sutiles
    x.strokeStyle = 'rgba(255,255,255,0.045)'; x.lineWidth = 2;
    const s = 26;
    for (let yy = 0; yy < h + s; yy += s * 1.5) for (let xx = 0; xx < w + s; xx += s * Math.sqrt(3)) {
      const ox = ((yy / (s * 1.5)) % 2) * s * Math.sqrt(3) / 2;
      x.beginPath();
      for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i + Math.PI / 6; x.lineTo(xx + ox + s * Math.cos(a), yy + s * Math.sin(a)); }
      x.closePath(); x.stroke();
    }
    x.strokeStyle = 'rgba(255,255,255,0.7)'; x.lineWidth = 4;
    x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
    x.beginPath(); x.arc(w / 2, h / 2, w * 0.12, 0, Math.PI * 2); x.stroke();
    x.fillStyle = 'rgba(255,255,255,0.8)'; x.beginPath(); x.arc(w / 2, h / 2, 10, 0, 7); x.fill();
    const gw = w * GW / W;
    x.lineWidth = 4; x.strokeStyle = 'rgba(255,160,90,0.8)'; x.strokeRect(w / 2 - gw * 0.9, 4, gw * 1.8, h * 0.13);
    x.strokeStyle = 'rgba(110,170,255,0.8)'; x.strokeRect(w / 2 - gw * 0.9, h - 4 - h * 0.13, gw * 1.8, h * 0.13);
    x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = 4; x.strokeRect(3, 3, w - 6, h - 6);
  });
  const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.7, metalness: 0.1, emissive: 0xffffff, emissiveMap: floorTex, emissiveIntensity: 0.5, color: 0x5a6070 });
  // piso con las esquinas cortadas
  const shape = new THREE.Shape();
  const hw = W / 2, hl = L / 2;
  shape.moveTo(-hw + C, -hl); shape.lineTo(hw - C, -hl); shape.lineTo(hw, -hl + C); shape.lineTo(hw, hl - C);
  shape.lineTo(hw - C, hl); shape.lineTo(-hw + C, hl); shape.lineTo(-hw, hl - C); shape.lineTo(-hw, -hl + C); shape.closePath();
  const fg = new THREE.ShapeGeometry(shape);
  // UV del rectángulo completo
  const pos = fg.attributes.position, uv = fg.attributes.uv;
  // al rotar, la Y de la forma pasa a -Z: el lado azul (v=0) queda en -Z
  for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + hw) / W, (hl - pos.getY(i)) / L);
  fg.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(fg, floorMat); floor.receiveShadow = q.shadows; g.add(floor);

  // Paredes de vidrio
  const wallMat = new THREE.MeshPhysicalMaterial({ color: 0x5a8cff, transparent: true, opacity: 0.07, roughness: 0.1, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
  const ribMat = new THREE.MeshBasicMaterial({ color: 0x6fb0ff, transparent: true, opacity: 0.35 });
  const lines = [];
  const outline = [[-hw + C, -hl], [hw - C, -hl], [hw, -hl + C], [hw, hl - C], [hw - C, hl], [-hw + C, hl], [-hw, hl - C], [-hw, -hl + C]];
  for (let i = 0; i < 8; i++) {
    const [x1, z1] = outline[i], [x2, z2] = outline[(i + 1) % 8];
    const len = Math.hypot(x2 - x1, z2 - z1);
    const isEnd = Math.abs(z1 - z2) < 0.01;
    if (isEnd) {
      // pared de fondo con el hueco del arco
      const s = new THREE.Shape();
      s.moveTo(-len / 2, 0); s.lineTo(-GW / 2, 0); s.lineTo(-GW / 2, GH); s.lineTo(GW / 2, GH); s.lineTo(GW / 2, 0); s.lineTo(len / 2, 0);
      s.lineTo(len / 2, H); s.lineTo(-len / 2, H); s.closePath();
      const m = new THREE.Mesh(new THREE.ShapeGeometry(s), wallMat);
      m.position.set(0, 0, z1); g.add(m);
    } else {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(len, H), wallMat);
      m.position.set((x1 + x2) / 2, H / 2, (z1 + z2) / 2);
      m.rotation.y = Math.atan2(x2 - x1, z2 - z1) + Math.PI / 2;
      g.add(m);
    }
    lines.push(x1, 0.02, z1, x2, 0.02, z2, x1, H, z1, x2, H, z2, x1, 0, z1, x1, H, z1);
    // costillas verticales
    const n = Math.floor(len / 9);
    for (let k = 1; k < n; k++) {
      const t = k / n, x = x1 + (x2 - x1) * t, z = z1 + (z2 - z1) * t;
      if (isEnd && Math.abs(x) < GW / 2 + 1) continue;
      lines.push(x, 0, z, x, H, z);
    }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x5aa2ff, transparent: true, opacity: 0.55 })));
  // Franja de luz en la base de las paredes
  const glowLines = [];
  for (let i = 0; i < 8; i++) { const [x1, z1] = outline[i], [x2, z2] = outline[(i + 1) % 8]; glowLines.push(x1, 0.6, z1, x2, 0.6, z2); }
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(glowLines, 3));
  g.add(new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: 0x9fd0ff })));

  // Arcos
  const goals = [];
  for (const s of [-1, 1]) {
    const team = s < 0 ? 0 : 1, col = TEAM[team];
    const gr = new THREE.Group(); g.add(gr);
    const post = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.6, roughness: 0.3 });
    const z = s * hl;
    const pw = 0.22;
    for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(pw, GH, pw), post); m.position.set(sx * GW / 2, GH / 2, z); gr.add(m); }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(GW + pw, pw, pw), post); bar.position.set(0, GH, z); gr.add(bar);
    const netTex = canvasTex(64, 64, (x, w, h) => { x.strokeStyle = 'rgba(255,255,255,0.55)'; x.lineWidth = 3; x.strokeRect(0, 0, w, h); }, [GW / 0.9, GH / 0.9]);
    const netMat = new THREE.MeshBasicMaterial({ map: netTex, color: col, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
    const back = new THREE.Mesh(new THREE.PlaneGeometry(GW, GH), netMat); back.position.set(0, GH / 2, s * (hl + GD)); gr.add(back);
    const netMat2 = netMat.clone(); netMat2.map = netTex.clone(); netMat2.map.repeat.set(GD / 0.9, GH / 0.9); netMat2.map.needsUpdate = true;
    for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(GD, GH), netMat2); m.rotation.y = Math.PI / 2; m.position.set(sx * GW / 2, GH / 2, s * (hl + GD / 2)); gr.add(m); }
    const netMat3 = netMat.clone(); netMat3.map = netTex.clone(); netMat3.map.repeat.set(GW / 0.9, GD / 0.9); netMat3.map.needsUpdate = true;
    const top = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD), netMat3); top.rotation.x = Math.PI / 2; top.position.set(0, GH, s * (hl + GD / 2)); gr.add(top);
    const gf = new THREE.Mesh(new THREE.PlaneGeometry(GW, GD), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, roughness: 0.6 }));
    gf.rotation.x = -Math.PI / 2; gf.position.set(0, 0.01, s * (hl + GD / 2)); gr.add(gf);
    // marco brillante de la boca del arco en la pared
    goals.push({ group: gr, post, team });
  }

  // Tribunas con público (puntitos de luz)
  const standMat = new THREE.MeshStandardMaterial({ color: 0x0b0f1c, roughness: 0.9 });
  const pts = [], cols = [];
  const crowdCols = [[0.18, 0.48, 1], [1, 0.48, 0.1], [1, 1, 1], [0.6, 0.3, 1]];
  for (const [w, d, x, z, ry] of [[L + 20, 18, hw + 14, 0, Math.PI / 2], [L + 20, 18, -hw - 14, 0, -Math.PI / 2], [W + 40, 18, 0, hl + GD + 14, 0], [W + 40, 18, 0, -hl - GD - 14, Math.PI]]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2, d), standMat);
    m.position.set(x, 8, z); m.rotation.y = ry; m.rotation.x = 0; g.add(m);
    const slope = new THREE.Mesh(new THREE.PlaneGeometry(w, 26), standMat);
    slope.position.set(x, 12, z); slope.rotation.order = 'YXZ'; slope.rotation.y = ry; slope.rotation.x = -0.75; g.add(slope);
    const n = q.crowd;
    for (let i = 0; i < n; i++) {
      const u = (Math.random() - 0.5) * w, v = Math.random();
      const lx = u, ly = 2 + v * 17, lz = -6 + v * 15;
      const c = Math.cos(ry), s = Math.sin(ry);
      pts.push(x + lx * c + lz * s, ly, z - lx * s + lz * c);
      const cc = crowdCols[(Math.random() * 4) | 0]; const b = 0.4 + Math.random() * 0.6;
      cols.push(cc[0] * b, cc[1] * b, cc[2] * b);
    }
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  cg.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const crowd = new THREE.Points(cg, new THREE.PointsMaterial({ size: 0.55, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }));
  g.add(crowd);
  // Torres de luz
  for (const [x, z] of [[-hw - 10, -hl - 10], [hw + 10, -hl - 10], [-hw - 10, hl + 10], [hw + 10, hl + 10]]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 38, 8), standMat); t.position.set(x, 19, z); g.add(t);
    const l = new THREE.Mesh(new THREE.BoxGeometry(6, 3, 1), new THREE.MeshBasicMaterial({ color: 0xeaf2ff })); l.position.set(x, 38, z); l.lookAt(0, 0, 0); g.add(l);
  }
  // Pads de boost
  return { group: g, goals, crowd, floorMat };
}

export function buildPads(scene, pads) {
  const bigGeo = new THREE.CylinderGeometry(1.1, 1.3, 0.12, 20), smallGeo = new THREE.CylinderGeometry(0.6, 0.7, 0.08, 14);
  const orbGeo = new THREE.SphereGeometry(0.45, 14, 10);
  const matOn = new THREE.MeshStandardMaterial({ color: 0xffb02e, emissive: 0xff9a1a, emissiveIntensity: 1.4 });
  const matOff = new THREE.MeshStandardMaterial({ color: 0x333a48, emissive: 0x000000 });
  const orbMat = new THREE.MeshBasicMaterial({ color: 0xffc04a, transparent: true, opacity: 0.85 });
  for (const p of pads) {
    const m = new THREE.Mesh(p.big ? bigGeo : smallGeo, matOn); m.position.set(p.x, 0.05, p.z); scene.add(m); p.mesh = m;
    if (p.big) { const o = new THREE.Mesh(orbGeo, orbMat); o.position.set(p.x, 1.1, p.z); scene.add(o); p.orb = o; }
  }
  return { matOn, matOff };
}
export function updatePads(pads, mats, t) {
  for (const p of pads) {
    const on = p.t <= 0;
    p.mesh.material = on ? mats.matOn : mats.matOff;
    if (p.orb) { p.orb.visible = on; p.orb.position.y = 1.1 + Math.sin(t * 3 + p.x) * 0.15; p.orb.rotation.y = t; }
  }
}

// ---------- Auto ----------
let glowTex = null;
function radial(color = '#ffffff') {
  return canvasTex(128, 128, (x, w, h) => {
    const g = x.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, color); g.addColorStop(0.4, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
  });
}
export function makeCar(team, q) {
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);
  // perfil lateral (z adelante, y arriba); centro del hitbox en 0
  const s = new THREE.Shape();
  const P = [[-0.6, -0.12], [0.6, -0.12], [0.64, -0.03], [0.58, 0.05], [0.18, 0.1], [-0.45, 0.12], [-0.57, 0.1], [-0.63, 0.06]];
  s.moveTo(...P[0]); for (let i = 1; i < P.length; i++) s.lineTo(...P[i]); s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.74, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.045, bevelSegments: 2, curveSegments: 1 });
  geo.translate(0, 0, -0.37); geo.rotateY(-Math.PI / 2);
  const paint = new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.5, roughness: 0.3, envMapIntensity: 1.2 });
  const bodyMesh = new THREE.Mesh(geo, paint); bodyMesh.castShadow = q.shadows; body.add(bodyMesh);
  // vidrios
  const gs = new THREE.Shape();
  const GP = [[0.17, 0.1], [-0.02, 0.235], [-0.36, 0.245], [-0.5, 0.115]];
  gs.moveTo(...GP[0]); for (let i = 1; i < GP.length; i++) gs.lineTo(...GP[i]); gs.closePath();
  const gg = new THREE.ExtrudeGeometry(gs, { depth: 0.62, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 2 }); gg.translate(0, 0, -0.31); gg.rotateY(-Math.PI / 2);
  const glass = new THREE.MeshStandardMaterial({ color: 0x05070d, metalness: 1, roughness: 0.08 });
  body.add(new THREE.Mesh(gg, glass));
  // franja y alerón
  const accent = new THREE.MeshStandardMaterial({ color: TEAM[team], emissive: TEAM[team], emissiveIntensity: 0.9, roughness: 0.4 });
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.012, 0.5), accent); stripe.position.set(0, 0.112, 0.38); stripe.rotation.x = 0.125; body.add(stripe);
  const dark = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.6, metalness: 0.3 });
  const wing = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.025, 0.16), accent); wing.position.set(0, 0.25, -0.56); body.add(wing);
  for (const sx of [-0.3, 0.3]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.06), dark); st.position.set(sx, 0.19, -0.55); body.add(st); }
  // luces
  const head = new THREE.MeshBasicMaterial({ color: 0xeaf6ff });
  const tail = new THREE.MeshBasicMaterial({ color: 0xff2440 });
  for (const sx of [-0.27, 0.27]) {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.035, 0.02), head); h.position.set(sx, 0.0, 0.655); body.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.02), tail); t.position.set(sx, 0.03, -0.66); body.add(t);
  }
  // ruedas
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x0c0d10, roughness: 0.85 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x30343c, metalness: 0.8, roughness: 0.25, emissive: 0x000000 });
  const tireG = new THREE.CylinderGeometry(CAR.wheel, CAR.wheel, 0.13, 18); tireG.rotateZ(Math.PI / 2);
  const rimG = new THREE.CylinderGeometry(CAR.wheel * 0.62, CAR.wheel * 0.62, 0.135, 6); rimG.rotateZ(Math.PI / 2);
  const wheels = [];
  for (const [x, z] of [[0.43, 0.38], [-0.43, 0.38], [0.43, -0.36], [-0.43, -0.36]]) {
    const w = new THREE.Group(); w.position.set(x, -CAR.ride + CAR.wheel, z);
    const sp = new THREE.Group(); w.add(sp);
    sp.add(new THREE.Mesh(tireG, tireMat)); sp.add(new THREE.Mesh(rimG, rimMat));
    body.add(w); wheels.push({ g: w, spin: sp, front: z > 0 });
  }
  // fuego del boost
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xff8a1f, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const flameG = new THREE.ConeGeometry(0.11, 0.7, 10, 1, true); flameG.rotateX(-Math.PI / 2); flameG.translate(0, 0, -0.35);
  const flame = new THREE.Mesh(flameG, flameMat); flame.position.set(0, 0.06, -0.66); body.add(flame);
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const core = new THREE.Mesh(flameG, coreMat); core.scale.set(0.45, 0.45, 0.6); flame.add(core);
  // luz de abajo (color del equipo)
  if (!glowTex) glowTex = radial();
  const under = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.6), new THREE.MeshBasicMaterial({ map: glowTex, color: TEAM[team], transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
  under.rotation.x = -Math.PI / 2; root.add(under);
  return { root, body, paint, rimMat, accent, flame, flameMat, wheels, under, team };
}

const _c = new THREE.Color();
export function applyPaint(m, item, wheelItem, t) {
  const fx = item.fx;
  m.paint.transparent = fx === 'ghost'; m.paint.opacity = fx === 'ghost' ? 0.45 : 1;
  m.paint.metalness = item.metal; m.paint.roughness = item.rough;
  if (fx === 'rainbow') m.paint.color.setHSL((t * 0.15) % 1, 0.85, 0.5);
  else if (fx === 'glitch') { if (Math.random() < 0.08) m.paint.color.setHSL(Math.random(), 1, 0.5); }
  else m.paint.color.set(item.color);
  if (fx === 'lava') m.paint.emissive.setRGB(1, 0.25 + 0.1 * Math.sin(t * 4), 0).multiplyScalar(0.55 + 0.35 * Math.sin(t * 2.3));
  else if (fx === 'ice') m.paint.emissive.setRGB(0.15, 0.55, 0.8).multiplyScalar(0.4 + 0.15 * Math.sin(t * 3));
  else if (fx === 'galaxy') m.paint.emissive.setHSL(0.75 + 0.08 * Math.sin(t), 1, 0.25 + 0.1 * Math.sin(t * 2.7));
  else if (fx === 'absolute') m.paint.emissive.setRGB(0.6, 0.42, 0.05).multiplyScalar(0.5 + 0.3 * Math.sin(t * 3));
  else if (fx === 'agency') m.paint.emissive.setRGB(0.6, 0, 0).multiplyScalar(Math.sin(t * 6) > 0.6 ? 1 : 0.1);
  else if (fx === 'glitch') m.paint.emissive.copy(m.paint.color).multiplyScalar(0.3);
  else if (fx === 'ghost') m.paint.emissive.setRGB(0.3, 0.6, 0.8);
  else m.paint.emissive.setRGB(0, 0, 0);
  if (wheelItem) {
    if (wheelItem.fx === 'rainbow') m.rimMat.color.setHSL((t * 0.3) % 1, 1, 0.5);
    else if (wheelItem.fx === 'fire') m.rimMat.color.setRGB(1, 0.35 + 0.2 * Math.sin(t * 9), 0);
    else m.rimMat.color.set(wheelItem.color);
    if (wheelItem.glow) m.rimMat.emissive.copy(m.rimMat.color).multiplyScalar(0.8); else m.rimMat.emissive.setRGB(0, 0, 0);
  }
}

export function makeBall(q) {
  const g = new THREE.Group();
  const tex = canvasTex(512, 256, (x, w, h) => {
    x.fillStyle = '#c9d2df'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      x.fillStyle = Math.random() < 0.5 ? '#9aa6b8' : '#e7edf5';
      const cx = Math.random() * w, cy = Math.random() * h, r = 10 + Math.random() * 22;
      x.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; x.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a)); } x.fill();
    }
  });
  const mat = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.35, roughness: 0.35 });
  const sph = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), mat); sph.castShadow = q.shadows; g.add(sph);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.012, 1)), new THREE.LineBasicMaterial({ color: 0x46e2ff }));
  g.add(edges);
  // marcador en el piso
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1, 32), new THREE.MeshBasicMaterial({ color: 0x7fe7ff, transparent: true, opacity: 0.35, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  return { g, ring, mat, edges };
}

// ---------- Partículas ----------
export class Particles {
  constructor(scene, n = 2500) {
    this.n = n; this.i = 0;
    this.pos = new Float32Array(n * 3); this.col = new Float32Array(n * 3); this.size = new Float32Array(n);
    this.vel = new Float32Array(n * 3); this.life = new Float32Array(n); this.max = new Float32Array(n); this.s0 = new Float32Array(n);
    this.grav = new Float32Array(n); this.pull = new Float32Array(n * 3); this.hasPull = new Uint8Array(n);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    const m = new THREE.ShaderMaterial({
      uniforms: { tex: { value: radial() }, scale: { value: 300 } },
      vertexShader: `attribute float size; attribute vec3 color; varying vec3 vC;
        uniform float scale;
        void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=size*scale/-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D tex; varying vec3 vC; void main(){ vec4 t=texture2D(tex,gl_PointCoord); gl_FragColor=vec4(vC*t.a*1.6, t.a); }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.mat = m;
    this.points = new THREE.Points(g, m); this.points.frustumCulled = false; scene.add(this.points);
    this.geo = g;
  }
  emit(x, y, z, vx, vy, vz, r, gg, b, size, life, grav = 0, pull = null) {
    const i = this.i; this.i = (this.i + 1) % this.n;
    this.pos[i * 3] = x; this.pos[i * 3 + 1] = y; this.pos[i * 3 + 2] = z;
    this.vel[i * 3] = vx; this.vel[i * 3 + 1] = vy; this.vel[i * 3 + 2] = vz;
    this.col[i * 3] = r; this.col[i * 3 + 1] = gg; this.col[i * 3 + 2] = b;
    this.s0[i] = size; this.life[i] = life; this.max[i] = life; this.grav[i] = grav;
    if (pull) { this.hasPull[i] = 1; this.pull[i * 3] = pull.x; this.pull[i * 3 + 1] = pull.y; this.pull[i * 3 + 2] = pull.z; } else this.hasPull[i] = 0;
  }
  update(dt) {
    const P = this.pos, Vv = this.vel;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) { this.size[i] = 0; continue; }
      this.life[i] -= dt;
      const k = i * 3;
      if (this.hasPull[i]) {
        Vv[k] += (this.pull[k] - P[k]) * 6 * dt; Vv[k + 1] += (this.pull[k + 1] - P[k + 1]) * 6 * dt; Vv[k + 2] += (this.pull[k + 2] - P[k + 2]) * 6 * dt;
        Vv[k] *= 0.97; Vv[k + 1] *= 0.97; Vv[k + 2] *= 0.97;
      }
      Vv[k + 1] -= this.grav[i] * dt;
      P[k] += Vv[k] * dt; P[k + 1] += Vv[k + 1] * dt; P[k + 2] += Vv[k + 2] * dt;
      const t = this.life[i] / this.max[i];
      this.size[i] = this.s0[i] * (t < 0.3 ? t / 0.3 : 1);
    }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.color.needsUpdate = true; this.geo.attributes.size.needsUpdate = true;
  }
}

// Objeto misterioso
export function makeDisk() {
  const g = new THREE.Group();
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.6), new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.9, roughness: 0.2, emissive: 0x330000 }));
  g.add(m);
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.08), new THREE.MeshBasicMaterial({ color: 0xff1a1a })); led.position.set(0.3, 0.085, 0.2); g.add(led);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshBasicMaterial({ map: radial('#ff2222'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, color: 0xff3333 }));
  g.add(halo); g.userData = { halo, led };
  return g;
}
