'use strict';
/* All sound is synthesised: the wind is filtered noise driven by how fast you fly;
   the tune is dealt out a phrase at a time and only played whole at the end. */
const Sound = (() => {
  let ac, out, wet, wind, windGain, whistle, whistleGain, muted = false, next = 0, idx = 0, beatAt = 0;
  // an air in D dorian, 3/4: [semitones from D4, beats]
  const TUNE = [[0,1],[3,1],[7,2],[5,1],[3,1],[2,1],[0,2],[-2,1],[0,3],[7,1],[9,1],[10,2],[9,1],[7,1],[5,1],[7,3],[3,1],[5,1],[7,2],[12,1],[10,1],[7,1],[5,2],[3,1],[2,1],[-2,1],[0,4]];
  const hz = s => 293.66 * 2 ** (s / 12);
  function start() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); out = ac.createGain(); out.gain.value = muted ? 0 : .8;
    const comp = ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination);
    const n = ac.sampleRate * 3, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const ir = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < n; i++) q[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.2; }
    wet = ac.createConvolver(); wet.buffer = ir; const wg = ac.createGain(); wg.gain.value = .32; wet.connect(wg).connect(out);
    const src = () => { const s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 2); return s; };
    const filt = (f, q) => { const b = ac.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; return b; };
    const gain = v => { const g = ac.createGain(); g.gain.value = v; return g; };
    wind = filt(260, .7); windGain = gain(.1); src().connect(wind).connect(windGain).connect(out);
    whistle = filt(700, 14); whistleGain = gain(.05); src().connect(whistle).connect(whistleGain).connect(out); whistleGain.connect(wet);
    Sound.noise = buf; next = ac.currentTime + 1.5;
  }
  function note(s, at, len, vol = .12, bow = false) {
    if (!ac) return;
    const g = ac.createGain(), f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = bow ? 900 : 1700;
    for (const det of [-5, 4]) { const o = ac.createOscillator(); o.type = bow ? 'sawtooth' : 'triangle'; o.frequency.value = hz(s); o.detune.value = det; o.connect(f); o.start(at); o.stop(at + len + 1.6); }
    g.gain.setValueAtTime(0, at);
    if (bow) { g.gain.linearRampToValueAtTime(vol * .45, at + .35); g.gain.setValueAtTime(vol * .45, at + len); g.gain.linearRampToValueAtTime(0, at + len + 1.2); }
    else { g.gain.linearRampToValueAtTime(vol, at + .012); g.gain.exponentialRampToValueAtTime(.0008, at + len + 1.4); }
    f.connect(g); g.connect(out); g.connect(wet);
  }
  function thud(freq, vol, dur, at = 0) {
    if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(freq * .4, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(g); g.connect(out); g.connect(wet); o.start(t); o.stop(t + dur);
  }
  function hiss(freq, q, vol, dur, to) {
    if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = Sound.noise; f.type = 'bandpass'; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to || freq, t + dur); f.Q.value = q;
    g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .15); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    s.connect(f).connect(g); g.connect(out); g.connect(wet); s.start(t, Math.random()); s.stop(t + dur);
  }
  return {
    start, get muted() { return muted; },
    mute(v) { muted = v; if (out) out.gain.setTargetAtTime(v ? 0 : .8, ac.currentTime, .05); },
    frame(speed, danger, whole, quiet) {
      if (!ac || ac.state !== 'running') return; const t = ac.currentTime, k = Math.min(1, speed / 700);
      wind.frequency.setTargetAtTime(220 + 620 * k, t, .25); windGain.gain.setTargetAtTime((quiet ? .03 : .09) + .2 * k, t, .25);
      whistle.frequency.setTargetAtTime(520 + 60 * Math.sin(t * .7) + 520 * k, t, .3); whistleGain.gain.setTargetAtTime(quiet ? .01 : .03 + .1 * k, t, .3);
      if (danger > .05 && t > beatAt) { thud(62, .5 * danger, .16); thud(52, .35 * danger, .2, .2); beatAt = t + 1.1 - .45 * danger; }
      const beat = whole ? .46 : .7;
      while (next < t + .4) {
        const [s, b] = TUNE[idx];
        note(s, next, b * beat, whole ? .13 : .06);
        if (whole) { if (idx % 3 === 0) note(s - 12 - (idx % 2 ? 5 : 0), next, b * beat * 2, .1, true); }
        else if (idx % 9 === 0) note([-24, -19, -26][(idx / 9) % 3 | 0], next, 5, .16, true);
        next += b * beat; idx = (idx + 1) % TUNE.length;
        if (idx === 0) next += whole ? 1.2 : 5; else if (!whole && idx % 9 === 0) next += 3.5;
      }
    },
    gust() { hiss(400, 1.2, .5, .7, 1500); }, knock() { thud(150, .9, .13); thud(140, .7, .12, .17); },
    glass() { for (let i = 0; i < 7; i++) note(40 + Math.random() * 16, ac ? ac.currentTime + i * .035 : 0, .1, .05); hiss(5000, .8, .4, .5); },
    thunder() { hiss(140, .5, 1.2, 2.6, 45); thud(48, .8, 1.2); }, crash() { thud(80, 1, .5); hiss(300, .6, .6, .8, 90); },
    step() { hiss(900, 1.5, .03, .07); },
    feather(k) { if (!ac) return; const i = (k * 4) % 24; for (let j = 0; j < 4; j++) note(TUNE[(i + j) % TUNE.length][0] + 12, ac.currentTime + j * .17, .5, .13); },
    out() { hiss(1800, 1, .4, .9, 200); note(-12, ac ? ac.currentTime : 0, 2.5, .3, true); note(-11, ac ? ac.currentTime : 0, 2.5, .22, true); }
  };
})();
