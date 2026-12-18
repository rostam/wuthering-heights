'use strict';
/* The simulation. No drawing here: World.step(dt) can run headless. */
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t,
  smooth = t => (t = clamp(t, 0, 1), t * t * (3 - 2 * t)), rand = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
// How people walk and run. Everything is in body heights; s is speed in body heights per second.
// A foot lands on its heel, stays exactly where it is while the body passes over it, rolls off its toe and swings through.
// Planted feet and two-bone knees after the rig in github.com/artemnovitckii/claude-animation-skills (MIT).
const Gait = {
  ease: t => (t = t < 0 ? 0 : t > 1 ? 1 : t, t * t * (3 - 2 * t)),
  // the size of a stride at this speed: run 0 (walk) to 1 (run), S stride length, r reach of the planted foot, duty share of the stride it is planted
  of(s) { const run = this.ease((s - 1.45) / .5), walk = Math.min(.76, Math.max(.42, .42 + .29 * s)), S = walk + (Math.min(1.7, Math.max(1.1, .55 + .42 * s)) - walk) * run, r = walk * .3 * (1 - run) + .205 * run; return {run, S, r, duty: 2 * r / S, on: this.ease(s / .3)}; },
  // move a figure's stride on by the ground it really covered. m keeps ph (radians) and v (smoothed px/s); h is its height in px
  go(m, v, dt, h) { v = Math.abs(v); m.v = (m.v || 0) + (v - (m.v || 0)) * Math.min(1, dt * 12); m.ph += v * dt * Math.PI * 2 / (this.of(m.v / h).S * h); },
  // one foot at phase p (0 to 1): ankle x, y and the tilt of the sole, toe up is positive
  foot(p, G) { p = ((p % 1) + 1) % 1; const L = .07, A = .032, {run, r, duty} = G, off = 1.0, strike = .34 * (1 - run * .8), roll = (c, w) => [c + L - L * Math.cos(w) + A * Math.sin(w), -L * Math.sin(w) - A * Math.cos(w)];
    if (p < duty) { const u = p / duty, c = r - 2 * r * u, w = this.ease((u - .6) / .4) * off; if (w > 0) { const [x, y] = roll(c, w); return [x, y, -w]; } const t = strike * (1 - this.ease(u / .18)); return [c - A * Math.sin(t) * .5, -A - .012 * t, t]; }
    const q = (p - duty) / (1 - duty), [x0, y0] = roll(-r, off), x1 = r, k = -r * (1 - duty) / duty * .7, q2 = q * q, q3 = q2 * q; // leaves and lands at the speed of the ground
    return [x0 * (2 * q3 - 3 * q2 + 1) + k * (q3 - 2 * q2 + q) + x1 * (3 * q2 - 2 * q3) + k * (q3 - q2), y0 + (-A - .012 * strike - y0) * q - (.025 + .15 * run) * Math.sin(Math.PI * Math.pow(q, .8)), -off + (off + strike) * this.ease(q * 1.25)]; },
  // rise and fall of the hips, down is positive: lowest at heel strike when walking, at mid-stance when running
  bob(p, G) { const c = x => Math.cos(x * Math.PI * 4); return G.on * ((.014 + .014 * c(p - .04)) * (1 - G.run) + (.03 + .024 * c(p - G.duty / 2)) * G.run); },
  // where a knee or elbow goes; d is 1 to bend forwards, -1 backwards
  knee(hx, hy, fx, fy, a, b, d) { const x = fx - hx, y = fy - hy, D = Math.hypot(x, y) || 1e-4, e = Math.min(D, (a + b) * .9995), m = (a * a - b * b + e * e) / (2 * e), h = Math.sqrt(Math.max(0, a * a - m * m)); return [hx + x / D * m + y / D * h * d, hy + y / D * m - x / D * h * d]; }
};
const noise = x => { const i = Math.floor(x); return lerp(hash(i), hash(i + 1), smooth(x - i)) * 2 - 1; };

/* A ghost: hair and dress are verlet strands, so she is mostly made of motion. */
class Spirit {
  constructor(x, y, skin) {
    Object.assign(this, {x, y, vx: 0, vy: 0, lean: 0, face: 1, skin, hair: [], dress: [], trail: []});
    for (let i = 0; i < 9; i++) this.hair.push(this.strand(8, 6.2));
    for (let i = 0; i < 8; i++) this.dress.push(this.strand(skin.man ? 7 : 9, skin.man ? 8 : 9.5));
  }
  strand(n, len) { return {len, p: Array.from({length: n}, (_, i) => ({x: this.x, y: this.y + i * len, ox: this.x, oy: this.y + i * len}))}; }
  place(x, y) { const dx = x - this.x, dy = y - this.y; this.x = x; this.y = y; this.vx = this.vy = 0; this.trail = [];
    for (const s of [...this.hair, ...this.dress]) for (const q of s.p) { q.x += dx; q.ox += dx; q.y += dy; q.oy += dy; } }
  frame() { const s = Math.sin(this.lean), c = Math.cos(this.lean); return {ux: s, uy: -c, px: c, py: s}; }
  animate(dt, t) {
    this.lean = lerp(this.lean, clamp(this.vx / 520, -1, 1) * 1.2 * clamp(1 + this.vy / 900, .5, 1.2), 1 - Math.exp(-dt * 7));
    if (Math.abs(this.vx) > 25) this.face = Math.sign(this.vx);
    const f = this.frame();
    const hang = (s, ax, ay, gx, gy) => {
      s.p[0].x = ax; s.p[0].y = ay;
      for (let i = 1; i < s.p.length; i++) { const q = s.p[i], vx = (q.x - q.ox) * .9, vy = (q.y - q.oy) * .9; q.ox = q.x; q.oy = q.y;
        q.x += vx + (gx + 60 * noise(t * 1.3 + i * .35 + ay * .004 + gx)) * dt * dt * 6; q.y += vy + (gy + 60 * noise(t * 1.1 + i * .3 + 40 + gx)) * dt * dt * 6; }
      for (let k = 0; k < 3; k++) for (let i = 1; i < s.p.length; i++) { const a = s.p[i - 1], b = s.p[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, m = (d - s.len) / d;
        if (i === 1) { b.x -= dx * m; b.y -= dy * m; } else { a.x += dx * m / 2; a.y += dy * m / 2; b.x -= dx * m / 2; b.y -= dy * m / 2; } }
    };
    this.hair.forEach((s, i) => { const k = i / 8 - .5; hang(s, this.x + f.ux * 31 + f.px * k * 11, this.y + f.uy * 31 + f.py * k * 11, k * 90 - this.face * 70, 35 - Math.abs(k) * 30); });
    this.dress.forEach((s, i) => { const k = i / 7 - .5; hang(s, this.x + f.ux * 14 + f.px * k * 13, this.y + f.uy * 14 + f.py * k * 13, k * (this.skin.man ? 70 : 210) - this.face * 30, 95); });
    this.trail.unshift({x: this.x, y: this.y}); if (this.trail.length > 34) this.trail.pop();
  }
}

const W = {
  mode: 'window', t: 0, level: 0, view: {w: 1280, h: 720}, cam: {x: 0, y: 0},
  input: {aim: null, ax: 0, ay: 0}, feathers: new Set(), parts: [], swirls: [], birds: [],
  event() {}, sound() {},

  load(n) {
    const L = LEVELS[n]; this.level = n; this.L = L; this.ink = INKS[L.ink]; this.mode = 'moor'; this.t0 = this.t;
    this.x0 = -600; const len = L.pts.at(-1)[0] - this.x0; this.g = new Float32Array((len / 10 | 0) + 2);
    for (let i = 0; i < this.g.length; i++) { const x = this.x0 + i * 10; let k = 0; while (k < L.pts.length - 2 && L.pts[k + 1][0] < x) k++;
      const [a, ya] = L.pts[k], [b, yb] = L.pts[k + 1], bog = (L.bogs || []).some(c => x > c[0] - 60 && x < c[1] + 60);
      this.g[i] = lerp(ya, yb, smooth((x - a) / (b - a))) + (bog ? 0 : 7 * noise(x / 70) + 3 * noise(x / 23)); }
    this.wind = new Float32Array((len / 24 | 0) + 2); this.bloom = new Float32Array(this.wind.length);
    this.objs = L.objs.map(o => ({...o, snow: 1, open: 0, hits: 0, ang: -.1, av: 0, down: false, gone: 0, hx: o.x, hy: o.y, shake: 0}));
    this.bogs = (L.bogs || []).map(b => ({a: b[0], b: b[1], y: 8, bridged: false}));
    this.chasms = L.chasms || []; this.check = L.start; this.lit = new Set(); this.hinted = -1; this.bolt = null; this.boltIn = 4; this.flash = 0;
    this.parts = []; this.swirls = []; this.lampDown = null; this.peace = n === 4; this.over = false; this.kneel = 0; this.finale = 0; this.lastLine = 0;
    this.H = {x: L.start, y: 0, vx: 0, vy: 0, face: 1, phase: 0, flame: 1, sink: 0, state: 'ground', crouch: 0, grace: 3, near: 0, far: 0, look: 0, lamp: true, snuffed: 0};
    this.H.y = this.ground(this.H.x);
    const cx = L.start + 190, cy = this.ground(cx) - 190;
    if (!this.C) this.C = new Spirit(cx, cy, {dress: '255,255,255', hair: '#1b1428', face: '#fff'}); else this.C.place(cx, cy);
    this.C.gust = 0; this.C.cool = 0;
    this.mate = n === 4 ? new Spirit(L.start, -150, {dress: '52,20,59', hair: '#1d0a22', face: '#e9c9b4', man: true}) : null;
    this.input.aim = null; this.cam.x = this.H.x + 60; this.cam.y = this.camY(); this.event('loaded', n);
  },

  ground(x) { const f = clamp((x - this.x0) / 10, 0, this.g.length - 1.01), i = f | 0; return lerp(this.g[i], this.g[i + 1], f - i); },
  chasm(x) { return this.chasms.find(c => x > c[0] && x < c[1]); },
  floor(x) { return this.chasm(x) ? 2000 : this.ground(x); },
  col(x) { return clamp((x - this.x0) / 24 | 0, 0, this.wind.length - 1); },
  camY() { const f = this.mate ? lerp(this.ground(this.C.x), this.C.y, .25) : lerp(this.ground(this.H.x), Math.min(this.H.y, this.ground(this.H.x)), .5); return f - this.view.h * .27; },

  gust() {
    const C = this.C; if (!C || C.cool > 0 || this.mode !== 'moor' || this.snuffing) return;
    let dx = C.vx, dy = C.vy; if (this.input.aim) { const ax = this.input.aim.x + this.cam.x - C.x, ay = this.input.aim.y + this.cam.y - C.y; if (Math.hypot(ax, ay) > 30) { dx = ax; dy = ay; } }
    if (Math.hypot(dx, dy) < 12) { dx = C.face; dy = 0; }
    const d = Math.hypot(dx, dy); C.gx = dx / d; C.gy = dy / d; C.gust = .34; C.cool = .75; C.struck = new Set();
    this.swirls.push({x: C.x, y: C.y, a: Math.atan2(C.gy, C.gx), t: 0}); this.sound('gust');
    const H = this.H; if (!this.peace && H.state === 'ground' && H.lamp && H.grace <= 0 && Math.hypot(C.x - H.x, C.y - (H.y - 45)) < 190) { H.flame -= .3; this.puff(this.lampPos().x, this.lampPos().y, 14, 'spark'); }
  },
  lampPos() { const H = this.H; return {x: H.x + H.face * 25, y: H.y - 46 + H.sink * 50}; },
  puff(x, y, n, kind) { for (let i = 0; i < n; i++) this.parts.push({x: x + rand(-18, 18), y: y + rand(-14, 14), vx: rand(-110, 110) + (this.C.gust > 0 ? this.C.gx * 260 : 0), vy: rand(-150, 20), life: rand(.5, 1.5), max: 1.5, kind, r: rand(1.5, 5)}); },

  step(dt) {
    this.t += dt; if (this.mode !== 'moor') return;
    if (this.card) return;
    const {C, H, L} = this;
    // ---- the wind
    C.cool -= dt; C.gust -= dt;
    const I = this.input, top = 540; let wx = 0, wy = 0;
    if (I.ax || I.ay) { const d = Math.hypot(I.ax, I.ay); wx = I.ax / d * top; wy = I.ay / d * top; }
    else if (I.aim) { wx = (I.aim.x + this.cam.x - C.x) * 3.4; wy = (I.aim.y + this.cam.y - C.y) * 3.4; const d = Math.hypot(wx, wy); if (d > top) { wx *= top / d; wy *= top / d; } }
    if (C.gust > 0) { wx = C.gx * 980; wy = C.gy * 980; }
    const k = 1 - Math.exp(-dt * (C.gust > 0 ? 16 : 5)); C.vx = lerp(C.vx, wx, k); C.vy = lerp(C.vy, wy, k);
    C.x += C.vx * dt; C.y += (C.vy + 14 * Math.sin(this.t * 1.7)) * dt;
    const hw = this.view.w / 2; C.x = clamp(C.x, Math.max(this.cam.x - hw + 34, -420), Math.min(this.cam.x + hw - 34, L.len + (this.mate ? 900 : 330)));
    C.y = clamp(C.y, this.cam.y - this.view.h / 2 + 50, this.chasm(C.x) ? this.cam.y + this.view.h / 2 - 20 : this.floor(C.x) - 34);
    C.animate(dt, this.t);
    // ---- what the wind moves
    const w = this.wind, ci = this.col(C.x), low = clamp(1 - (this.ground(C.x) - C.y) / 420, 0, 1);
    for (let i = -7; i <= 7; i++) { const j = ci + i; if (j >= 0 && j < w.length) w[j] += C.vx * low * (1 - Math.abs(i) / 8) * dt * .02; }
    for (let i = 0; i < w.length; i++) w[i] = clamp(w[i] * (1 - 1.9 * dt), -1.6, 1.6);
    if (C.gust > 0) for (const o of this.objs) this.strike(o);
    for (const o of this.objs) this.tend(o, dt);
    for (let i = this.parts.length; i--;) { const p = this.parts[i]; p.life -= dt; if (p.life <= 0) { this.parts.splice(i, 1); continue; } p.vy += (p.kind === 'spark' ? -40 : 260) * dt; p.vx *= 1 - 1.5 * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
    for (let i = this.swirls.length; i--;) if ((this.swirls[i].t += dt) > 1.1) this.swirls.splice(i, 1);
    L.feathers.forEach((f, i) => { const id = this.level + ':' + i; if (!this.feathers.has(id) && Math.hypot(f[0] - C.x, f[1] - C.y) < 62) { this.feathers.add(id); this.birds.push({a: rand(TAU), x: f[0], y: f[1], s: rand(.8, 1.2)}); this.event('feather', f[2]); } });
    this.birds.forEach((b, i) => { b.a += dt * (.7 + .1 * (i % 4)) * b.s; const tx = C.x + Math.cos(b.a) * (130 + i % 5 * 34), ty = C.y - 60 + Math.sin(b.a * 1.3 + i) * 56; b.px = b.x; b.x = lerp(b.x, tx, 1 - Math.exp(-dt * 2.2)); b.y = lerp(b.y, ty, 1 - Math.exp(-dt * 2.2)); });
    if (this.mate) this.stepQuiet(dt); else this.stepMan(dt);
    const want = this.mate ? C.x : clamp(H.x * .55 + C.x * .45 + (this.view.w > 900 ? 40 : 10), H.x - hw + 120, H.x + hw - 120);
    this.cam.x = lerp(this.cam.x, want, 1 - Math.exp(-dt * 2.6)); this.cam.y = lerp(this.cam.y, this.camY(), 1 - Math.exp(-dt * 2));
  },

  strike(o) {
    const C = this.C, g = this.ground(o.x), tall = o.t === 'tree' ? 300 : o.t === 'wisp' ? 0 : 110;
    const oy = o.t === 'wisp' ? o.y : clamp(C.y, g - tall, g), ox = o.t === 'wisp' ? o.x : o.t === 'tree' ? o.hx + clamp((g - C.y) * .12, 0, 30) : o.x;
    if (C.struck.has(o) || Math.hypot(C.x - ox, C.y - oy) > (o.t === 'wisp' ? 85 : 74)) return; C.struck.add(o); o.shake = 1;
    if (o.t === 'drift' && o.snow > 0) { o.snow = Math.max(0, o.snow - .5); this.puff(o.x, g - 30, 46, 'snow'); this.sound('hiss'); }
    if (o.t === 'grave' && o.snow > 0) { o.snow = Math.max(0, o.snow - .5); this.puff(o.x, g - 50, 36, 'snow'); this.sound('hiss'); }
    if (o.t === 'gate' && !o.swing) { o.swing = 1; this.sound('knock'); }
    if (o.t === 'tree' && !o.down) { if (C.gx > .15) { o.hits++; this.sound('knock'); } else o.av -= .2; }
    if (o.t === 'wisp' && o.gone <= 0) { o.gone = 9; this.puff(o.x, o.y, 22, 'wisp'); this.sound('hiss'); }
  },
  tend(o, dt) {
    o.shake = Math.max(0, o.shake - dt * 1.6);
    if (o.t === 'gate' && o.swing) o.open = Math.min(1, o.open + dt * 2);
    if (o.t === 'tree' && !o.down) {
      if (o.hits >= 2) { o.av += (1.2 + Math.sin(Math.max(0, o.ang)) * 3) * dt; o.ang += o.av * dt; if (o.ang >= Math.PI / 2) { o.ang = Math.PI / 2; o.down = true; this.bogs[o.gap].bridged = true; this.sound('crash'); this.shake = 1; this.puff(o.hx + 120, 0, 40, 'mud'); } }
      else { const rest = -.1 + o.hits * .28; o.av += ((rest - o.ang) * 30 - o.av * 3) * dt; o.ang += o.av * dt; }
    }
    if (o.t === 'wisp') { o.gone -= dt; o.x = o.hx + Math.sin(this.t * .5 + o.hx) * o.walk; o.y = o.hy + Math.sin(this.t * .9 + o.hx) * 16; }
  },

  fail(why) { if (this.snuffing) return; this.snuffing = 3.4; this.H.flame = 0; this.sound('out'); this.event('fail', why); },

  stepMan(dt) {
    const {C, H, L} = this;
    if (this.flash > 0) this.flash -= dt * 1.4; if (this.shake > 0) this.shake -= dt * 1.5;
    if (this.snuffing) { this.snuffing -= dt; if (H.state === 'air') { H.vy += 420 * dt; H.y += H.vy * dt; }
      if (this.snuffing <= 0) { this.snuffing = 0; Object.assign(H, {x: this.check, y: this.ground(this.check), vx: 0, vy: 0, flame: 1, sink: 0, state: 'ground', crouch: 0, grace: 3}); C.place(H.x + 170, H.y - 190); this.bolt = null; this.boltIn = 4; this.event('again'); } return; }
    const cy = H.y - 45, dist = Math.hypot(C.x - H.x, C.y - cy); H.grace -= dt; H.dist = dist;
    // ---- the lantern
    const gap = this.chasms.find(c => H.x > c[0] - 60 && H.x <= c[0]), reach = gap ? 760 : 500;
    H.near = H.far = 0;
    if (!this.peace && H.state === 'ground' && H.grace <= 0) {
      if (dist < 140) { H.near = 1 - dist / 190; H.flame -= dt * (.2 + Math.hypot(C.vx, C.vy) / 2600); }
      else if (dist > reach) { H.far = 1; H.flame -= dt * .045; }
      else H.flame = Math.min(1, H.flame + dt * .11);
      if (H.flame <= 0) return this.fail(dist < 200 ? 'You came too close. The lamp is out.' : 'He lost you, and the cold put out the lamp.');
    }
    // ---- lightning
    if (L.storm && H.x > L.storm && H.state === 'ground') {
      if (this.bolt) { this.bolt.t -= dt; if (this.bolt.t <= 0) { const hit = Math.abs(H.x - this.bolt.x) < 72; this.flash = 1; this.shake = .8; this.sound('thunder'); this.puff(this.bolt.x, this.ground(this.bolt.x) - 8, 30, 'spark'); this.struckAt = {x: this.bolt.x, t: .35}; this.bolt = null; this.boltIn = rand(4.5, 7); if (hit) { H.flame -= .5; if (H.flame <= 0) return this.fail('The storm found him.'); } } }
      else if ((this.boltIn -= dt) < 0) { const x = H.x + rand(60, 190); if (!this.chasms.some(c => x > c[0] - 30 && x < c[1] + 30)) this.bolt = {x, t: 1.9}; else this.boltIn = 1; }
    }
    if (this.struckAt && (this.struckAt.t -= dt) < 0) this.struckAt = null;
    // ---- in the air: the one time she may hold him
    if (H.state === 'air') {
      const held = dist < 165 && !!this.chasm(H.x); H.held = held; H.vy += (held ? (-36 - H.vy) * 4.5 : 430) * dt; H.y += H.vy * dt; H.x += 176 * dt; H.phase += dt * 2;
      const f = this.floor(H.x); if (H.y >= f && H.vy >= 0 && f < 1900) { if (H.y - f > 70) { H.x -= 8; H.vy = Math.max(H.vy, 60); if (H.y - f > 300) this.fail('He fell.'); return; } H.y = f; H.state = 'ground'; H.grace = 2.5; H.vy = 0; this.puff(H.x, f - 4, 12, 'mud'); this.sound('knock'); }
      else if (H.y > this.ground(H.x) + 330) this.fail('He fell. Stay close to him in the air.'); return;
    }
    // ---- the kirkyard
    const hers = this.objs.find(o => o.hers);
    if (this.kneel > 0) { this.kneel -= dt; H.vx = 0; if (this.kneel < 4.5 && !this.lampDown) { this.lampDown = {x: H.x + 24, y: this.ground(H.x + 24)}; H.lamp = false; this.event('lampdown'); } if (this.kneel <= 0) { this.peace = true; this.event('peace'); } return; }
    if (hers && !this.peace && hers.snow <= 0 && H.x > hers.x - 34) { this.kneel = 7; this.event('kneel'); return; }
    // ---- whom does he follow
    let tx = C.x, lured = null;
    if (dist > (this.peace ? 330 : reach)) tx = null;
    let best = this.peace ? 1e9 : dist; for (const o of this.objs) if (o.t === 'wisp' && o.gone <= 0) { const d = Math.hypot(o.x - H.x, o.y - cy); if (d < 330 && d < best) { best = d; tx = o.x; lured = o; } }
    H.lured = lured;
    let want = 0; if (tx !== null && Math.abs(tx - H.x) > (lured ? 8 : this.peace ? 70 : 46)) want = Math.sign(tx - H.x) * (this.peace ? 165 : 132);
    H.look = tx === null ? 0 : Math.sign(tx - H.x);
    const bog = this.bogs.find(b => !b.bridged && H.x > b.a && H.x < b.b);
    if (bog) { // in the peat
      if (lured) { want = Math.sign(want) * 46; H.sink = Math.min(1, H.sink + dt * .27); if (H.sink >= 1) return this.fail('The marsh has him.'); }
      else { H.sink = Math.max(.12, H.sink - dt * .3); want = (H.x - bog.a < bog.b - H.x ? -1 : 1) * 75; }
    } else { H.sink = Math.max(0, H.sink - dt * 2); }
    H.vx = lerp(H.vx, want, 1 - Math.exp(-dt * 6)); let nx = H.x + H.vx * dt; H.blocked = null;
    for (const o of this.objs) { const shut = o.t === 'gate' ? o.open < .8 : o.t === 'drift' ? o.snow > 0 : o.t === 'grave' ? o.hers && !this.peace : false; if (!shut) continue;
      const m = o.t === 'drift' ? 66 : o.t === 'grave' ? 30 : 22; if (H.x <= o.x - m + 1 && nx > o.x - m) { nx = o.x - m; H.blocked = o; } }
    if (!bog && !lured) for (const b of this.bogs) if (!b.bridged) { if (H.x <= b.a - 8 && nx > b.a - 12) { nx = Math.min(nx, b.a - 12); H.blocked = b; } if (H.x >= b.b + 8 && nx < b.b + 12) nx = b.b + 12; }
    for (const c of this.chasms) { if (H.x <= c[0] - 14 && nx > c[0] - 16) { nx = c[0] - 16; H.blocked = c; } if (H.x >= c[1] + 10 && nx < c[1] + 14) nx = c[1] + 14; }
    nx = Math.max(nx, 40);
    if (gap && H.x > gap[0] - 26 && C.x > lerp(gap[0], gap[1], .72) && tx !== null) { H.crouch += dt; if (H.crouch > .9) { H.crouch = 0; H.state = 'air'; H.vy = -265; H.face = 1; H.x = gap[0] + 2; this.event('leap'); return; } } else H.crouch = Math.max(0, H.crouch - dt * 2);
    const moved = Math.abs(nx - H.x) / dt; if (moved < 4) H.vx = 0; const op = H.phase; H.gv = lerp(H.gv || 0, moved, Math.min(1, dt * 12)); H.phase += moved * dt * TAU / (Gait.of(H.gv / 100).S * 100); if (Math.floor(op / Math.PI) !== Math.floor(H.phase / Math.PI)) this.sound('step');
    if (moved > 8) H.face = Math.sign(nx - H.x) || 1; else if (H.look) H.face = H.look;
    H.x = nx; const deck = this.bogs.find(b => b.bridged && H.x > b.a - 24 && H.x < b.b + 24); H.y = this.ground(H.x) - (deck ? 13 * smooth(Math.min(H.x - deck.a + 24, deck.b + 24 - H.x) / 24) : 0);
    for (const s of L.stones) if (H.x > s && s > this.check) { this.check = s; this.event('stone'); }
    if (H.x >= L.len && !this.over) { this.over = true; this.event('done'); }
  },

  stepQuiet(dt) { // after: two winds, and the heather
    const {C, mate: M} = this, a = this.t * .8, tx = C.x - C.face * 74 + Math.cos(a) * 26, ty = C.y + 14 + Math.sin(a * 1.4) * 30;
    M.vx = lerp(M.vx, clamp((tx - M.x) * 4.5, -900, 900), 1 - Math.exp(-dt * 4)); M.vy = lerp(M.vy, clamp((ty - M.y) * 4.5, -700, 700), 1 - Math.exp(-dt * 4));
    M.x += M.vx * dt; M.y = Math.min(M.y + M.vy * dt, this.ground(M.x) - 34); M.animate(dt, this.t + 50);
    this.H.x = C.x; this.H.y = this.ground(C.x);
    for (const s of [C, M]) { const i = this.col(s.x); for (let d = -9; d <= 9; d++) { const j = i + d; if (j >= 0 && j < this.bloom.length) this.bloom[j] = Math.min(1, this.bloom[j] + dt * 1.5 * (1 - Math.abs(d) / 10)); } }
    this.finale += dt; let n = 0; for (const b of this.bloom) if (b > .5) n++; this.bloomed = n / this.bloom.length;
    if (this.lastLine < LAST.length && this.finale > 7 + this.lastLine * 7.5 && this.bloomed > .07 * this.lastLine) { this.event('last', LAST[this.lastLine]); this.finale = 7 + this.lastLine * 7.5; this.lastLine++; if (this.lastLine === LAST.length) this.endIn = 9; }
    if (this.endIn && (this.endIn -= dt) <= 0) { this.endIn = 0; this.event('end'); }
  }
};
