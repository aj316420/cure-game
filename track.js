// The song is the level: every distance and every crowd is placed from song time.
// Times are seconds in the full song (3:53, a steady 112 BPM from the first bar to the last).
export const B = 60 / 112, T0 = .015, APART = 1.0, CLOSE = .285, LEAD = 3.04, FULL = 10;
export const song = k => T0 + k * B;
export const HITS = [80, 136, 200, 336, 368].map(song);   // where the beat drops back in

// each level: `from` is the song beat it starts on, and its own beats count from there

/* rows: [beat, kind, x, move]
   h  people with one gap at x: stay together      p  people in the middle: let go
   q  a queue in the middle for x beats            t  a dinner table in the middle for x beats
   l  light only, together at x                    s  light only, apart
   move: 'c' people step in to close the gap, a number makes the whole row cross the road */
export const LEVELS = [
  { name: 'The party', tip: 'Hold, slide, and let go.', place: 'hall', from: 16, end: 48, v: 2.8,
    rows: [[4,'h',0],[8,'h',-.8],[12,'h',.8],[16,'p'],[20,'h',-.9],[24,'p'],[28,'h',.6],[32,'h',-.6],[36,'p'],[40,'h',0],[44,'h',.9]] },
  { name: 'The long table', tip: 'Stay apart until the table ends.', place: 'hall', from: 68, end: 61, v: 3.0, tint: [.82,1.06,.98],
    rows: [[4,'h',.7],[8,'t',6],[18,'h',0],[22,'h',-.9],[26,'t',8],[38,'h',.8],[42,'p'],[45,'h',-.7],[48,'t',7],[58,'h',0]] },
  { name: 'The way out', tip: 'People step in. Watch the light, not the gap.', place: 'hall', from: 136, end: 43, v: 3.2, tint: [1.12,.86,1.12], carpet: 1,
    rows: [[4,'h',.5,'c'],[8,'h',-.8,'c'],[12,'p',0,'c'],[15,'h',.9,'c'],[18,'h',0,'c'],[21,'p',0,'c'],[24,'h',-.9,'c'],[27,'h',.3,'c'],[30,'p',0,'c'],[33,'h',.9,'c'],[36,'h',-.5,'c'],[39,'h',0,'c']] },
  { name: 'Wet street', tip: 'People cross the road. Follow the moving light.', place: 'street', from: 180, end: 60, v: 3.4,
    rows: [[4,'h',-.5],[8,'h',.5,.12],[12,'h',-.6,-.13],[16,'p'],[19,'h',.8,.14],[22,'h',-.8,-.14],[25,'p',0,'c'],[28,'h',.6,-.14],[32,'h',0,.12],[36,'h',-.9,.14],[39,'h',.7,-.15],[42,'p'],[45,'h',-.4,.15],[48,'h',.9,.14],[51,'p',0,'c'],[54,'h',0,-.15],[57,'h',-.8,.12]] },
  { name: 'Rain', tip: 'Apart, the rain puts their light out fast.', place: 'street', from: 240, end: 61, v: 3.5, tint: [.72,1.02,1.02], rain: 1,
    rows: [[4,'h',0],[7,'h',.8],[10,'p'],[13,'h',-.7,.12],[16,'q',4],[23,'h',.6],[26,'h',-.8,'c'],[29,'p'],[32,'h',.9,-.13],[35,'q',5],[43,'h',-.4,'c'],[46,'p'],[49,'h',.8,.13],[52,'h',-.8,'c'],[55,'p'],[58,'h',0]] },
  { name: 'Blackout', tip: 'No lamps. All they have is their own light.', place: 'street', from: 284, end: 57, v: 3.3, tint: [.82,.92,1.2], dark: 1,
    rows: [[4,'h',.4],[7,'h',-.7],[10,'p'],[13,'h',.8],[16,'h',-.2,'c'],[19,'p',0,'c'],[22,'h',-.9],[25,'h',.6,'c'],[28,'q',4],[35,'h',-.6],[38,'p'],[41,'h',.9,'c'],[44,'h',-.4],[47,'p',0,'c'],[50,'h',.7,'c'],[53,'h',0]] },
  { name: 'The bridge', tip: 'The wind pushes them. Steer against it.', place: 'bridge', from: 312, end: 58, v: 3.6, tint: [1.15,1.2,1.25], snow: 1, wind: .72,
    rows: [[4,'h',0],[7,'h',.5],[10,'h',-.5],[13,'p'],[16,'h',.6],[19,'h',-.3],[22,'h',.6,'c'],[25,'p'],[28,'h',-.6],[31,'h',.4,.1],[34,'q',4],[41,'h',-.5,-.1],[44,'h',.6,'c'],[47,'p',0,'c'],[50,'h',-.6,'c'],[53,'h',0]] },
  { name: 'Nobody else', tip: 'No crowd left. Run through every light.', place: 'street', from: 360, end: 44, tint: [1.2,.84,1.25], festoon: 1, dawn: [.10,.30],
    keys: [[0,0],[1.7,0],[3.1,3],[4.6,3],[6.4,1.3],[7.2,1.3],[7.9,5.6]], v: 5.6,
    rows: [[4,'l',0],[10,'l',.5],[12,'l',1.1],[14,'l',.3],[16,'l',-.6],[18,'l',-1.2],[20,'s'],[22,'l',.6],[24,'l',1.2],[25,'l',.7],[26,'l',.1],[27,'l',-.6],[28,'l',-1.2],[30,'s'],[32,'s'],[34,'l',1],[35,'l',.4],[36,'l',-.3],[37,'l',-1],[39,'s'],[41,'l',0]] },
  { name: 'The whole city', tip: 'Everything at once, and faster.', place: 'city', from: 160, turn: 22, end: 70, v: 4.3, tint: [1,.92,1.06], rain: .8, carpet: 1,
    rows: [[4,'h',.6,'c'],[7,'h',-.8,'c'],[10,'t',5],[17,'h',.9,'c'],[20,'h',0],[23,'p',0,'c'],[26,'h',-.8,.12],[28,'h',.6],[31,'q',4],[37,'h',-.6,'c'],[39,'h',.8,.13],[42,'p',0,'c'],[44,'h',-.9],[46,'h',.2,'c'],[49,'q',3],[54,'h',.9,-.13],[56,'h',-.2],[58,'p'],[60,'h',.8,'c'],[62,'h',-.8,.12],[64,'p',0,'c'],[67,'h',0]] },
  { name: 'A table for two', tip: 'Out of the dark, all the way to sunrise.', place: 'full', from: 304, end: null, stop: 57, dawnT: [43.5,55], quiet: [35.35, 37.33],
    speed: [[0,0],[1.7,0],[3.1,2.9],[20,3.1],[22,3.4],[34.4,3.4],[35.7,0],[37.25,0],[37.9,5.4],[48,5.4],[52,3.1],[55,1.6],[57,0]],
    lines: [[21.4,24.6,'So they walked out together.'],[37.9,41.2,'Nobody else. Just the light.'],[51.4,54.8,'A table for two.']],
    rows: [[4,'h',0],[8,'h',-.9,'c'],[12,'p'],[16,'h',.95,'c'],[20,'p',0,'c'],[24,'h',-.95,'c'],[28,'h',.7,.12],[32,'h',0],[36,'h',.85,.12],[40,'p',0,'c'],[44,'h',-.95,-.12],[48,'p',0,'c'],[52,'h',.95,'c'],[56,'h',-.5,.13],[58,'p'],
      [68,'l',0],[70,'l',.7],[72,'l',1.2],[74,'l',.4],[76,'l',-.6],[78,'l',-1.2],[80,'l',-.3],[82,'l',.8],[84,'l',1.2],[86,'l',.2],[88,'l',-.7],[90,'l',0]] },
  { name: 'The full song', tip: 'Every place, from the first note to sunrise.', place: 'journey', from: null, stop: 227, hard: 5, quiet: [105.0, 107.16],
    speed: [[0,0],[1.6,0],[4.2,2.7],[40,2.9],[42.6,3.0],[43.4,3.6],[67,3.6],[70,2.2],[72.4,2.2],[73.4,3.7],[103.4,3.7],[105.1,0],[107.05,0],[107.8,3.9],[125,3.9],[128,3.1],[162,3.2],[165,2.5],[179,2.6],[180.6,3.7],[191.5,3.7],[194.4,1.2],[196.9,1.2],[197.6,5.6],[215,5.6],[220,3.2],[224,1.6],[227,0]],
    lines: [[43.2,46.6,'So they walked out together.'],[73.4,76.6,'Then the rain came.'],[107.6,110.8,'They held on.'],[129.2,132.6,'The world went quiet.'],[164.4,168,'No light but their own.'],[197.6,201,'Nobody else. Just the light.'],[219.6,223.4,'A table for two.']],
    marks: { door: 43.1, bridge: [127.6, 163.6], festoon: [199, 214], street: 220.6 }, rows: null }
];

// the full song is long, so its rows are drawn from a pattern per part of the song
function journey() {
  let z = 4242; const rnd = () => (z = (z * 48271) % 2147483647) / 2147483647, out = []; let x = 0, side = 1;
  const part = (k0, k1, gap, mix, wide = .9) => {
    for (let k = k0, i = 0; k <= k1; k += gap) {
      let [kind, m] = mix[i++ % mix.length], mv;
      if (kind === 'q' || kind === 't') { const len = kind === 't' ? 6 : 4; if (k + len + 3 <= k1) { out.push([k, kind, len]); k += len + 3 - gap; continue; } kind = 'p'; }
      if (m === 'c') mv = 'c'; if (m === 'x') mv = (rnd() < .5 ? -1 : 1) * (.11 + rnd() * .03);
      if (kind === 'h') { side = -side; x = Math.round(side * (.25 + rnd() * .75) * wide * 100) / 100; }
      out.push([k, kind, kind === 'h' ? x : 0, mv]);
    }
  };
  part(12, 40, 4, ['h','h','p','h','h','p','hc','hc']); part(44, 68, 4, ['t','hc','p','hc','hc']); out.push([76, 'h', 0]);
  part(84, 124, 3, ['h','hx','p','hx','h','q','hx','pc','h']); out.push([132, 'l', 0]);
  part(139, 194, 3, ['hc','p','h','q','hc','hx','pc','h','h','q','hc','p']); part(203, 234, 3, ['h','hx','pc','hc','hx','p','h','q','hx']);
  part(241, 300, 4, ['h','p','hc','h','q','h','pc','hx','h'], .6);
  part(308, 332, 4, ['h','pc','hc','h','p','hc']); part(339, 357, 3, ['hc','pc','hx','h','p','hc']); out.push([363, 'l', 0]);
  out.push([370,'l',.5],[372,'l',1.1],[374,'l',.3],[376,'l',-.6],[378,'l',-1.2],[380,'s'],[382,'l',.6],[384,'l',1.2],[385,'l',.7],[386,'l',.1],[387,'l',-.6],[388,'l',-1.2],[390,'s'],[392,'s'],[394,'l',1],[395,'l',.4],[396,'l',-.3],[397,'l',-1],[399,'s'],[401,'l',0],[402,'l',.5],[403,'l',1],[405,'s'],[407,'l',-.8],[409,'l',.2],[411,'l',0]);
  return out;
}
LEVELS[FULL].rows = journey();
const HZ = 120;
export function make(n) {
  const d = LEVELS[n], whole = d.from === null, a = whole ? 0 : song(d.from) - LEAD, beat = k => whole ? song(k) : a + LEAD + k * B, stop = d.stop ? a + d.stop : beat(d.end), v = d.v;
  const keys = (d.speed || d.keys || [[0,0],[1.7,0],[3.1,v]]).map(([t, s]) => [a + t, s]); if (!d.speed) keys.push([stop - 2.6, v], [stop, 0]); keys.push([999, 0]);
  const speed = t => { for (let i = 1; i < keys.length; i++) if (t < keys[i][0]) { const [p, u] = keys[i - 1], [q, w] = keys[i], k = Math.max(0, (t - p) / (q - p)); return u + (w - u) * k * k * (3 - 2 * k); } return 0; };
  const table = [0], N = Math.ceil((stop - a + 4) * HZ); for (let i = 1; i <= N; i++) table.push(table[i - 1] + speed(a + i / HZ) / HZ);
  const dist = t => { const f = Math.min(Math.max(t - a, 0) * HZ, N - 1), i = f | 0; return table[i] + (table[i + 1] - table[i]) * (f - i); };
  const total = dist(stop), far = 1e4, M = d.marks, fin = d.place === 'full' || whole, hall = d.place === 'hall' ? total + 15 : whole ? dist(M.door) : d.place === 'full' ? dist(a + 21.3) : d.place === 'city' ? dist(beat(d.turn)) - 3 : -60;
  const street = whole ? dist(M.street) : fin ? dist(a + 51.6) : far;
  const bridge = d.place === 'bridge' ? [-60, total + 60] : whole ? M.bridge.map(dist) : null, festoon = whole ? M.festoon.map(dist) : d.festoon ? [12, total + 60] : null;
  let seed = 11 + n * 97; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const rows = [], tables = [], people = [];
  const put = (r, x, s, off = 0, slope = 0) => { const p = { x, s, off, slope, r }; r.people.push(p); people.push(p); };
  for (const [k, kind, x = 0, mv] of d.rows) {
    const t = beat(k), s = dist(t), apart = 'pqts'.includes(kind), slope = typeof mv === 'number' ? mv : 0, c = mv === 'c';
    const r = { k, t, s, x: apart ? 0 : x, apart, soft: kind === 'l' || kind === 's', slope, people: [] }; rows.push(r);
    if (kind === 'h') { const door = hall > 0 && Math.abs(s - hall) < 4; for (let q = -2.7; q <= 2.75; q += .6) { const px = q + (rnd() - .5) * .14, g = px - x; if (Math.abs(g) > .98 && !(door && Math.abs(px) > 1.8)) put(r, px, s + (rnd() - .5) * .8, c && Math.abs(g) < 2.3 ? Math.sign(g) * 1.25 : 0, slope); } }
    const outer = (s0, w) => { for (const m of [-1, 1]) for (const q of [1.8, 2.4]) if (rnd() < w) put(r, m * (q + rnd() * .12), s0 + (rnd() - .4) * .7); };
    if (kind === 'p') { for (const [px, e] of [[-.27, 0], [.3, .12], [.02, .85]]) put(r, px, s + e, c ? (px < 0 ? -1.7 : px > .1 ? 1.7 : -1.9) : 0); outer(s, 1); }
    if (kind === 'q' || kind === 't') {
      const s1 = dist(beat(k + x)); for (let q = 2; q <= x; q += 2) rows.push({ k: k + q, t: beat(k + q), s: dist(beat(k + q)), x: 0, apart: true, soft: true, slope: 0, people: [] });
      if (kind === 't') { tables.push({ s: s + .1, s1 }); for (let e = s; e < s1; e += 1.7) outer(e, .7); }
      else for (let e = s, i = 0; e < s1; e += .95, i++) { put(r, (i % 2 ? .12 : -.12) + (rnd() - .5) * .1, e); if (i % 3 === 0) outer(e, .6); }
    }
  }
  rows.sort((p, q) => p.t - q.t).forEach((r, i) => { r.i = i; });
  if (d.place !== 'bridge' && !d.festoon) for (let s = 4; s < Math.min(total + 14, street - 40); s += 2.1) for (const m of [-1, 1]) { const h = s < hall - 4; if (Math.abs(s - hall) > 4 && !(whole && (s > dist(191) || (s > bridge[0] - 4 && s < bridge[1] + 4))) && rnd() < (h ? .72 : .22)) people.push({ x: m * (h ? 3.25 + rnd() * 1.1 : 3.5 + rnd() * .8), s: s + rnd() * 1.4, off: 0, slope: 0 }); }
  const up = (p, q, t) => { const k = Math.min(1, Math.max(0, (t - p) / (q - p))); return k * k * (3 - 2 * k); }, hump = (p, q, u, w, t) => up(p, q, t) * (1 - up(u, w, t));
  const wind = t => (whole ? .6 * hump(130, 134, 159, 162, t) : d.wind ? d.wind * Math.min(1, Math.max(0, (t - a - 3) / 3)) : 0) * Math.sin((t - T0) / B * Math.PI / 9);
  // the full song changes weather and colour as it goes
  const TINT = [[0,1,1,1],[34,1.1,.88,1.1],[46,1,1,1],[76,.75,1.02,1.02],[110,1,.94,1.05],[130,1.12,1.18,1.25],[167,.85,.92,1.15],[183,1,.9,1.1],[199,1.2,.84,1.2],[216,1,1,1],[999,1,1,1]];
  const sky = !whole ? null : t => {
    let i = 1; while (TINT[i][0] < t) i++; const p = TINT[i - 1], q = TINT[i], k = (t - p[0]) / (q[0] - p[0]);
    return { tint: [1, 2, 3].map(j => p[j] + (q[j] - p[j]) * k), rain: hump(71, 74, 104.5, 108.5, t), snow: hump(125.5, 131, 161, 166, t), moon: hump(125, 129, 162, 166, t), dark: hump(162.5, 165.5, 179.4, 180.2, t) };
  };
  const words = q => q && q.map(([s, e, w]) => [a + s, a + e, w]);
  return { ...d, n, a, stop, fin, whole, bridge, festoon, sky, hard: d.hard ?? n, quiet: d.quiet && d.quiet.map(q => a + q), dawnT: whole ? [205, 225] : d.dawnT && d.dawnT.map(q => a + q), lines: words(d.lines), speed, dist, total, hall, street, table: fin ? total + 1.9 : far, rows, tables, people, wind };
}
