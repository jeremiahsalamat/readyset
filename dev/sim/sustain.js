// Set-to-set fatigue trial (2026-12-21): two engines side by side in a world where effort climbs within a session.
//   node dev/sim/sustain.js <old engine.js> [new engine.js] [weeks] [seeds] [lens B|F]
// The lifter loses capacity with every set until the session ends (opts.acutePerSet as a function): about one
// RPE point per 3.1% of capacity, so a true rise of 0.4 RPE a set is 1.25% a set; sets of five or fewer cost three
// quarters of that, a rest under 150 s a quarter more, and a set that really ended within half a rep of failure
// costs double (fatigue per set grows with how near failure it went). Worlds: drift 0.6x, 1x and 1.5x the engine's
// own assumption (so the rule is tried where its number is wrong), ratings pulled to the target shown when within
// a point of it ("anchor"), and an overhead press 8% weaker than the catalog's 62% of the bench ("ohp").
// Judge a rule by true gain at equal or lower fatigue, and here also by missed reps and sets ground out at 9.5+.
const path = require('path');
const { run, lens, LIFTS } = require('./sim3.js');
const [, , oldEngine, newEngine = path.join(__dirname, '..', '..', 'src', 'engine.js'), weeks = '36', seeds = '8', ln = 'F'] = process.argv;
if (!oldEngine) { console.log('Usage: node dev/sim/sustain.js <old engine.js> [new engine.js] [weeks] [seeds] [lens B|F]'); process.exit(2); }
const acute = (k) => (reps, rest, trueRpe) => 0.031 * 0.4 * k * (reps <= 5 ? 0.75 : 1) * (rest > 0 && rest < 150 ? 1.25 : 1) * (trueRpe >= 9.5 ? 2 : 1);
const WORLDS = {
  'drift 1x': { acutePerSet: acute(1) },
  'drift 1x anchor': { acutePerSet: acute(1), anchor: 1 },
  'drift 0.6x anchor': { acutePerSet: acute(0.6), anchor: 1 },
  'drift 1.5x anchor': { acutePerSet: acute(1.5), anchor: 1 },
  'drift 1x anchor ohp': { acutePerSet: acute(1), anchor: 1, trueMult: { ohp: 0.62 * 0.92 } },
  'drift 1x anchor deficit': { acutePerSet: acute(1), anchor: 1, patch: (E, st) => { st.settings.energy = 'deficit'; }, ph: { kFat: 1.15, kFit: 0.85 }, deficit: true },
};
const one = (engine, profile, world, seed) => {
  const W = WORLDS[world], base = lens[ln](profile);
  const o = Object.assign(base, { engine: path.resolve(engine), weeks: Number(weeks), seed }, W);
  if (W.deficit) { const p0 = require('./sim3.js').PHS[profile]; o.ph = Object.assign({}, base.ph || {}, { kFat: p0.kFat * W.ph.kFat, kFit: p0.kFit * W.ph.kFit }); }
  delete o.deficit;
  const r = run(o), M = r.macros.reduce((a, m) => { for (const k of ['fatSum', 'fatN', 'overDays', 'deepDays', 'stops', 'deloads', 'workSets', 'trueGrinds', 'misses', 'farSets', 'farMisses', 'crushed', 'hardSessions']) a[k] = (a[k] || 0) + (m.M[k] || 0); return a; }, {});
  return { gain: LIFTS.reduce((a, l) => a + (r.endCap[l] / r.fresh0[l] - 1) * 100, 0) / 3, fat: 100 * M.fatSum / M.fatN, over: M.overDays, deep: M.deepDays, miss: 100 * M.misses / Math.max(1, M.workSets), grind: 100 * M.trueGrinds / Math.max(1, M.workSets), farMiss: 100 * M.farMisses / Math.max(1, M.farSets), stops: M.stops, deloads: M.deloads, hard: M.hardSessions + M.crushed, sets: M.workSets };
};
const mean = (rows, k) => rows.reduce((a, r) => a + r[k], 0) / rows.length;
console.log(`lens ${ln}, ${weeks} weeks, ${seeds} seeds. gain % (mean of three lifts) | mean fatigue % | days over the line | missed-rep sets % | sets at true RPE 9.5+ % | far-variation missed sets % | fatigue stops | deloads | hard sessions | work sets`);
for (const world of Object.keys(WORLDS)) {
  console.log(`\n== ${world}`);
  for (const profile of ['normal', 'fragile', 'robust', 'noisy']) {
    for (const [name, eng] of [['old', oldEngine], ['new', newEngine]]) {
      const rows = []; for (let s = 1; s <= Number(seeds); s++) rows.push(one(eng, profile, world, s));
      console.log(`${profile.padEnd(8)} ${name}  gain ${mean(rows, 'gain').toFixed(2).padStart(6)} | fat ${mean(rows, 'fat').toFixed(2)} | over ${mean(rows, 'over').toFixed(1).padStart(5)} | miss ${mean(rows, 'miss').toFixed(2).padStart(5)} | 9.5+ ${mean(rows, 'grind').toFixed(1).padStart(5)} | far miss ${mean(rows, 'farMiss').toFixed(2).padStart(5)} | stops ${mean(rows, 'stops').toFixed(1).padStart(5)} | deloads ${mean(rows, 'deloads').toFixed(1)} | hard ${mean(rows, 'hard').toFixed(1).padStart(5)} | sets ${mean(rows, 'sets').toFixed(0)}`);
    }
  }
}
