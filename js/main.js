'use strict';
/* Screens, input, the order of events. */
{
const $ = id => document.getElementById(id), cv = $('c'), ctx = cv.getContext('2d'), stage = $('stage');
const STORE = 'let-me-in'; let saved = {reach: 0, feathers: []}; try { saved = {...saved, ...JSON.parse(localStorage.getItem(STORE) || '{}')}; } catch {}
const save = () => { try { localStorage.setItem(STORE, JSON.stringify({reach: saved.reach, feathers: [...W.feathers]})); } catch {} };
W.feathers = new Set(saved.feathers);
let scale = 1, paused = false, quote = null, lines = [], note = '', noteT = 0, S = null, cardT = 0, after = null, pointer = null, keys = {};
const total = LEVELS.reduce((n, l) => n + l.feathers.length, 0);

Draw.init(ctx);
function size() { const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return; scale = Math.min(r.height / 720, r.width / 620); const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.2e6 / (r.width * r.height))); cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr); const w = r.width / scale, h = r.height / scale; W.view = {w, h}; ctx.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0); Draw.size(Math.ceil(w), Math.ceil(h)); }
new ResizeObserver(size).observe(stage); size();

function inks(i) { const r = document.documentElement.style; r.setProperty('--paper', i.paper); r.setProperty('--ink', i.ink); }
let shown = null; function hint(s) { if (s === shown) return; shown = s; $('hint').textContent = s; }
function tell(s, secs) { note = s; noteT = secs; }
function count() { $('feathers').textContent = W.mode === 'window' && !W.feathers.size ? '' : `${W.feathers.size} of ${total} feathers`; }

/* ---- the window, first and last */
function openWindow(last) {
  W.mode = 'window'; W.card = false; S = {last, knocks: 0, broken: false, open: 0, frost: last ? .35 : 1, who: null, come: 0, books: 0, shake: 0, white: 0, wait: 0, seq: 0, t: 0};
  W.C ||= new Spirit(0, 0, {dress: '255,255,255', hair: '#1b1428', face: '#fff'}); W.C.place(W.view.w * .16, W.view.h * .46); W.C.gust = W.C.cool = 0; W.swirls = []; W.input.aim = null; document.body.classList.remove('playing');
  inks(INKS[last ? 'kirk' : 'window']); $('where').textContent = last ? 'Wuthering Heights, May 1802' : 'Let me in'; $('end').classList.remove('on'); quote = null; lines = []; count();
  if (last) tell('“Last night I was on the threshold of hell. To-day, I am within sight of my heaven.”', 7);
}
function knock() {
  if (!S || S.wait > 0 || S.seq) return; const C = W.C, b = Draw.win(), tx = W.view.w / 2 - b.w * .2, ty = b.y + b.h * .62, d = Math.hypot(tx - C.x, ty - C.y) || 1; C.gx = (tx - C.x) / d; C.gy = (ty - C.y) / d; C.gust = .3; W.swirls.push({x: C.x, y: C.y, a: Math.atan2(C.gy, C.gx), t: 0}); Sound.gust(); S.knocks++; S.wait = 1.7; S.hit = .28;
}
function struck() {
  S.shake = 1; Sound.knock();
  if (S.last) { S.who = 'heathcliff'; tell(['The window. He has left it unfastened.', 'Someone is crossing the room.', ''][S.knocks - 1], 5); if (S.knocks >= 2) { S.seq = 10; S.t = 0; } return; }
  if (S.knocks === 1) { S.who = 'lockwood'; tell('“Who are you?” “Catherine Linton. I’m come home: I’d lost my way on the moor!”', 6); }
  if (S.knocks === 2) { Sound.glass(); tell('“Let me in—let me in!”', 6); }
  if (S.knocks === 3) { Sound.glass(); S.broken = true; S.seq = 1; S.t = 0; tell('“I’ll never let you in, not if you beg for twenty years.” “It is twenty years.”', 6.5); }
}
function stepWindow(dt) {
  const C = W.C, I = W.input; W.t += dt; S.wait -= dt; S.shake = Math.max(0, S.shake - dt * 2.2); if (S.hit > 0 && (S.hit -= dt) <= 0) struck();
  C.gust -= dt; let wx = 0, wy = 0; if (C.gust > 0) { wx = C.gx * 1100; wy = C.gy * 1100; } else if (I.ax || I.ay) { wx = I.ax * 420; wy = I.ay * 420; } else { const a = I.aim ? {x: I.aim.x + W.view.w / 2, y: I.aim.y + W.view.h / 2} : {x: W.view.w * .16 + Math.sin(W.t * .5) * 40, y: W.view.h * .44 + Math.sin(W.t * .8) * 30}; wx = clamp((a.x - C.x) * 3.2, -540, 540); wy = clamp((a.y - C.y) * 3.2, -540, 540); }
  if (C.hurl > 0) { C.hurl -= dt; wx = -700; wy = -120; }
  const k = 1 - Math.exp(-dt * (C.gust > 0 ? 16 : 5)); C.vx = lerp(C.vx, wx, k); C.vy = lerp(C.vy, wy, k); C.x = clamp(C.x + C.vx * dt, 40, W.view.w - 40); C.y = clamp(C.y + C.vy * dt, 60, W.view.h - 40); C.animate(dt, W.t); for (let i = W.swirls.length; i--;) if ((W.swirls[i].t += dt) > 1.1) W.swirls.splice(i, 1);
  if (S.who && S.seq !== 2) S.come = Math.min(1, S.come + dt * .9); S.t += dt;
  if (S.seq === 1) { S.books = clamp((S.t - 1) / 3, 0, 1); if (S.t > 6.2) { S.seq = 2; S.t = 0; } }
  if (S.seq === 2) { S.come = Math.max(0, S.come - dt * 1.6); if (S.t > 1) { S.who = 'heathcliff'; S.seq = 3; S.t = 0; } }
  if (S.seq === 3 && S.t > 1.1) { S.open = Math.min(1, S.open + dt * 2.4); if (!S.flung) { S.flung = true; Sound.crash(); C.hurl = .5; tell('“Come in! come in! Cathy, do come. Oh, do—once more!”', 9); } if (S.t > 6.5 && S.open >= 1) return begin(0); }
  if (S.seq === 10) { if (S.t > 1.6) { S.open = Math.min(1, S.open + dt * .5); if (!S.flung) { S.flung = true; Sound.feather(5); tell('“Oh! my heart’s darling! hear me this time.”', 8); } } S.white = smooth((S.t - 4.4) / 3); if (S.t > 4) W.input.aim = {x: 0, y: 0}; if (S.t > 7.8) return begin(4); }
  hint(noteT > 0 ? note : S.last ? 'The window. Knock.' : S.seq ? '' : S.knocks ? 'Knock again.' : 'Move, then click or tap to knock at the window.');
}

/* ---- chapters */
function begin(n) {
  const L = LEVELS[n]; S = null; after = null; W.load(n); inks(W.ink); saved.reach = Math.max(saved.reach, n); save(); quote = null; lines = []; noteT = 0; $('where').textContent = L.name; $('end').classList.remove('on'); document.body.classList.add('playing'); count();
  if (n !== 4 && W.birds.length === 0) W.birds = [...W.feathers].map((_, i) => ({a: i, x: W.C.x - 300, y: W.C.y - 200, s: 1}));
  for (const b of W.birds) { b.x = W.C.x - 260; b.y = W.C.y - 160; }
  if (L.card) { $('cardTitle').textContent = L.name; $('cardText').textContent = L.card; $('card').classList.add('on'); cardT = 6; W.card = true; }
}
W.sound = k => ({gust: Sound.gust, hiss: Sound.gust, knock: Sound.knock, crash: Sound.crash, thunder: Sound.thunder, out: Sound.out, step: Sound.step})[k]?.();
W.event = (k, v) => {
  if (k === 'feather') { lines.push(v); Sound.feather(W.feathers.size); save(); count(); }
  if (k === 'fail') tell(v, 4); if (k === 'again') tell('He has found the last marker stone, and lit the lamp again.', 4);
  if (k === 'kneel') { lines = []; quote = null; tell('', 1); lines.push('I disturbed nobody, Nelly; and I gave some ease to myself.'); }
  if (k === 'lampdown') tell('He has set down the lamp.', 4.6); if (k === 'peace') tell('Nothing left to blow out. Go close to him, and walk him home.', 9);
  if (k === 'last') { lines.push(v); Sound.feather(v.length); }
  if (k === 'end') { $('end').classList.add('on'); document.body.classList.remove('playing'); tell(W.feathers.size === total ? 'Every lapwing is in the air.' : `${W.feathers.size} of ${total} lapwings are in the air. The rest are still on the moor.`, 1e9); }
  if (k === 'done') { after = 1.4; }
};
function advice() { const L = W.L, H = W.H; if (W.snuffing) return ''; if (W.mate) return W.finale < 14 ? 'Fly together. The heather wakes where you pass.' : '';
  if (W.peace) return H.dist > 330 ? 'Go back to him. He walks only beside you now.' : 'Walk him home.';
  if (H.near) return 'Too close. You are putting out his light.'; if (H.lured) return 'He is following the wrong light. Gust through it.'; if (H.state === 'air') return H.held ? 'Hold him.' : 'Fly to him. Bear him up!'; if (H.far) return 'He has lost you. Come back.';
  let s = ''; for (const [x, t] of L.hints) if (H.x >= x) s = t; const b = H.blocked; if (b && b.t === 'drift') s = 'Snow blocks the path. Gust through the drift.'; if (b && b.t === 'gate') s = 'Gust through the gate to open it.'; if (b && 'bridged' in b) s = 'He will not cross the bog. Gust the dead tree toward it.'; if (Array.isArray(b)) s = H.x > 0 && W.C.x > b[1] - 90 ? 'He is gathering himself. Be ready to fly to him.' : 'Cross the gap and call him from the far side.'; if (b && b.t === 'grave') s = 'One stone is hers. Gust the snow from it.'; return s; }

/* ---- loop */
let last = 0, acc = 0;
function tick(dt) { if (cardT > 0) { cardT -= dt; if (cardT <= 0) { $('card').classList.remove('on'); W.card = false; } } if (after !== null && (after -= dt) <= 0) { after = null; W.level === 3 ? openWindow(true) : begin(W.level + 1); } noteT -= dt; if (W.mode === 'window') stepWindow(dt); else W.step(dt); }
function frame(ms) {
  requestAnimationFrame(frame); const dt = Math.min(.05, (ms - last) / 1000 || 0); last = ms; if (paused) return;
  W.input.ax = (keys.ArrowRight || keys.KeyD ? 1 : 0) - (keys.ArrowLeft || keys.KeyA ? 1 : 0); W.input.ay = (keys.ArrowDown || keys.KeyS ? 1 : 0) - (keys.ArrowUp || keys.KeyW ? 1 : 0);
  acc += dt; while (acc > 1 / 60) { acc -= 1 / 60; tick(1 / 60); if (paused) break; }
  if (W.mode === 'window') Draw.window(S, dt, W.t); else { if (!W.card) hint(noteT > 0 ? note : advice()); else hint(''); Draw.moor(dt, quote); if (!quote && lines.length && !W.card) { const s = lines.shift(); quote = Draw.say(s); $('spoken').textContent = s; } if (quote && !Draw.passage(quote, W.ink.text, dt)) quote = null; }
  const C = W.C; Sound.frame(Math.hypot(C.vx, C.vy), W.mode === 'moor' && !W.peace && !W.card ? clamp(1.1 - W.H.flame * 1.4, 0, 1) : 0, W.mode === 'moor' && W.level === 4, W.mode === 'moor' && W.peace);
}

/* ---- hands */
const at = e => { const r = cv.getBoundingClientRect(); return {x: (e.clientX - r.left) / scale - W.view.w / 2, y: (e.clientY - r.top) / scale - W.view.h / 2}; };
const skip = () => { if (cardT > 0 && cardT < 5.2) cardT = Math.min(cardT, .01); };
function act() { Sound.start(); if (cardT > 0) return skip(); W.mode === 'window' ? knock() : W.gust(); }
cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse' || e.pointerId === pointer) W.input.aim = at(e); });
cv.addEventListener('pointerdown', e => { e.preventDefault(); cv.focus({preventScroll: true}); document.body.classList.toggle('touch', e.pointerType === 'touch'); if (e.pointerType === 'touch') { if (pointer === null || W.mode === 'window') { pointer = e.pointerId; W.input.aim = at(e); if (W.mode === 'window') act(); else Sound.start(); } else act(); } else { W.input.aim = at(e); act(); } });
for (const k of ['pointerup', 'pointercancel']) addEventListener(k, e => { if (e.pointerId === pointer) pointer = null; });
$('gust').addEventListener('pointerdown', e => { e.preventDefault(); act(); }); $('gust').addEventListener('click', e => { if (e.detail === 0) act(); }); $('card').addEventListener('pointerdown', () => { Sound.start(); skip(); });
addEventListener('keydown', e => { if (e.metaKey || e.ctrlKey || e.altKey) return; const btn = e.target.closest?.('button'); if (e.code === 'KeyM') return mute(); if (e.code === 'KeyP' || e.code === 'Escape') return pause(!paused); if (paused || btn && (e.code === 'Space' || e.code === 'Enter')) return; if (/^(Arrow|Key[WASD]$)/.test(e.code)) { keys[e.code] = true; W.input.aim = null; e.preventDefault(); } if ((e.code === 'Space' || e.code === 'Enter') && !e.repeat) { e.preventDefault(); act(); } });
addEventListener('keyup', e => { keys[e.code] = false; }); addEventListener('blur', () => { keys = {}; }); document.addEventListener('visibilitychange', () => { if (document.hidden && W.mode === 'moor') pause(true); });
function mute() { Sound.mute(!Sound.muted); $('mute').textContent = Sound.muted ? 'Unmute' : 'Mute'; $('mute').setAttribute('aria-pressed', Sound.muted); }
let wasMuted = false;
function pause(v) { if (v === paused) return; paused = v; $('pause').classList.toggle('on', v); if (v) { wasMuted = Sound.muted; if (!wasMuted) Sound.mute(true); $('chapters').innerHTML = LEVELS.map((l, i) => `<li><button data-i="${i}" ${i > saved.reach ? 'disabled' : ''}>${i > saved.reach ? 'Not yet walked' : l.name}</button></li>`).join(''); $('resume').focus(); } else { if (!wasMuted) Sound.mute(false); cv.focus({preventScroll: true}); } }
$('pauseBtn').onclick = () => pause(!paused); $('resume').onclick = () => pause(false); $('mute').onclick = () => { if (!paused) mute(); }; $('again').onclick = () => { W.birds = []; openWindow(false); };
$('chapters').onclick = e => { const i = e.target.dataset?.i; if (i !== undefined) { after = null; cardT = 0; $('card').classList.remove('on'); W.card = false; pause(false); Sound.start(); begin(+i); } };
/* for tests and for the curious */
window.game = {W, tick, begin, openWindow, get scene() { return S; }, act, pause};

openWindow(false);
self.claude?.hot?.snapshot?.(() => ({chapter: W.mode === 'moor' ? W.level : -1})); self.claude?.hot?.ready?.(d => { if (d?.chapter >= 0) begin(d.chapter); });
document.fonts?.load('20px "Homemade Apple"'); requestAnimationFrame(frame);
}
