import { bindControls } from './controls.js?v=2';
import { load, loadSong, build, U, LS, LN, POOLS } from './world.js?v=2';
import { B, T0, HITS, FULL, APART, CLOSE, LEVELS, make } from './track.js';

const $ = i => document.getElementById(i), clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, k) => a + (b - a) * k;
const ease = (a, b, v) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const game = $('game'), show = (e, on) => {
  if (e === 'endUi') $(e).hidden = !on;
  $(e).classList.toggle('on', on);
}, hide = (e, off) => $(e).classList.toggle('off', off);
let W, V = null, rows = [];                 // renderer, the level being played
const dist = t => V.dist(t), speed = t => V.speed(t);

// ------------------------------------------------------------ sound
const A = { ctx: null, buf: null, src: null, t0: 0, off: 0, live: false, mute: false };
function wake() {
  if (A.disabled) return;
  try {
    if (!A.ctx) {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) { A.disabled = true; return; }
      const ctx = new C();
      A.out = ctx.createGain(); A.out.connect(ctx.destination);
      A.lp = ctx.createBiquadFilter(); A.lp.type = 'lowpass'; A.lp.frequency.value = 18000; A.lp.Q.value = .4;
      A.mus = ctx.createGain(); A.lp.connect(A.mus); A.mus.connect(A.out);
      A.ctx = ctx;
      ctx.onstatechange = () => {
        if (ctx.state === 'running' && mode === 'play' && !A.live && A.buf) playFrom(T);
        else if (ctx.state !== 'running' && A.live && mode === 'play') pause(true);
      };
    }
    if (A.ctx.state !== 'running') A.ctx.resume().catch(() => {});
  } catch { A.disabled = true; }
}
const SONG = 5597472, nap = ms => new Promise(q => setTimeout(q, ms)); let got = 0;
let songJob = null;
function fetchSong() {
  if (songJob || A.buf) return;
  A.err = false; got = 0;
  songJob = (async () => {
    const blob = await loadSong(n => { got += n; });
    const O = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    const decode = async ctx => {
      const bytes = await blob.arrayBuffer();
      return new Promise((ok, fail) => ctx.decodeAudioData(bytes, ok, fail));
    };
    // Keep the compressed Blob for a retry instead of duplicating it in memory.
    if (O) {
      try { A.buf = await decode(new O(2, 1, 44100)); } catch {}
    }
    if (!A.buf) {
      while (!A.ctx && !A.disabled) await nap(100);
      if (!A.ctx) throw new Error('Audio unavailable');
      A.buf = await decode(A.ctx);
    }
    // A slow download can finish after silent play has already begun.
    if (mode === 'play' && !A.live && !document.hidden) playFrom(T);
  })().catch(() => { A.err = true; }).finally(() => { songJob = null; });
}
function playFrom(t) {
  stop(); if (!A.buf || !A.ctx || A.ctx.state !== 'running') return false;
  const c = A.ctx, s = A.src = c.createBufferSource(); s.buffer = A.buf; s.connect(A.lp);
  A.mus.gain.cancelScheduledValues(c.currentTime); A.mus.gain.setValueAtTime(t > .1 ? .0001 : 1, c.currentTime); A.mus.gain.exponentialRampToValueAtTime(1, c.currentTime + (V && t - V.a < .1 ? 1.4 : .35));
  s.start(0, Math.min(t, A.buf.duration - .01)); A.t0 = c.currentTime - t; A.live = true; return true;
}
function stop(tape) {                          // true: the tape slows down, a number: fade out over that many seconds
  const s = A.src; A.live = false; A.src = null; if (!s) return; const n = A.ctx.currentTime;
  try { if (typeof tape === 'number') { A.mus.gain.cancelScheduledValues(n); A.mus.gain.setValueAtTime(1, n); A.mus.gain.linearRampToValueAtTime(.0001, n + tape); s.stop(n + tape + .05); } else if (tape) { s.playbackRate.setValueAtTime(1, n); s.playbackRate.linearRampToValueAtTime(.25, n + .8); A.mus.gain.cancelScheduledValues(n); A.mus.gain.setValueAtTime(1, n); A.mus.gain.linearRampToValueAtTime(.0001, n + .8); s.stop(n + .85); } else s.stop(); } catch {}
}
const tone = (fr, t, len, g, type = 'sine') => { if (!A.ctx || A.ctx.state !== 'running') return; const c = A.ctx, o = c.createOscillator(), v = c.createGain(), n = c.currentTime + t; o.type = type; o.frequency.value = fr; v.gain.setValueAtTime(.0001, n); v.gain.exponentialRampToValueAtTime(g, n + .012); v.gain.exponentialRampToValueAtTime(.0001, n + len); o.connect(v); v.connect(A.out); o.start(n); o.stop(n + len + .05); return o; };
const SC = [587.3, 784, 880, 1174.7, 1568, 1760];            // D, G and A sit in the song's key
const sfx = {
  chime(n) { const q = SC[n % SC.length]; tone(q, 0, 1.3, .085); tone(q * 2.003, 0, .7, .03); tone(q * 3.01, 0, .25, .012); },
  hit() { const o = tone(110, 0, .5, .5); if (o) o.frequency.exponentialRampToValueAtTime(38, A.ctx.currentTime + .3); tone(233, 0, .22, .05, 'sawtooth'); },
  cure() { [587.3, 784, 1174.7].forEach((q, i) => tone(q, i * .06, 1.5, .06)); },
  miss() { tone(196, 0, .3, .05, 'triangle'); }
};

// ------------------------------------------------------------ progress: best lights per level, kept in this browser
const KEY = 'cure-levels'; let best = LEVELS.map(() => 0), sizes = LEVELS.map((_, i) => make(i).rows.length);
try { const o = JSON.parse(localStorage.getItem(KEY) || '[]'); best = best.map((_, i) => Math.min(sizes[i], +o[i] || 0)); if (!best[9]) best[9] = Math.min(27, +localStorage.getItem('cure-best') || 0); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(best)); } catch {} };
const lights = (n, i) => { const k = n / sizes[i]; return k >= .95 ? 3 : k >= .75 ? 2 : k >= .5 ? 1 : 0; };
const open = i => i === 0 || i === FULL || lights(best[i - 1], i - 1) > 0;

// ------------------------------------------------------------ state
let mode = 'load', T = 0, L = .4, held = false, aim = 0, kx = 0, c = 0, cv = 0, sep = CLOSE, sv = 0, cold = [0, 0], prevS = 0, next = 0, streak = 0;
let found = 0, handT = 0, moveT = 0, cures = 0, hurt = 0, shake = 0, flash = 0, k = 0, join = 0, joined = false, darkHold = 0, fade = 0, lean = 0, wt = 0, hintFor = -1, steered = 0, lastT = 0, endAt = 0;
const lamp = new Float32Array(LN), keys = {};
const near = () => sep < .46;

function reset() {
  tableAt = k = lean = aim = 0;
  W.drift.value = 0; W.thread.uJoin.value = 0; U.uGlow.value = .5;
  $('dark').style.transition = ''; $('dark').style.setProperty('--k', 0);
  for (const id of ['chapter','tip','hint']) show(id, false);
  T = V.a; lastT = T; L = .5; c = cv = 0; sep = CLOSE; sv = 0; cold = [0, 0]; prevS = 0; next = 0; streak = found = handT = moveT = cures = 0; hurt = shake = flash = 0; darkHold = 0; steered = 0; lamp.fill(0); rows.forEach(r => { r.done = 0; }); W.skip(1, 0); }
function enter(n) {                            // build the place, let it appear, then start the song
  if (!V || V.n !== n) { V = make(n); rows = V.rows; W.stage(V); } reset(); fade = 0; step(1 / 60);
  if (mode === 'load') W.film.uFade.value = 1;
  W.render();
}
async function begin(n) {
  if (mode === 'cue') return;
  stop(); clearInput(); mode = 'cue'; hide('pz', true); for (const e of ['title', 'end', 'dark', 'endUi', 'menu', 'pause']) show(e, false); hide('titleUi', true); hide('hud', true); $('wait').hidden = false; document.body.classList.remove('sel');
  $('wait').textContent = 'One moment'; await nap(60);
  try { enter(n); } catch (error) {
    console.error(error); V = null; $('wait').hidden = true; menu();
    $('menu').querySelector('p').textContent = 'This level could not load. Try again or choose another level.'; return;
  }
  if (A.err && !A.disabled) fetchSong();
  const deadline = performance.now() + 15000;
  while (!A.buf && !A.err && !A.disabled && performance.now() < deadline) { $('wait').textContent = got < SONG ? `Loading the song, ${Math.round(got / SONG * 100)}%` : 'One moment'; await nap(60); }
  if (!A.buf || A.disabled) { $('wait').textContent = A.err || A.disabled ? 'Audio unavailable. Playing without music.' : 'Starting while the music loads.'; await nap(1300); }
  $('wait').hidden = true; $('lvl').textContent = n === FULL ? 'Full song' : `Level ${n + 1}`; chap = ''; say(''); mode = 'play'; last = performance.now(); acc = cnt = 0;
  hide('hud', false); hide('pz', false); game.focus({ preventScroll: true });
  if (document.hidden || contextLost || interrupted) pause(true); else playFrom(T);
}
function menu() {
  stop(); clearInput(); mode = 'menu'; for (const e of ['title', 'end', 'dark', 'endUi', 'pause']) show(e, false); hide('titleUi', true); hide('hud', true); hide('pz', true); show('menu', true); document.body.classList.add('sel');
  LEVELS.forEach((d, i) => { const b = $('L' + i), o = open(i), s = lights(best[i], i); b.disabled = !o; b.className = 'card' + (o ? '' : ' shut') + (i === FULL ? ' wide' : o && !s ? ' now' : ''); b.querySelector('.st').innerHTML = o ? dots(s) : 'Locked'; b.setAttribute('aria-label', `${i === FULL ? '' : `Level ${i + 1}, `}${d.name}. ${o ? `${s} of 3 lights` : 'Locked'}`); });
  const n = LEVELS.findIndex((_, i) => i !== FULL && open(i) && !lights(best[i], i)), f = $('L' + (n < 0 ? 0 : n)); f.focus({ preventScroll: true }); if (n > 1) f.scrollIntoView({ block: 'center' }); else $('menu').scrollTop = 0;
}
const dots = n => '<i class="on"></i>'.repeat(n) + '<i></i>'.repeat(3 - n);
function faint() { mode = 'faint'; darkHold = 0; stop(true); show('dark', true); say('Hold. They still have each other.'); hide('pz', true); }
function relight() {
  const t = T; mode = 'play'; L = .55; cold = [0, 0]; hurt = 0; flash = .7; cures++; W.skip(dist(t) - 3, dist(t + 1.25)); sfx.cure();
  rows.forEach(r => { if (r.t < t + 1.25 && !r.done) r.done = 3; }); prevS = dist(t); playFrom(t); show('dark', false); hide('pz', false); say('');
}
function finish() {
  const i = V.n, n = lights(found, i), old = best[i], last = V.fin, whole = i === FULL, pct = Math.round(100 * handT / Math.max(moveT, 1)); mode = 'end'; endAt = performance.now(); clearInput();
  if (found > old) { best[i] = found; save(); } if (!last) stop(.8);
  $('s1').textContent = `${found} of ${rows.length}`; $('s2').textContent = pct + '%'; $('s3').textContent = cures; $('stars').innerHTML = dots(n); $('stars').setAttribute('aria-label', `${n} of 3 lights`);
  const pass = whole || lights(best[i], i) > 0;
  $('endT').textContent = last && (n || whole) ? 'All they needed was each other.' : n === 3 ? 'Every step in the light.' : n ? `${V.name}, behind them.` : 'They need a little more light.';
  $('best').textContent = whole ? (old && found > old ? `New best. Last time it was ${old}.` : old ? `Best so far: ${Math.max(old, found)} lights` : 'You played the whole song.') : !n ? (pass ? 'You have already opened the next level.' : `Find ${Math.ceil(rows.length / 2)} lights to open the next level.`) : old && found > old ? `New best. Last time it was ${old}.` : old ? `Best so far: ${Math.max(old, found)} lights` : last ? 'You finished all ten levels.' : `Next: ${LEVELS[i + 1].name}`;
  const go = $('go'), re = $('again');
  // Ignore a release or double tap carried over from the last obstacle.
  const actions = [go, re, $('endMenu')];
  for (const b of actions) b.disabled = true;
  setTimeout(() => { if (mode === 'end') for (const b of actions) b.disabled = false; }, 450);
  go.hidden = !pass; go.textContent = last ? 'All levels' : 'Next level'; go.onclick = () => { if (mode !== 'end') return; wake(); last ? menu() : begin(i + 1); }; re.className = pass ? 'go quiet' : 'go'; re.onclick = () => { if (mode !== 'end') return; wake(); begin(i); };
  $('end').classList.toggle('scene', !last); show('end', true); show('endUi', true); hide('hud', true); hide('pz', true); setTimeout(() => { if (mode === 'end') (pass ? go : re).focus({ preventScroll: true }); }, 900);
}
function pause(on) {
  if (on && mode === 'play') {
    mode = 'pause'; clearInput(); stop(); show('pause', true); hide('pz', true); $('resume').focus();
  } else if (!on && mode === 'pause' && !contextLost && !document.hidden) {
    wake(); last = performance.now(); mode = 'play'; show('pause', false); hide('pz', false);
    playFrom(T); game.focus({ preventScroll: true });
  }
}

// ------------------------------------------------------------ input
let finger = false, interrupted = false, contextLost = false;
function aimAt(x) {
  const r = game.getBoundingClientRect(), w = Math.max(1, Math.min(r.width, r.height * .62));
  aim = clamp((x - r.left - r.width / 2) / (w / 2) * 1.75, -1.4, 1.4);
}
function press() { held = true; wake(); }
function release(cancelled = false) {
  held = !!(finger || keys.Space);
  if (held) return;
  if (cancelled) { if (mode === 'title') clearInput(); return; }
  wake();
  if (mode === 'title' && joined) best.some(b => b) ? menu() : begin(0);
}
const resetPointer = bindControls(game, {
  enabled: () => !contextLost && ['title', 'cue', 'play', 'faint'].includes(mode),
  start(x) { finger = true; aimAt(x); press(); },
  move(x) { const a = aim; aimAt(x); steered += Math.abs(aim - a); },
  end(cancelled) { finger = false; release(cancelled); },
  unlock: wake
});
function clearInput() {
  resetPointer(); finger = held = false;
  for (const q in keys) keys[q] = 0;
  if (mode === 'title') {
    joined = false; join = 0;
    $('title').style.setProperty('--j', 0); $('titleUi').style.setProperty('--j', 0);
    $('ask').textContent = 'Press and hold to bring them together';
  }
}
function interrupt() {
  clearInput();
  if (mode === 'play') pause(true);
  if (mode === 'end' && A.live) stop();
}
addEventListener('keydown', e => { if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return; if (e.code === 'Escape' || e.code === 'KeyP') return !e.repeat && pause(mode === 'play'); if (mode === 'menu' && /^Arrow/.test(e.code)) { const i = LEVELS.findIndex((_, q) => $('L' + q) === document.activeElement), w = innerWidth >= 760 ? 5 : 2, n = i === FULL ? (/Down|Right/.test(e.code) ? 0 : FULL) : i < w && e.code === 'ArrowUp' ? FULL : i + ({ ArrowRight: 1, ArrowLeft: -1, ArrowDown: w, ArrowUp: -w })[e.code]; if ($('L' + n) && !$('L' + n).disabled) { e.preventDefault(); $('L' + n).focus(); } return; }
  if (/play|faint|title/.test(mode) && /^(Space|Arrow)/.test(e.code)) { e.preventDefault(); if (e.code === 'Space' && !e.repeat && /title|play|faint/.test(mode)) { if (!finger) aim = 0; keys.Space = 1; press(); } keys[e.code] = 1; } });
addEventListener('keyup', e => { if (e.code === 'Space' && keys.Space) { keys.Space = 0; release(); } keys[e.code] = 0; });
addEventListener('blur', () => { interrupted = true; interrupt(); });
addEventListener('focus', () => { interrupted = false; });
addEventListener('pagehide', interrupt);
document.addEventListener('visibilitychange', () => { if (document.hidden) interrupt(); });
$('c').addEventListener('webglcontextlost', e => {
  e.preventDefault(); contextLost = true; interrupt();
  $('wait').hidden = false; $('wait').textContent = 'Restoring graphics…';
  $('resume').disabled = true; $('retry').disabled = true;
});
$('c').addEventListener('webglcontextrestored', () => {
  contextLost = false; $('resume').disabled = false; $('retry').disabled = false;
  $('wait').hidden = mode !== 'cue'; last = performance.now();
  if (W && V) { fit(); W.render(); }
});
$('pz').onclick = () => pause(true); $('resume').onclick = () => pause(false); $('retry').onclick = () => { if (mode !== 'pause' || contextLost) return; wake(); begin(V.n); }; $('toMenu').onclick = () => { if (mode === 'pause') menu(); };
$('endMenu').onclick = () => { if (mode === 'end') menu(); };
$('mute').onclick = () => { wake(); A.mute = !A.mute; if (A.out) A.out.gain.value = A.mute ? 0 : 1; $('waves').style.display = A.mute ? 'none' : ''; $('mute').setAttribute('aria-label', A.mute ? 'Unmute' : 'Mute'); game.focus({ preventScroll: true }); };

// ------------------------------------------------------------ words
let said = ''; function say(s) { if (s === said) return; said = s; if (s) $('hint').textContent = s; show('hint', !!s); }
let chap = ''; function words() {
  const t = T - V.a, h = (V.lines || []).find(q => T > q[0] && T < q[1]), s = t > .3 && t < 4.4 ? V.name : h ? h[2] : ''; if (s !== chap) { chap = s; if (s) { $('chapter').textContent = s; $('tip').textContent = t < 4.4 ? V.tip : ''; } show('chapter', !!s); show('tip', !!s && t < 4.4); }
  const r = rows[next], touch = keys.Space === undefined, quiet = V.quiet && T > V.quiet[0] && T < V.quiet[1];
  if (quiet) return say(held ? '' : 'Hold on');
  if (!r) return say(''); const w = r.t - T, one = V.n === 0; let m = '';
  if (t > 1.6 && !held && !r.apart && w > .3) m = 'Hold to keep them hand in hand';
  else if (one && next === 1 && w < 1.9 && steered < .25) m = touch ? 'Slide to steer them through' : 'Arrow keys steer them through';
  else if (r.apart && w < 1.75 && w > .05 && held && (one || r.i < 9 || V.whole && r.i < 14)) m = 'Let go. Pass on either side';
  say(m);
}

// ------------------------------------------------------------ rules
let tableAt = 0; function bump(i) { if (cold[i] > .5) { L -= .06; return; } cold[i] = 1; L -= .15 + V.hard * .006; hurt = 1; shake = 1; streak = 0; sfx.hit(); try { navigator.vibrate?.(60); } catch {} }
function rules(dt, S) {
  const xs = [c - sep, c + sep], tog = near();
  while (next < rows.length && rows[next].s <= S + .02) { const r = rows[next++]; if (r.done) continue;
    const ok = r.apart ? sep > .74 : tog && Math.abs(c - r.x) < .56 - V.hard * .012; r.done = ok ? 1 : 2;
    if (ok) { found++; L += r.soft ? .06 : .085; sfx.chime(streak++); flash = Math.max(flash, .10); } else { L -= .05; streak = 0; if (r.soft) sfx.miss(); } }
  for (const r of rows) if (r.done !== 3 && Math.abs(r.s - S) < 3) for (const p of r.people) if (p.s > prevS && p.s <= S) for (let i = 0; i < 2; i++) if (Math.abs(p.x - xs[i]) < .40) bump(i);
  for (const t of V.tables) if (S > t.s - .15 && S < t.s1 + .1 && sep < .60 && T > tableAt) { tableAt = T + .9; bump(c < 0 ? 1 : 0); }
  const quiet = V.quiet && T > V.quiet[0] && T < V.quiet[1], t = T - V.a, left = V.stop - T;
  if (tog) { L += dt * (quiet ? .22 : .022); for (let i = 0; i < 2; i++) if (cold[i] > 0) { cold[i] = Math.max(0, cold[i] - dt * .95); if (!cold[i]) { cures++; L += .07; sfx.cure(); flash = Math.max(flash, .16); } } }
  else if (t > 2.2 && left > 2.5) L -= dt * (quiet ? .02 : .085 + .085 * U.uRain.value);
  L = clamp(L); if (speed(T) > .5) { moveT += dt; if (tog) handT += dt; }
  const hit = HITS.find(h => T > h && lastT <= h && lastT > V.a + 2); if (hit) { const big = V.quiet && Math.abs(hit - V.quiet[1]) < .3; flash = big || V.whole && hit > 190 ? 1 : .45; if (big) L = Math.max(L, tog ? 1 : .75); shake = .4; }
  if (left < 2.6) L = Math.max(L, mix(.5, 1, ease(2.6, 0, left)));
  if (L <= 0 && t > 3 && left > 2.6) faint();
}

// ------------------------------------------------------------ one frame
function step(dt, sync = true) {
  wt += dt;
  if (mode === 'play') {
    const previous = T;
    T += dt;
    if (sync && A.live && A.ctx.state === 'running') {
      const d = A.ctx.currentTime - A.t0 - T;
      T = Math.max(previous, T + (Math.abs(d) > .12 ? d : d * .12));
    }
  }
  const S = dist(T), sp = speed(T), play = mode === 'play', t = T - V.a, left = V.stop - T, fin = V.fin, wnd = V.wind(T);
  // follow the finger
  if (keys.ArrowLeft || keys.ArrowRight) { const d = ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * dt * 3.4; aim = clamp(aim + d, -1.4, 1.4); steered += Math.abs(d); }
  const calmEnd = left < (fin ? 5.5 : 1.7), together = held || calmEnd || !play || t < 1, tx = calmEnd ? (fin ? -.62 * ease(5, 1.5, left) : 0) : held && play ? clamp(aim + wnd, -1.6, 1.6) : wnd * .18, ts = together ? CLOSE : APART;
  const spring = (x, v, t, w) => { const a = w * w * (t - x) - 2 * w * v; v += a * dt; return [x + v * dt, v]; };
  [c, cv] = spring(c, cv, tx, 8.5); [sep, sv] = spring(sep, sv, ts, together ? 11 : 10);
  if (play) { rules(dt, S); prevS = S; if (mode === 'play') words(); if (T >= V.stop + .5) finish(); }
  lastT = T;
  if (mode === 'faint') { darkHold = clamp(darkHold + (held ? dt / 1.3 : -dt / .8)); $('dark').style.setProperty('--k', darkHold); if (darkHold >= 1) relight(); }
  const quiet = !!(play && V.quiet && T > V.quiet[0] && T < V.quiet[1] - .04); if (play) { if (quiet !== !!k) { k = quiet; show('dark', quiet); darkHold = 0; $('dark').style.transition = quiet ? '' : 'none'; } if (quiet) { darkHold = clamp(darkHold + (held ? dt / 1.5 : -dt / 2)); $('dark').style.setProperty('--k', darkHold); } }

  // the music closes in when they are apart and opens when they are together
  const cutoff = mode !== 'play' ? 18000 : hurt > .35 ? 520 : near() || t < 3 || left < 3 ? 18000 : 1500;
  if (A.lp && cutoff !== A.cutoff) { A.cutoff = cutoff; A.lp.frequency.setTargetAtTime(cutoff, A.ctx.currentTime, .09); }

  // ---- light
  hurt = Math.max(0, hurt - dt * .9); shake = Math.max(0, shake - dt * 2.6); flash = Math.max(0, flash - dt * 1.7); fade = clamp(fade + dt * 1.2);
  const reach = V.quiet && T > V.quiet[0] - .2 && T < V.quiet[1] ? 2 : U.uDark.value > .5 && left > 1.5 ? -99 : V.whole && T > 194 && T < 197.1 ? 2 : 3 + L * 52; let avg = 0;
  const b0 = Math.floor((S - 14) / LS); for (let j = 0; j < LN; j++) { const i = b0 + (((j - b0) % LN) + LN) % LN, d = i * LS + 3 - S, on = d < reach && d > -12 ? 1 : 0, fl = L < .25 ? .75 + .25 * Math.sin(wt * 23 + i * 5) : 1; lamp[j] += (on * fl - lamp[j]) * (1 - Math.exp(-dt * (on ? 9 : 5))); if (d > 0 && d < 40) avg += lamp[j] / 7; }
  const u = U; if (V.sky) { const w = V.sky(T); u.uTint.value.set(...w.tint); u.uRain.value = w.rain; u.uSnow.value = w.snow; u.uBridge.value = w.moon; u.uDark.value = w.dark; } u.uLamp.value.set(lamp); u.uAvg.value = clamp(avg); u.uT.value = wt; u.uDawn.value = V.dawnT ? ease(...V.dawnT, T) : V.dawn ? mix(...V.dawn, ease(0, V.stop - V.a, t)) : 0; W.drift.value += (V.wind(T) * 2.6 + .3) * dt; const glow = clamp((.25 + L * .8) * (near() ? 1 : .45)); u.uGlow.value += (glow - u.uGlow.value) * (1 - Math.exp(-dt * 7));
  let q = 0; const pool = (x, s, r, w) => { if (q < POOLS) u.uPool.value[q++].set(x, s, r, w); };
  const see = 30 - 11 * u.uDark.value; for (const r of rows) { const d = r.s - S; if (d < -2.4 || d > see || r.done === 3) continue; const w = ease(see, see - 8, d) * (d < 0 ? (r.done === 1 ? 1.6 : .25) * ease(-2.4, 0, d) : 1); if (r.apart) { if (q < POOLS - 1) { pool(-APART, r.s, .52, w); pool(APART, r.s, .52, w); } } else pool(r.x + r.slope * Math.max(0, d), r.s, .82, w); }
  if (!fin) { const d = V.total - S; if (d < 26) pool(0, V.total, 1.15, ease(26, 16, d) * 1.1); }
  while (q < POOLS) u.uPool.value[q++].set(0, -99, 1, 0);

  // ---- the two of them
  const run = ease(4.0, 5.3, sp), amp = clamp(sp / 2.6) * mix(.40, .60, run), ph = Math.PI * (T - T0) / B; lean += (clamp(cv * .055 - wnd * .10, -.15, .15) - lean) * (1 - Math.exp(-dt * 10));
  const gap = sep * 2, link = 1 - ease(.75, 1.1, gap), want = ease(3.2, .9, gap), swing = -Math.sin(ph) * amp;
  const pose = (P, side, x, ch) => { const v = P.u; v.uBase.value.set(x, 0, -S); v.uPhase.value = ph + (side > 0 ? .35 * (1 - run) : 0); v.uAmp.value = amp; v.uRun.value = run; v.uLean.value = lean + side * sv * .018; v.uCold.value = ch;
    const inn = side < 0 ? P.arm.R : P.arm.L, out = side < 0 ? P.arm.L : P.arm.R; out.swing.value = Math.sin(v.uPhase.value + (side < 0 ? 0 : Math.PI)) * amp * -.85 * side * -1; out.ang.value = side * (.05 + run * .06); out.st.value = 1; return inn; };
  const reachTo = (arm, x, side, tx, ty) => { const px = x + arm.piv[0], py = arm.piv[1], dx = tx - px, dy = py - ty, L0 = .62, a = Math.atan2(dx, dy), rest = -side * .06; arm.ang.value = clamp(mix(rest, a, Math.max(link, want * .8)), -1.05, 1.05); arm.st.value = mix(1, clamp(Math.hypot(dx, dy) / L0, .86, 1.1), link); arm.swing.value = mix(swing * .5, Math.sin(ph) * amp * .28, link); };
  const mx = c - sep, wx = c + sep, im = pose(W.man, -1, mx, cold[0]), iw = pose(W.woman, 1, wx, cold[1]), hy = mix(.80, 1.0, want * (1 - link)), mid = c + .012;
  reachTo(im, mx, -1, link > .5 ? mid : wx - .2, hy); reachTo(iw, wx, 1, link > .5 ? mid : mx + .25, hy);
  const hand = (a, x) => [x + a.piv[0] + Math.sin(a.ang.value) * .62 * a.st.value, a.piv[1] - Math.cos(a.ang.value) * .62 * a.st.value]; const h1 = hand(im, mx), h2 = hand(iw, wx), hz = -S + .06; W.thread.uA.value.set(h1[0], h1[1], hz); W.thread.uB.value.set(h2[0], h2[1], hz);
  W.thread.uTh.value = ease(.7, 1.3, gap) * (.35 + L * .8); W.thread.uJoin.value += ((near() ? .10 + L * .16 + Math.max(...cold) * .5 : 0) - W.thread.uJoin.value) * (1 - Math.exp(-dt * 8));
  u.uPair.value.set(c, 0, -S); u.uFeet.value[0].set(mx, S, 0, 0); u.uFeet.value[1].set(wx, S, 0, 0);

  // ---- camera
  const cam = W.cam, wide = cam.aspect > 1, intro = ease(0, 3.6, t), last = fin ? ease(6, -.4, left) : ease(2.4, -.6, left) * .45, title = mode === 'title' || mode === 'load' ? 1 : 0;
  const D = mix(8.6, 6.1, intro) + last * 2.4 + run * .3, hgt = mix(1.75, 1.32, run) + last * .35, sh = calm ? 0 : shake * shake * .10, hhx = calm ? 0 : Math.sin(wt * .9) * .025 + Math.sin(ph) * .012 * amp, hhy = calm ? 0 : Math.sin(wt * 1.23) * .016 + Math.abs(Math.sin(ph)) * .022 * amp;
  cam.fov = (wide ? 40 : 49) + run * 5 - title * 4; const cx = c * .62 * (1 - last); cam.position.set(cx + hhx + Math.sin(wt * 61) * sh, hgt + hhy + Math.cos(wt * 53) * sh, -S + D); cam.lookAt(c * .72 * (1 - last) + hhx * .4, mix(1.28, 1.18, run) + last * .22, -S - 6); cam.rotateZ(-lean * .18);

  const m = W.film; m.uHurt.value = hurt * .9 + Math.max(...cold) * .14; m.uFlash.value = flash; m.uWarm.value = clamp(mix(.1, 1, L) * (near() ? 1 : .55) + u.uDawn.value * .5); m.uFade.value = fade; m.uExp.value = 1.25 - u.uDawn.value * .2; u.uFill.value = 1 - u.uDawn.value * .5;
  $('lv').style.transform = `scaleX(${L.toFixed(3)})`; $('him').classList.toggle('cold', cold[0] > 0); $('her').classList.toggle('cold', cold[1] > 0);
}

$('grid').innerHTML = [FULL, ...LEVELS.keys()].slice(0, FULL + 1).map(i => [LEVELS[i], i]).map(([d, i]) => `<li${i === FULL ? ' class="wide"' : ''}><button type="button" id="L${i}" class="card"><img loading="lazy" decoding="async" src="assets/level${i + 1}.webp" alt="" width="300" height="380"><span class="nm">${i === FULL ? '' : i + 1 + '. '}${d.name}${i === FULL ? '<small>All 3:53, through every place</small>' : ''}</span><span class="st"></span></button></li>`).join('');
LEVELS.forEach((_, i) => { $('L' + i).onclick = () => { if (mode === 'menu') { wake(); begin(i); } }; });

// ------------------------------------------------------------ loop, with quality that adapts to the device
let last = 0, acc = 0, cnt = 0; const fit = () => W.size(game.clientWidth || 1, game.clientHeight || 1);
function titleStep(dt) {
  const before = join;
  join = joined ? 1 : clamp(join + (held ? dt / .8 : -dt / .45));
  if (join >= 1 && !joined) { joined = true; $('ask').textContent = 'Now let go to begin'; sfx.chime(0); }
  if (before !== join) {
    const j = join * join * (3 - 2 * join);
    $('title').style.setProperty('--j', j); $('titleUi').style.setProperty('--j', j);
  }
}
function frame(now) {
  requestAnimationFrame(frame);
  const raw = Math.max(0, (now - last) / 1000); last = now;
  if (contextLost || document.hidden || ['pause','menu','cue'].includes(mode)) return;
  // The title and recovery are CSS stills. Avoid drawing the 3D world behind them.
  if (mode === 'title') { titleStep(Math.min(raw, .1)); return; }
  if (mode === 'end' && now - endAt > 1500) return;
  // Advance steering and collisions in small steps on slower displays.
  // Read the music clock only on the final step, and draw once per frame.
  const elapsed = Math.min(raw, .25), slices = Math.max(1, Math.ceil(elapsed / .05));
  for (let i = 1; i <= slices; i++) step(elapsed / slices, i === slices);
  if (mode === 'faint') return;
  W.render();
  if (mode !== 'play' || raw <= 0 || raw > .5) return;
  acc += raw;
  if (++cnt >= 30 || acc >= 1.2) {
    const avg = acc / cnt; acc = cnt = 0;
    if (avg > .023 && W.scale > .5) W.size(game.clientWidth || 1, game.clientHeight || 1, Math.max(.5, W.scale * (avg > .04 ? .75 : .87)));
  }
}
(async () => {
  try {
    const TOTAL = 8.4e5; let n = 0; const d = await load(b => { n += b; $('pb').style.transform = `scaleX(${Math.min(1, n / TOTAL)})`; });
    W = build($('c'), d); fit();
    const resize = () => {
      if (contextLost || !game.clientWidth || !game.clientHeight) return;
      fit(); if (V && ['pause','end','title','faint'].includes(mode)) W.render();
    };
    if (window.ResizeObserver) new ResizeObserver(resize).observe(game);
    else addEventListener('resize', resize);
    fetchSong(); enter(0); mode = 'title'; $('bar').style.visibility = 'hidden';
    $('ask').textContent = 'Press and hold to bring them together';
    game.focus({ preventScroll: true });
    if (location.hash === '#check') window.cure = { frame, step: dt => mode === 'title' ? titleStep(dt) : step(dt), W, wake, begin, menu, enter(n) { enter(n); for (const e of ['title', 'menu', 'end', 'endUi', 'dark']) show(e, false); hide('titleUi', true); hide('hud', false); mode = 'play'; }, get V() { return V; }, best, get s() { return { mode, n: V.n, T, L, c, sep, cold, found, cures, next, held, live: A.live }; }, set(o) { if ('held' in o) held = o.held; if ('aim' in o) aim = o.aim; if ('T' in o) { T = o.T; prevS = dist(T); next = rows.findIndex(r => r.t > T); if (next < 0) next = rows.length; lastT = T; stop(); } if ('L' in o) L = o.L; if ('cold' in o) cold = o.cold; if ('mode' in o) mode = o.mode; }, get rows() { return rows; }, stopLoop() { requestAnimationFrame = () => 0; } };
    else requestAnimationFrame(t => { last = t; frame(t); });
  } catch (e) { console.error(e); $('ask').textContent = 'Cure needs WebGL 2 and WebP. Check your connection and graphics settings, then reload.'; $('bar').style.visibility = 'hidden'; }
})();
