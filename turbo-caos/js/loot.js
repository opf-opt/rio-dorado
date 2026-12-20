// TURBO CAOS — premios, rarezas y guardado
export const RAR = {
  comun: { n: 'Común', c: '#9aa7bd', w: 52 },
  raro: { n: 'Raro', c: '#3b8cff', w: 26 },
  epico: { n: 'Épico', c: '#b15cff', w: 13 },
  legendario: { n: 'Legendario', c: '#ffae1a', w: 6.5 },
  mitico: { n: 'MÍTICO', c: '#ff2e63', w: 2.2 },
  unico: { n: 'ÚNICO', c: '#00ffd5', w: 0.3 },
  secreto: { n: 'SECRETO', c: '#ffffff', w: 0 },
};
export const TYPES = { paint: 'Pintura', wheels: 'Ruedas', trail: 'Estela de boost', boom: 'Explosión de gol' };

// fx: efectos especiales que entiende el render
const I = [];
function add(type, id, name, rar, data) { I.push({ type, id, name, rar, ...data }); }
// Pinturas
[['p_rojo', 'Rojo', '#e5313b'], ['p_azul', 'Azul', '#2563eb'], ['p_verde', 'Verde', '#22a052'], ['p_amarillo', 'Amarillo', '#f2c318'],
 ['p_blanco', 'Blanco', '#e8ecf3'], ['p_negro', 'Negro mate', '#16181d'], ['p_naranja', 'Naranja', '#f47a1f'], ['p_gris', 'Gris', '#7b8494']]
  .forEach(([id, n, c]) => add('paint', id, n, 'comun', { color: c, metal: 0.35, rough: 0.45 }));
[['p_celeste', 'Celeste neón', '#26d4ff'], ['p_rosa', 'Rosa chicle', '#ff5fb7'], ['p_lima', 'Lima ácida', '#a6ff1f'],
 ['p_violeta', 'Violeta', '#7c3aed'], ['p_turquesa', 'Turquesa', '#14c8b4']]
  .forEach(([id, n, c]) => add('paint', id, n, 'raro', { color: c, metal: 0.6, rough: 0.25 }));
add('paint', 'p_oro', 'Oro', 'epico', { color: '#e8b730', metal: 1, rough: 0.18 });
add('paint', 'p_cromo', 'Cromado', 'epico', { color: '#d6dde6', metal: 1, rough: 0.06 });
add('paint', 'p_carbono', 'Fibra de carbono', 'epico', { color: '#24272e', metal: 0.8, rough: 0.3 });
add('paint', 'p_perla', 'Perla', 'epico', { color: '#f5eee6', metal: 0.5, rough: 0.12 });
add('paint', 'p_arcoiris', 'Arcoíris', 'legendario', { color: '#ff0000', metal: 0.6, rough: 0.2, fx: 'rainbow' });
add('paint', 'p_lava', 'Lava', 'legendario', { color: '#3a0d02', metal: 0.2, rough: 0.6, fx: 'lava' });
add('paint', 'p_hielo', 'Hielo eterno', 'legendario', { color: '#bff4ff', metal: 0.3, rough: 0.05, fx: 'ice' });
add('paint', 'p_glitch', 'GLITCH', 'mitico', { color: '#00ff99', metal: 0.4, rough: 0.3, fx: 'glitch' });
add('paint', 'p_galaxia', 'Galaxia', 'mitico', { color: '#120a2a', metal: 0.7, rough: 0.2, fx: 'galaxy' });
add('paint', 'p_absoluto', 'Dorado Absoluto', 'unico', { color: '#ffd54a', metal: 1, rough: 0.02, fx: 'absolute' });
add('paint', 'p_fantasma', 'Fantasma', 'secreto', { color: '#bfe8ff', metal: 0.2, rough: 0.1, fx: 'ghost' });
add('paint', 'p_agencia', 'Agencia', 'secreto', { color: '#050505', metal: 0.9, rough: 0.25, fx: 'agency' });
// Ruedas
[['w_negro', 'Clásicas', '#30343c'], ['w_blanco', 'Blancas', '#e6e9ef'], ['w_rojo', 'Rojas', '#e5313b']]
  .forEach(([id, n, c]) => add('wheels', id, n, 'comun', { color: c }));
[['w_azul', 'Azul eléctrico', '#2b7bff'], ['w_verde', 'Verde neón', '#39ff88']]
  .forEach(([id, n, c]) => add('wheels', id, n, 'raro', { color: c, glow: true }));
add('wheels', 'w_oro', 'Llantas de oro', 'epico', { color: '#ffcc33', glow: true });
add('wheels', 'w_fuego', 'Ruedas de fuego', 'legendario', { color: '#ff6a00', glow: true, fx: 'fire' });
add('wheels', 'w_arcoiris', 'Ruedas arcoíris', 'mitico', { color: '#ff00ff', glow: true, fx: 'rainbow' });
// Estelas
[['t_naranja', 'Clásica', '#ff8a1f'], ['t_azul', 'Azul', '#3b8cff'], ['t_verde', 'Verde', '#3dff7a']]
  .forEach(([id, n, c]) => add('trail', id, n, 'comun', { color: c }));
[['t_violeta', 'Violeta', '#b15cff'], ['t_rosa', 'Rosa', '#ff5fb7']]
  .forEach(([id, n, c]) => add('trail', id, n, 'raro', { color: c }));
add('trail', 't_blanco', 'Fuego blanco', 'epico', { color: '#ffffff', fx: 'big' });
add('trail', 't_arcoiris', 'Arcoíris', 'legendario', { color: '#ff0000', fx: 'rainbow' });
add('trail', 't_glitch', 'Glitch', 'mitico', { color: '#00ff99', fx: 'glitch' });
add('trail', 't_cometa', 'Cometa Oscuro', 'unico', { color: '#7a00ff', fx: 'comet' });
add('trail', 't_meteoro', 'Meteoro', 'secreto', { color: '#ff4b1f', fx: 'meteor' });
// Explosiones
add('boom', 'b_clasica', 'Clásica', 'comun', { color: null });
add('boom', 'b_confeti', 'Confeti', 'comun', { color: 'multi' });
add('boom', 'b_electro', 'Electro', 'raro', { color: '#28e7ff' });
add('boom', 'b_toxica', 'Tóxica', 'raro', { color: '#7dff2b' });
add('boom', 'b_oro', 'Lluvia de oro', 'epico', { color: '#ffcc33', fx: 'big' });
add('boom', 'b_supernova', 'Supernova', 'legendario', { color: '#ffffff', fx: 'nova' });
add('boom', 'b_agujero', 'Agujero Negro', 'mitico', { color: '#9b30ff', fx: 'blackhole' });
add('boom', 'b_bigbang', 'BIG BANG', 'unico', { color: 'multi', fx: 'bigbang' });

export const ITEMS = I;
export const byId = Object.fromEntries(I.map(i => [i.id, i]));
export const DEFAULT_EQ = { paint: 'p_azul', wheels: 'w_negro', trail: 't_naranja', boom: 'b_clasica' };

// ---------- Guardado ----------
const KEY = 'turbocaos_v1';
export function load() {
  let s = null;
  try { s = JSON.parse(localStorage.getItem(KEY)); } catch (e) { }
  const base = {
    xp: 0, lvl: 1, caps: 2, owned: {}, eq: { ...DEFAULT_EQ }, uniq: [], secrets: [],
    stats: { matches: 0, wins: 0, goals: 0, demos: 0, caps: 0 },
    set: { quality: 'auto', ballcam: true, sound: true, vol: 0.7, fps: false, inputs: false, diff: 1, autoThr: true, chaos: true, touchSize: 1 },
  };
  if (!s) { for (const id of Object.values(DEFAULT_EQ)) base.owned[id] = 1; base.owned['p_rojo'] = 1; return base; }
  s.set = { ...base.set, ...(s.set || {}) };
  s.stats = { ...base.stats, ...(s.stats || {}) };
  s.eq = { ...DEFAULT_EQ, ...(s.eq || {}) };
  return { ...base, ...s };
}
export function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { } }

export function xpNeed(lvl) { return 400 + lvl * 120; }
export function addXP(s, n) {
  s.xp += n; let ups = 0;
  while (s.xp >= xpNeed(s.lvl)) { s.xp -= xpNeed(s.lvl); s.lvl++; s.caps++; ups++; }
  return ups;
}

export function rollCapsule(s) {
  const pool = Object.entries(RAR).filter(([k, r]) => r.w > 0);
  let tot = pool.reduce((a, [, r]) => a + r.w, 0);
  let x = Math.random() * tot, rar = 'comun';
  for (const [k, r] of pool) { if ((x -= r.w) <= 0) { rar = k; break; } }
  let options = I.filter(i => i.rar === rar && !(rar === 'unico' && s.uniq.includes(i.id)));
  if (!options.length) { rar = 'mitico'; options = I.filter(i => i.rar === rar); }
  const item = options[Math.floor(Math.random() * options.length)];
  const dup = !!s.owned[item.id];
  s.owned[item.id] = (s.owned[item.id] || 0) + 1;
  if (rar === 'unico') s.uniq.push(item.id);
  s.caps--; s.stats.caps++;
  let bonus = 0;
  if (dup) bonus = { comun: 40, raro: 80, epico: 150, legendario: 300, mitico: 600, unico: 0 }[rar];
  if (bonus) addXP(s, bonus);
  return { item, dup, bonus };
}
export function unlockSecret(s, id) {
  if (s.owned[id]) return false;
  s.owned[id] = 1; s.secrets.push(id); save(s); return true;
}
