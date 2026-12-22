// Accessory progression trial (2026-12-22): two engines side by side on the self-loaded exercises, which the
// fitness-fatigue simulator (sim3.js) does not model.
//   node dev/sim/accessory.js <old engine.js> [new engine.js] [weeks] [seeds]
// Each exercise has one capacity Z (the weight for zero reps, Epley: reps to failure at w = 30 (Z / w - 1)). It
// wobbles 2% a day, loses `drift` reps to each set of a session, and grows a little with every set, less the further
// from failure the set ends. The lifter does the reps the plan writes and no more (what a tick logs), or fewer when
// they run out, and rates honestly ("honest") or taps 8 whenever the set was within 1.5 of it ("anchor").
// A model of the rule's behaviour, not of muscle: read weight changes, reps in reserve and misses, not the gain.
const path = require('path');
const [, , oldEngine, newEngine = path.join(__dirname, '..', '..', 'src', 'engine.js'), weeks = '57', seeds = '60'] = process.argv;
if (!oldEngine) { console.log('Usage: node dev/sim/accessory.js <old engine.js> [new engine.js] [weeks] [seeds]'); process.exit(2); }
const START = { lateral_raise: 25, tri_pushdown: 45, leg_curl: 80, lat_pulldown: 140 };
const load = (p) => { const f = path.resolve(p); delete require.cache[require.resolve(f)]; delete globalThis.Engine; require(f); return globalThis.Engine; };
const rng = (s) => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function run(E, seed, anchor, drift) {
  const R = rng(seed * 7919), g = () => (R() + R() + R() - 1.5) * 1.1, st = E.defaultState(), Z = {}, out = {};
  for (const [l, w] of [['squat', 335], ['bench', 285], ['deadlift', 375]]) E.applyTM(st, l, w);
  for (const k in START) { st.acc[k] = { weight: START[k], updated: '2026-01-01', reps: 12 }; Z[k] = START[k] * (1 + 14 / 30); out[k] = { z0: Z[k], sets: 0, far: 0, fail: 0, below: 0, ups: 0, downs: 0, rir: 0 }; }
  for (let i = 0; i < weeks * 4; i++) {
    const pos = E.position(st), light = pos.isDeload || pos.isTest || pos.rest, s = E.buildSession(st, 'full');
    if (!light) for (const e of s.exercises) {
      if (!START[e.ex]) continue;
      const o = out[e.ex], day = Z[e.ex] * (1 + g() * 0.02), before = st.acc[e.ex].weight;
      e.sets.forEach((x, n) => {
        const can = 30 * (day / x.w - 1) - drift * n; x.done = true; x.actualW = x.w; x.actualReps = Math.max(1, Math.min(x.reps, Math.floor(can + 1e-9)));
        const rir = can - x.actualReps; let q = Math.max(5, Math.min(10, Math.round((10 - rir + g() * 0.5) * 2) / 2)); if (anchor && x.actualReps === x.reps && Math.abs(q - 8) <= anchor) q = 8; x.rpe = q;
        o.sets++; o.rir += Math.max(0, rir); if (rir > 4) o.far++; if (rir < 0.75) o.fail++; if (x.actualReps < e.repRange[0]) o.below++;
        Z[e.ex] *= 1 + 0.00022 * Math.max(0, 1 - Math.max(0, rir - 1) / 5);
      });
      Z[e.ex] *= 1 - 0.00008;
      const p = E.accessoryProgress(st, { load: e.load, repRange: e.repRange, sets: e.sets.map(x => ({ kind: x.kind, done: true, w: x.w, reps: x.reps, actualReps: x.actualReps, rpe: x.rpe })) });
      st.acc[e.ex] = Object.assign({ weight: p.weight, updated: '2026-01-01', reps: e.repRange[0] }, p.goal > e.repRange[0] ? { goal: p.goal } : {});
      if (/^\+/.test(p.msg)) o.ups++; else if (p.weight < e.sets[0].w) o.downs++;
    }
    E.advanceDay(st);
  }
  for (const k in out) out[k].gain = (Z[k] / out[k].z0 - 1) * 100, out[k].w = st.acc[k].weight;
  return out;
}
console.log(`${weeks} weeks, ${seeds} seeds. start -> end weight | reps in reserve | sets over 4 from failure % | within 0.75 of failure % | under the range % | raises | drops | capacity %`);
for (const [name, anchor, drift] of [['honest', 0, 0.6], ['anchor', 1.5, 0.6], ['honest, tires faster', 0, 1]]) {
  console.log(`\n== ${name}`);
  for (const k in START) for (const [v, p] of [['old', oldEngine], ['new', newEngine]]) {
    const E = load(p), a = {}; for (let s = 1; s <= +seeds; s++) { const o = run(E, s, anchor, drift)[k]; for (const q in o) a[q] = (a[q] || 0) + o[q] / seeds; }
    const pc = (q) => (100 * a[q] / a.sets).toFixed(1).padStart(5);
    console.log(`${k.padEnd(14)}${v}  ${START[k]} -> ${a.w.toFixed(0).padStart(3)} | ${(a.rir / a.sets).toFixed(1).padStart(4)} | ${pc('far')} | ${pc('fail')} | ${pc('below')} | ${a.ups.toFixed(1).padStart(4)} | ${a.downs.toFixed(1).padStart(4)} | ${a.gain.toFixed(1)}`);
  }
}
