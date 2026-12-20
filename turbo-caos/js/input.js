// TURBO CAOS — controles: teclado, mouse, joystick y táctil
export class Input {
  constructor() {
    this.keys = new Set();
    this.mouse = { l: false, r: false };
    this.touch = { stick: null, sx: 0, sy: 0, jump: false, boost: false, drift: false };
    this.edges = {};
    this.prevPad = {};
    this.usingTouch = matchMedia('(pointer: coarse)').matches;
    this.state = { thr: 0, steer: 0, pitch: 0, yaw: 0, roll: 0, jump: false, boost: false, drift: false, sx: 0, sy: 0 };
    addEventListener('keydown', e => {
      if (e.repeat) return;
      if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      this.keys.add(e.code); this.edges[e.code] = true; this.usingTouch = false;
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.mouse.l = this.mouse.r = false; });
    const cv = document.getElementById('game');
    cv.addEventListener('mousedown', e => { if (e.button === 0) this.mouse.l = true; if (e.button === 2) this.mouse.r = true; });
    addEventListener('mouseup', e => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; });
    addEventListener('contextmenu', e => e.preventDefault());
    this.setupTouch();
  }
  pressed(code) { const v = this.edges[code]; this.edges[code] = false; return !!v; }

  setupTouch() {
    const zone = document.getElementById('tzone'), knob = document.getElementById('knob'), base = document.getElementById('kbase');
    const btn = (id, key) => {
      const el = document.getElementById(id);
      const on = e => { e.preventDefault(); this.touch[key] = true; el.classList.add('on'); this.usingTouch = true; };
      const off = e => { e.preventDefault(); this.touch[key] = false; el.classList.remove('on'); };
      el.addEventListener('touchstart', on, { passive: false }); el.addEventListener('touchend', off, { passive: false }); el.addEventListener('touchcancel', off, { passive: false });
    };
    btn('bJump', 'jump'); btn('bBoost', 'boost'); btn('bDrift', 'drift');
    const R = 58;
    zone.addEventListener('touchstart', e => {
      e.preventDefault(); this.usingTouch = true;
      if (this.touch.stick) return;
      const t = e.changedTouches[0];
      this.touch.stick = { id: t.identifier, x: t.clientX, y: t.clientY };
      base.style.left = t.clientX + 'px'; base.style.top = t.clientY + 'px'; base.classList.add('show');
      knob.style.transform = 'translate(-50%,-50%)';
    }, { passive: false });
    const move = e => {
      const st = this.touch.stick; if (!st) return;
      for (const t of e.changedTouches) if (t.identifier === st.id) {
        e.preventDefault();
        let dx = t.clientX - st.x, dy = t.clientY - st.y;
        const l = Math.hypot(dx, dy); if (l > R) { dx *= R / l; dy *= R / l; }
        this.touch.sx = dx / R; this.touch.sy = -dy / R;
        knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
      }
    };
    const end = e => {
      const st = this.touch.stick; if (!st) return;
      for (const t of e.changedTouches) if (t.identifier === st.id) {
        this.touch.stick = null; this.touch.sx = this.touch.sy = 0; base.classList.remove('show');
      }
    };
    zone.addEventListener('touchmove', move, { passive: false });
    zone.addEventListener('touchend', end); zone.addEventListener('touchcancel', end);
  }

  pad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected && p.buttons.length >= 10) return p;
    return null;
  }

  read(autoThr) {
    const k = this.keys, s = this.state;
    let sx = 0, sy = 0, thr = 0, jump = false, boost = false, drift = false, roll = 0;
    // teclado
    if (k.has('KeyA') || k.has('ArrowLeft')) sx -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) sx += 1;
    if (k.has('KeyW') || k.has('ArrowUp')) { sy += 1; thr += 1; }
    if (k.has('KeyS') || k.has('ArrowDown')) { sy -= 1; thr -= 1; }
    if (k.has('Space') || this.mouse.r || k.has('KeyK')) jump = true;
    if (k.has('ShiftLeft') || k.has('ShiftRight') || this.mouse.l || k.has('KeyJ')) boost = true;
    if (k.has('ControlLeft') || k.has('KeyC') || k.has('KeyL')) drift = true;
    if (k.has('KeyQ')) roll -= 1;
    if (k.has('KeyE')) roll += 1;
    // joystick
    const p = this.pad();
    this.padEdges = {};
    if (p) {
      const dz = v => Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88;
      const ax = dz(p.axes[0]), ay = dz(-p.axes[1]);
      if (ax || ay) { sx = ax; sy = ay; this.usingTouch = false; }
      const b = i => p.buttons[i] && p.buttons[i].pressed;
      const rt = p.buttons[7]?.value || 0, lt = p.buttons[6]?.value || 0;
      if (rt > 0.05 || lt > 0.05) thr = rt - lt;
      if (b(0)) jump = true; if (b(1)) boost = true; if (b(2)) drift = true;
      if (b(4)) roll -= 1; if (b(5)) roll += 1;
      for (const [i, name] of [[3, 'cam'], [9, 'pause'], [8, 'reset'], [12, 'up'], [13, 'down']]) {
        if (b(i) && !this.prevPad[i]) this.padEdges[name] = true;
        this.prevPad[i] = b(i);
      }
      if (b(0) || b(1) || b(2)) this.usingTouch = false;
    }
    // táctil
    const t = this.touch;
    if (t.stick || t.jump || t.boost || t.drift) {
      if (t.stick) { sx = t.sx; sy = t.sy; }
      jump = jump || t.jump; boost = boost || t.boost; drift = drift || t.drift;
    }
    if (this.usingTouch && autoThr) {
      thr = sy < -0.55 ? -1 : 1;
    } else if (this.usingTouch && t.stick) thr = sy;
    s.sx = sx; s.sy = sy;
    s.thr = Math.max(-1, Math.min(1, thr));
    s.steer = sx; s.pitch = sy;
    s.yaw = drift ? 0 : sx;
    s.roll = drift ? sx : roll;
    if (roll && !drift) s.roll = roll;
    s.jump = jump; s.boost = boost; s.drift = drift;
    return s;
  }
}
