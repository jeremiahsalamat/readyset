// Fuzz and property tests for the ReadySet engine and sanitizer.
// Run: node tests/engine_fuzz.js   (from the project folder)
const path = require('path');
require(path.join(__dirname, '..', 'src', 'engine.js'));
require(path.join(__dirname, '..', 'src', 'sanitize.js'));
require(path.join(__dirname, '..', 'src', 'appcore.js'));
const E = globalThis.Engine, AC = globalThis.AppCore;
let seed = 12345; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = (a) => a[Math.floor(rnd() * a.length)];
let fails = 0, checks = 0;
function expect(cond, msg, ctx) { checks++; if (!cond) { fails++; if (fails <= 40) console.log('FAIL', msg, ctx !== undefined ? JSON.stringify(ctx).slice(0, 300) : ''); } }
const finite = (v) => typeof v === 'number' && Number.isFinite(v);

// ---- 1. Random settings and maxes through buildSession at every program position ----
const PLATE_SETS = [[45, 35, 25, 10, 5, 2.5], [45, 25, 10, 5], [45, 10, 2.5, 1.25], [55, 45, 35, 25, 15, 10, 5, 2.5, 1.25], [45], []];
for (let i = 0; i < 400; i++) {
  const raw = {
    settings: { barWeight: pick([45, 35, 15, 20, 0, -5, 'x', 100, 1000]), plates: pick(PLATE_SETS), tmPct: pick([0.85, 0.875, 0.9, 0.925, 1.3, 0, 'abc']), dbIncrement: pick([2.5, 5, 0, 99]), cardioMin: pick([0, 60, -10, 9999]), restPrimary: pick([180, 0, 'q', 10000]), includePeak: pick([true, false, 'yes']), warmupSets: pick([true, false, undefined]), squatStyle: pick(['lowbar', 'highbar', 'x']), days: pick([['Mon'], [], 'Mon', ['Mon', 'Mon', 'Tue', 'Zzz']]) },
    lifts: { squat: { oneRM: pick([365, 0, 50, 2000, 1e9, -3, 'x', NaN]) }, bench: { oneRM: pick([255, 1, 95, 600, null]) }, deadlift: { oneRM: pick([425, 135, 900, 0.5]) } },
    program: { blockIdx: pick([0, 1, 2, 7, -1, 'a']), week: pick([1, 2, 3, 4, 5, 9, 0, -2]), dayIdx: pick([0, 1, 2, 3, 4, -1]), setAdj: { squat: pick([0, 2, 5, -9]), acc: pick([0, 1, 3]) }, loadAdj: { bench: pick([0, -0.5, 0.9]) }, swaps: pick([{}, { squat_variation: 'belt_squat' }, { squat_variation: 'nope' }, { bogus: 'comp_squat' }]), special: pick([null, { type: 'rest', weeksLeft: 1 }, { type: 'rest', weeksLeft: 99 }, { type: 'x' }]) },
    acc: pick([{}, { belt_squat: { weight: 135 } }, { bogus: { weight: 5 } }, { leg_curl: { weight: -20 } }]),
    setupDone: true,
  };
  const st = E.sanitizeState(raw);
  expect(st.settings.barWeight >= 5 && st.settings.barWeight <= 100, 'bar weight range', st.settings.barWeight);
  expect(st.settings.plates.length > 0, 'plates non-empty', st.settings.plates);
  expect(st.settings.increment === Math.min(10, 2 * Math.min(...st.settings.plates)), 'increment is one pair of the smallest plate, at most 10', { inc: st.settings.increment, plates: st.settings.plates });
  for (const mode of ['full', 'trim', 'light']) {
    let sess;
    try { sess = E.buildSession(st, mode); } catch (e) { expect(false, 'buildSession threw: ' + e.message, { p: st.program, lifts: st.lifts }); continue; }
    expect(sess.exercises.length === 5, 'five exercises', sess.exercises.length);
    expect(finite(sess.estMinutes) && sess.estMinutes > 0 && sess.estMinutes < 240, 'estMinutes sane', sess.estMinutes);
    for (const e of sess.exercises) {
      expect(e.sets.length >= 1 && e.sets.length <= 20, 'set count', { ex: e.ex, n: e.sets.length });
      for (const x of e.sets) {
        if (x.open) continue;
        if (e.load === 'bar') {
          expect(finite(x.w) && x.w >= st.settings.barWeight && x.w <= 2500, 'bar load sane', { ex: e.ex, w: x.w, lift: e.lift, tm: e.lift ? st.lifts[e.lift].tm : null });
          expect(E.plateLoad(x.w, st.settings.barWeight, st.settings.plates).exact, 'bar load is a total the plates make exactly', { w: x.w, bar: st.settings.barWeight, plates: st.settings.plates });
        }
        expect(Number.isInteger(x.reps) && x.reps >= 1 && x.reps <= 15, 'reps sane', { ex: e.ex, reps: x.reps });
        if (x.rpeTarget != null) expect(x.rpeTarget >= 5 && x.rpeTarget <= 10, 'rpe target range', x.rpeTarget);
      }
    }
  }
  expect(st.program.dayIdx === E.sanitizeState(st).program.dayIdx, 'sanitize idempotent on dayIdx');
  const before = st.program.dayIdx; E.weeklySets(st, 'squat'); expect(st.program.dayIdx === before, 'weeklySets restores dayIdx');
}

// ---- 2. Rep-max math properties ----
for (let n = 1; n < 30; n++) { expect(E.pctForRTF(n) > E.pctForRTF(n + 1), 'pctForRTF decreasing', n); }
for (let p = 0.3; p <= 1; p += 0.01) { const n = E.rtfForPct(p); expect(finite(n) && n >= 1 && n <= 40, 'rtfForPct finite', p); if (p < 1 && p >= 0.4) expect(Math.abs(E.pctForRTF(n) - p) < 0.01, 'rtf inverse', { p, n }); }
expect(Math.abs(E.e1rm(315, 6, 9.5) - 382) < 3, 'e1rm 315x6@9.5 ~382', E.e1rm(315, 6, 9.5));
expect(E.e1rm(100, 1, 10) === 100, 'single at 10 is the max');
expect(E.plannedRPE(0.7, 8) >= 5 && E.plannedRPE(0.7, 8) <= 10, 'plannedRPE range');
expect(finite(E.e1rm(0, 5, 8)) && E.e1rm(0, 5, 8) === 0, 'e1rm zero weight');
expect(finite(E.e1rm(200, 50, 8)), 'e1rm huge reps finite');

// ---- 3. liftCorrection properties ----
for (let i = 0; i < 2000; i++) {
  const planned = 45 + Math.round(rnd() * 500), reps = 1 + Math.floor(rnd() * 10), target = 5 + Math.round(rnd() * 10) / 2;
  const ev = []; const n = 1 + Math.floor(rnd() * 5);
  for (let k = 0; k < n; k++) ev.push({ w: planned * (0.7 + rnd() * 0.6), reps: pick([reps, reps, reps + 1, Math.max(1, reps - 3), 50, 0]), rpe: pick([null, 5, 6, 7, 8, 9, 10, 11, -1]), first: k === 0 });
  const r = E.liftCorrection(ev, planned, reps, target);
  if (r) {
    // The floor is 85% of the plan, stepping down 7.5% for each later set that was still too hard at the floor.
    expect(finite(r.w) && r.w >= planned * 0.85 * Math.pow(0.925, ev.length) - 1e-6 && r.w <= planned * 1.05 + 1e-6, 'correction within caps', { planned, w: r.w });
    expect(finite(r.est) && r.est > 0, 'estimate finite', r.est);
    expect(r.conf > 0 && r.conf <= 1, 'confidence range', r.conf);
  }
}
expect(E.liftCorrection([], 200, 5, 7) === null, 'no evidence -> null');
expect(E.liftCorrection([{ w: 200, reps: 5, rpe: 3.5, first: true }], 200, 5, 7) === null, 'RPE under 4 only -> null');
// The floor steps down when a set performed at the floor is still a full RPE over target, and holds otherwise.
{
  const p = 255, f0 = p * 0.85;
  const bad = [{ w: 255, reps: 3, rpe: 10, first: true, missed: true }, { w: 255, reps: 2, rpe: 10, missed: true }];
  const atFloor = E.liftCorrection(bad, p, 8, 8);
  expect(atFloor && Math.abs(atFloor.w - f0) < 1e-6 && atFloor.hitFloor, 'two bad sets land on the 85% floor', atFloor);
  const stillHard = E.liftCorrection(bad.concat([{ w: Math.round(f0), reps: 4, rpe: 9.5 }]), p, 8, 8);
  expect(stillHard && Math.abs(stillHard.w - f0 * 0.925) < 1e-6, 'still hard at the floor: floor steps down once', stillHard);
  const onTarget = E.liftCorrection(bad.concat([{ w: Math.round(f0), reps: 8, rpe: 8 }]), p, 8, 8);
  expect(onTarget && Math.abs(onTarget.w - f0) < 1e-6, 'on target at the floor: floor holds', onTarget);
  const again = E.liftCorrection(bad.concat([{ w: Math.round(f0), reps: 4, rpe: 9.5 }, { w: Math.round(f0 * 0.925), reps: 4, rpe: 9.5 }]), p, 8, 8);
  expect(again && again.w < f0 * 0.925 - 1 && again.w >= f0 * 0.925 * 0.925 - 1e-6, 'hard again: floor steps down twice', again);
}
// Low RPEs (4-5.5) count, lightly: an easier-than-planned set nudges the rest up, never past the +2.5% cap.
{
  const easy = E.liftCorrection([{ w: 200, reps: 8, rpe: 5, first: true }, { w: 200, reps: 8, rpe: 5 }], 200, 8, 7);
  expect(easy && easy.w > 200 && easy.w <= 200 * 1.025 + 1e-9 && easy.conf < 1, 'RPE 5 on a target-7 day nudges up, capped, low confidence', easy);
  const onTarget = E.liftCorrection([{ w: 200, reps: 8, rpe: 5, first: true }, { w: 200, reps: 8, rpe: 5 }], 200, 8, 5);
  expect(onTarget && Math.abs(onTarget.w - 200) < 4, 'RPE 5 on a target-5 day stays put', onTarget);
  const harder = E.liftCorrection([{ w: 200, reps: 8, rpe: 7, first: true }, { w: 200, reps: 8, rpe: 7 }], 200, 8, 5);
  expect(harder && harder.w < 200 && !harder.stop, 'RPE 7 on a target-5 day lowers the rest but is not a fatigue stop', harder);
  const grind = E.liftCorrection([{ w: 200, reps: 8, rpe: 7, first: true }, { w: 180, reps: 8, rpe: 9 }], 200, 8, 5);
  expect(grind && grind.stop, 'RPE 9 on a target-5 day, after a correction, is a fatigue stop', grind);
  const spike = E.liftCorrection([{ w: 200, reps: 8, rpe: 7, first: true }, { w: 200, reps: 8, rpe: 9 }], 200, 8, 5);
  expect(spike && !spike.stop && spike.w < 200, 'one spike at the planned weight corrects before it stops', spike);
  const s = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, current: { id: 's_1', phase: 'lift', exercises: [{ ex: 'comp_squat', slotKey: 'squat_primary', role: 'primary', lift: 'squat', sets: [{ kind: 'work', w: 255, reps: 8, done: true, rpe: 4 }] }] } }, { trusted: true });
  expect(s.current.exercises[0].sets[0].rpe === 4, 'RPE 4 survives a reload', s.current.exercises[0].sets[0]);
}
// Three RPE points over target on a non-first set -> about -9% (table), bounded by the floor.
{ const r = E.liftCorrection([{ w: 175, reps: 5, rpe: 8, first: false }], 175, 5, 5); expect(r.delta < -0.07 && r.delta > -0.15, 'RPE 8 vs 5 ~ -9%', r.delta); }

// ---- 4. Readiness and soreness ----
for (let i = 0; i < 500; i++) {
  const r = E.readinessScore({ sleep: pick([1, 2, 3, 4, 5]), energy: pick([1, 3, 5]), soreness: pick([1, 2.5, 4, 5]), motivation: pick([1, 5]) });
  expect(r.score >= 0 && r.score <= 100 && ['green', 'yellow', 'red'].includes(r.color), 'readiness range', r);
}
expect(E.sorenessFromGroups({}) === 1 && E.sorenessFromGroups({ legs: 4 }) === 5, 'soreness map');

// ---- 5. Long-run state machine: advance through 10 cycles with every block, both includePeak settings ----
for (const includePeak of [true, false]) {
  const st = E.sanitizeState({ settings: { includePeak }, lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  const seenBlocks = new Set(); let steps = 0;
  for (let i = 0; i < 4 * 60; i++) {
    const pos = E.positionLabel(st); seenBlocks.add(pos.block.id + (pos.isDeload ? '-D' : pos.isTest ? '-T' : ''));
    let s; try { s = E.buildSession(st, 'full'); } catch (e) { expect(false, 'buildSession threw in state machine: ' + e.message, st.program); break; }
    expect(s.dayId === E.DAYS[st.program.dayIdx].id, 'day id matches');
    if (rnd() < 0.05) E.startDeloadNow(st);
    if (rnd() < 0.02) E.startActiveRest(st, 1 + Math.floor(rnd() * 2));
    E.advanceDay(st); steps++;
    expect(st.program.dayIdx >= 0 && st.program.dayIdx < 4, 'dayIdx range', st.program);
    expect(st.program.week >= 1 && st.program.week <= E.totalWeeks(E.BLOCKS[st.program.blockIdx]), 'week range', st.program);
    if (!includePeak) expect(!E.BLOCKS[st.program.blockIdx].test || st.program.special, 'peak skipped when disabled', st.program);
  }
  expect(seenBlocks.has('build') && seenBlocks.has('strength') && seenBlocks.has('build-D'), 'cycled through blocks', Array.from(seenBlocks));
  if (includePeak) expect(seenBlocks.has('peak-T'), 'test week reached', Array.from(seenBlocks));
}

// ---- 6. Reviews with degenerate input ----
{
  const st = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  const r = E.weeklyReview(st, []); expect(r && r.log.length === 3 && !r.suggestDeload && r.setAdj.acc === 0, 'empty week review adds nothing', r);
  const r2 = E.weeklyReview(st, [null, { skipped: true }, { exercises: [] }]); expect(r2 && !r2.suggestDeload, 'degenerate week review');
  const m = E.mesoReview(st, [], false); expect(m && m.log.length >= 1, 'empty meso review');
  const m2 = E.mesoReview(st, [], true); expect(m2 && Object.keys(m2.oneRM).length === 0, 'empty test review');
  const c = E.calibrate(st, { exercises: [], date: '2026-01-01' }); expect(Array.isArray(c) && c.length === 0, 'calibrate no data');
  const c2 = E.calibrate(st, { exercises: [{ ex: 'comp_squat', lift: 'squat', slotKey: 'squat_primary', sets: [{ kind: 'work', done: true, w: 1e9, reps: 50, rpe: 10 }] }], skippedSlots: [], post: { difficulty: 2 }, date: '2026-01-01', blockIdx: 0, week: 1 });
  expect(st.lifts.squat.oneRM <= 365 * 1.025 + 0.01, 'absurd set cannot raise the max more than 2.5%', st.lifts.squat.oneRM);
  const c3 = E.calibrate(st, { exercises: [{ ex: 'comp_squat', lift: 'squat', slotKey: 'squat_primary', sets: [{ kind: 'work', done: true, w: 50, reps: 1, rpe: 10 }, { kind: 'work', done: true, w: 50, reps: 1, rpe: 10 }] }], skippedSlots: [], post: { difficulty: 2 }, date: '2026-01-02', blockIdx: 0, week: 1 });
  expect(st.lifts.squat.oneRM >= 365 * 0.9 - 0.01, 'absurd low set cannot drop the max below the block floor', st.lifts.squat.oneRM);
  void c2; void c3;
}

// ---- 7. Sanitizer rejects hostile input ----
{
  const hostile = JSON.parse('{"__proto__":{"polluted":1},"settings":{"name":"<img src=x onerror=alert(1)>","gistToken":"x; evil","plates":["45","<b>"],"days":["Mon","<script>"]},"sessions":[{"id":"../../x","exercises":[]},{"id":"ok1","dayName":"<script>","readiness":{"color":"\\" onclick=\\"x","score":"99"},"mode":"<x>","exercises":[{"ex":"constructor","slotKey":"squat_primary","sets":[]},{"ex":"comp_squat","slotKey":"squat_primary","name":"<i>","sets":[{"w":"1e400","reps":"-5","rpe":"99","kind":"<k>"}]}]}],"acc":{"__proto__":{"weight":1},"constructor":{"weight":2},"leg_curl":{"weight":"80"}},"program":{"blockIdx":"99","swaps":{"squat_variation":"<x>"}}}');
  const st = E.sanitizeState(hostile);
  expect(({}).polluted === undefined, 'no prototype pollution');
  expect(Object.getPrototypeOf(st) === Object.prototype, 'state prototype intact');
  expect(st.settings.name === '<img src=x onerror=alert(1)>' && !('gistToken' in st.settings), 'name kept as text, unknown settings dropped');
  expect(st.sessions.length === 1 && st.sessions[0].id === 'ok1', 'bad session id dropped', st.sessions.map(s => s.id));
  expect(st.sessions[0].dayName === 'Squat day' && st.sessions[0].readiness.color === 'yellow' && st.sessions[0].mode === 'full', 'enumerations coerced', st.sessions[0]);
  expect(st.sessions[0].exercises.length === 1 && st.sessions[0].exercises[0].name !== '<i>', 'unknown exercise dropped, name regenerated', st.sessions[0].exercises);
  const x = st.sessions[0].exercises[0].sets[0]; expect(x.w === null && x.reps === 0 && x.rpe === 10 && x.kind === 'work', 'set values clamped (1e400 is not finite -> null)', x);
  expect(Object.keys(st.acc).join() === 'leg_curl' && st.acc.leg_curl.weight === 80, 'acc keys whitelisted', st.acc);
  expect(st.program.blockIdx === 2 && Object.keys(st.program.swaps).length === 0, 'program clamped, bad swap dropped', st.program);
  expect(st.setupDone === false, 'setup not done without maxes');
}

// ---- 8. Engine review regressions ----
{
  const st = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  st.program.swaps = { hamstrings: 'rdl' };
  let s; try { s = E.buildSession(st, 'full'); } catch (e) { expect(false, 'rdl in accessory slot throws: ' + e.message); }
  if (s) { const r = s.exercises.find(e => e.ex === 'rdl'); expect(r && r.lift === 'deadlift' && r.sets.some(x => x.kind === 'work' && x.w >= 45), 'rdl accessory loaded from deadlift TM', r && r.sets); }
  st.program.swaps = {};
  st.program.blockIdx = 0; st.program.week = 3; st.program.setAdj.bench = 1;
  expect(E.weeklySetsWith(st, 'bench', { setAdj: 2, week: 4 }) > E.weeklySets(st, 'bench'), 'hypothetical count exceeds current');
  for (let w = 1; w <= 4; w++) { st.program.week = w; for (const l of ['squat', 'bench', 'deadlift']) { st.program.setAdj[l] = 2; expect(E.weeklySets(st, l) <= E.CAPS[l] + 3, 'max adj near cap', { l, w, n: E.weeklySets(st, l) }); st.program.setAdj[l] = 0; } }
  st.program.blockIdx = 1; st.program.week = 2; st.program.setAdj.squat = -2;
  const n = (m) => E.buildSession(st, m).exercises[0].sets.filter(x => x.kind === 'work').length;
  expect(n('trim') <= n('full') + 0 && n('light') <= n('full'), 'negative set adjustment kept on trim/light', { full: n('full'), trim: n('trim'), light: n('light') });
  st.program.setAdj.squat = 0;
  st.program.blockIdx = 2; st.program.week = 1; st.program.dayIdx = 0; E.startDeloadNow(st);
  expect(E.positionLabel(st).isRest && !E.positionLabel(st).isTest, 'deload-now in Peak gives an easy week, not the test week', E.positionLabel(st).label);
  const st2 = E.sanitizeState({ lifts: { squat: { oneRM: 345, blockStartRM: 400 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  E.calibrate(st2, { exercises: [{ ex: 'comp_squat', lift: 'squat', slotKey: 'squat_primary', sets: [1, 2, 3].map(() => ({ kind: 'work', done: true, w: 245, reps: 8, rpe: 9.5 })) }], skippedSlots: [], post: { difficulty: 3 }, date: '2026-01-01', blockIdx: 0, week: 1 });
  expect(st2.lifts.squat.oneRM <= 345, 'floor never raises the max', st2.lifts.squat.oneRM); // 245 x 8 @9.5 reads about 316, so the drop path runs (265 read about 342 and never reached it)
  const st3 = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  E.calibrate(st3, { exercises: [{ ex: 'comp_squat', lift: 'squat', slotKey: 'squat_primary', sets: [{ kind: 'work', done: true, w: 265, reps: 8, rpe: 7 }, { kind: 'work', done: true, w: 265, reps: 88, rpe: 7 }, { kind: 'work', done: true, w: 265, reps: 8, rpe: 7 }] }], skippedSlots: [], post: { difficulty: 2 }, date: '2026-01-01', blockIdx: 0, week: 1 });
  expect(st3.lifts.squat.oneRM <= 365 * 1.025 && (st3.lifts.squat.est || 0) < 365 * 1.16, 'typo reps cannot swing the estimate', st3.lifts.squat);
  const st4 = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  st4.program.week = 2; st4.program.dayIdx = 2; E.startActiveRest(st4, 1); for (let i = 0; i < 4; i++) E.advanceDay(st4);
  expect(st4.program.week === 2 && st4.program.dayIdx === 2 && !st4.program.special, 'easy week inserted mid-week resumes the same day', st4.program);
  const t0 = Date.now(); E.plateLoad(135, 45, [45, 0, -5, NaN]); expect(Date.now() - t0 < 1000, 'plateLoad terminates with bad plates');
  expect(E.readinessScore({}).score >= 0, 'readiness with missing answers');
  expect(E.liftCorrection([{ w: 100, reps: 5, rpe: 8 }], 0, 5, 7) === null, 'zero planned weight -> null');
}
// Regressions for the training-logic pass (program, autoregulation and long-term reviews).
{
  const mk = () => { const st = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true }); return st; };
  const st = mk();
  // Build deadlift uses sets of 6 (5 in week 4), the squat variation in Build A is the paused squat.
  st.program.blockIdx = 0; st.program.week = 1; st.program.dayIdx = 2;
  let s = E.buildSession(st, 'full');
  const dl = s.exercises.find(e => e.ex === 'comp_deadlift');
  expect(dl && dl.sets.filter(x => x.kind === 'work').every(x => x.reps === 6), 'Build deadlift sets of 6', dl && dl.sets);
  expect(s.exercises.some(e => e.ex === 'paused_squat'), 'Build A hinge day carries the paused squat', s.exercises.map(e => e.ex));
  // Bonus reps: primary only, capped at RPE 9 (Build week 3-4 give none at 85%+).
  st.program.week = 4; s = E.buildSession(st, 'full');
  expect(s.exercises.every(e => e.role === 'primary' || e.sets.every(x => !x.plus)), 'bonus reps only on the primary slot');
  st.program.week = 1; st.program.dayIdx = 0; s = E.buildSession(st, 'full');
  { const wk = s.exercises[0].sets.filter(x => x.kind === 'work'); expect(wk[wk.length - 1].plus > 0 && wk[wk.length - 1].ind && wk.slice(0, -1).every(x => !x.plus && !x.ind), 'Build week 1 primary carries bonus reps, on its last set only', wk); }
  // Earned sets land on the competition lift only.
  st.program.setAdj.squat = 2; s = E.buildSession(st, 'full');
  const nWork = (ex) => ex.sets.filter(x => x.kind === 'work').length;
  expect(nWork(s.exercises[0]) === 5, 'two earned sets on the competition squat', nWork(s.exercises[0]));
  st.program.dayIdx = 2; s = E.buildSession(st, 'full');
  const ps = s.exercises.find(e => e.ex === 'paused_squat');
  expect(ps && nWork(ps) === 3, 'variants get no earned sets', ps && nWork(ps));
  st.program.setAdj.squat = 0;
  // Trim mode: loads one step down, same sets and reps.
  st.program.dayIdx = 0; const full = E.buildSession(st, 'full'), trim = E.buildSession(st, 'trim');
  expect(nWork(trim.exercises[0]) === nWork(full.exercises[0]) && trim.exercises[0].sets.find(x => x.kind === 'work').w < full.exercises[0].sets.find(x => x.kind === 'work').w, 'trim keeps sets, lowers load', { full: full.exercises[0].sets[0], trim: trim.exercises[0].sets[0] });
  expect(trim.exercises[0].sets.every(x => !x.plus), 'trim carries no bonus reps');
  // Strength week 3 opens the primary with a single at RPE 8, which is skipped on a light day.
  st.program.blockIdx = 1; st.program.week = 3; st.program.dayIdx = 0;
  s = E.buildSession(st, 'full');
  const single = s.exercises[0].sets.find(x => x.kind === 'single');
  expect(single && single.reps === 1 && single.rpeTarget === 8 && single.w > s.exercises[0].sets.find(x => x.kind === 'work').w, 'opener single before the triples', s.exercises[0].sets.filter(x => x.kind !== 'warm'));
  expect(!E.buildSession(st, 'light').exercises[0].sets.some(x => x.kind === 'single'), 'no opener on a light day');
  { const sd = JSON.parse(JSON.stringify(st)); E.startDeloadNow(sd); expect(E.positionLabel(sd).isDeload && !E.buildSession(sd, 'full').exercises[0].sets.some(x => x.kind === 'single'), 'no opener in a deload week', E.buildSession(sd, 'full').exercises[0].sets.filter(x => x.kind !== 'warm')); }
  expect(!s.exercises.slice(1).some(e => e.sets.some(x => x.kind === 'single')), 'opener on the primary only');
  expect(s.exercises[0].rest === st.settings.restPrimary + 60, 'heavy block primary rest +60 s', s.exercises[0].rest);
  st.program.blockIdx = 0; expect(E.buildSession(st, 'full').exercises[0].rest === st.settings.restPrimary, 'Build primary rest unchanged');
  // Warm-up ramp for heavy targets: more steps, never fewer, and no jump off the bar over 40% of the target.
  for (const tgt of [295, 315, 405, 455, 600]) { const r = E.warmups(tgt, 45, 5, 'primary'); expect(r.length >= 5 && r[1].w - 45 <= tgt * 0.4 + 5 && r.every((x, i) => !i || x.w > r[i - 1].w), 'heavy warm-up ramps climb in sensible steps', { tgt, r: r.map(x => x.w) }); }
  // The stop rule: a miss, or a later set 2+ over target, flags stop; a clean session does not.
  expect(E.liftCorrection([{ w: 265, reps: 8, rpe: 7, first: true }, { w: 255, reps: 8, rpe: 9.5 }], 265, 8, 7).stop === true, 'stop on a corrected set 2+ over target');
  expect(E.liftCorrection([{ w: 265, reps: 8, rpe: 7.5, first: true }, { w: 265, reps: 8, rpe: 8 }], 265, 8, 7).stop === false, 'no stop when close to target');
  expect(E.liftCorrection([{ w: 265, reps: 6, rpe: 10, first: true, missed: true }], 265, 8, 7).stop === true, 'stop on a miss');
  // Audit 17 (C1P5): the result names what fired the stop, for the note under the exercise.
  { const plain = E.liftCorrection([{ w: 265, reps: 8, rpe: 10, first: true }, { w: 265, reps: 8, rpe: 10 }], 265, 8, 7);
    expect(plain.stop === false && plain.why === null, 'sets left at the plan, still 3 over target: no stop (the correction has not been tried), why null', plain);
    expect(E.liftCorrection([{ w: 265, reps: 8, rpe: 7, first: true }, { w: 255, reps: 8, rpe: 9.5 }], 265, 8, 7).why === 'over', 'a corrected set 2+ over: why over');
    expect(E.liftCorrection([{ w: 265, reps: 6, rpe: 10, first: true, missed: true }], 265, 8, 7).why === 'miss', 'a miss: why miss');
    const fl = E.liftCorrection([{ w: 200, reps: 8, rpe: 10, first: true }], 200, 10, 5); expect(fl.stop && fl.why === 'floor', 'under the floor: why floor', fl); }
  // Calibration: far-from-failure sets cannot lower a max unless the shortfall is large.
  const st2 = mk();
  const sess = (rpe, reps, w) => ({ exercises: [{ ex: 'comp_squat', lift: 'squat', slotKey: 'squat_primary', sets: [1, 2, 3].map(() => ({ kind: 'work', done: true, w, reps, rpe, rpeTarget: 6.5 })) }], skippedSlots: [], post: { difficulty: 2 }, date: '2026-01-01', blockIdx: 0, week: 1, mesoCount: 0 });
  E.calibrate(st2, sess(6.5, 8, 245)); // implies ~350 (-4%) from easy sets at a low target
  expect(st2.lifts.squat.oneRM === 365, 'easy sets at a low target do not lower the max', st2.lifts.squat.oneRM);
  E.calibrate(st2, sess(9.5, 8, 245)); // sets near failure: the drop is real
  expect(st2.lifts.squat.oneRM < 365, 'hard sets lower the max', st2.lifts.squat.oneRM);
  // One rise per lift per week.
  const st3 = mk(); st3.lifts.squat.est = 390;
  const up = (w) => ({ exercises: [{ ex: 'comp_squat', lift: 'squat', slotKey: 'squat_primary', sets: [1, 2, 3, 4].map(() => ({ kind: 'work', done: true, w, reps: 5, rpe: 8, rpeTarget: 8 })) }], skippedSlots: [], post: { difficulty: 2 }, date: '2026-01-01', blockIdx: 1, week: 2, mesoCount: 3 });
  E.calibrate(st3, up(330)); const after1 = st3.lifts.squat.oneRM; E.calibrate(st3, up(330)); const after2 = st3.lifts.squat.oneRM;
  expect(after1 > 365 && after2 === after1, 'a max rises at most once per week', { after1, after2 });
  // Layoff rule.
  const st4 = mk(); st4.program.blockIdx = 1; st4.program.week = 2; st4.program.setAdj.squat = 1;
  E.layoffAdjust(st4, 10); expect(st4.program.week === 2 && st4.program.setAdj.squat === 0 && st4.program.layoffPct === -0.05 && st4.lifts.squat.oneRM === 365, '7-13 days: same week, lighter, earned sets cleared', st4.program);
  { const same = JSON.parse(JSON.stringify(st4)); same.program.layoffPct = 0; expect(E.buildSession(st4, 'full').exercises[0].sets.find(x => x.kind === 'work').w < E.buildSession(same, 'full').exercises[0].sets.find(x => x.kind === 'work').w, 'layoff loads lighter than the same week without it'); } // (compared with Build week 1 and "|| true" before: it could not fail)
  E.layoffAdjust(st4, 16); expect(st4.program.week === 1 && st4.lifts.squat.oneRM === 355 && st4.program.layoffPct === -0.025, '14-20 days: week 1, maxes -2.5%', st4.lifts.squat.oneRM);
  E.layoffAdjust(st4, 30); expect(st4.program.blockIdx === 1 && st4.program.week === 1 && st4.lifts.squat.oneRM === 337.5 && st4.program.layoffPct === -0.05, '21-41 days: this block, week 1, maxes -5%', st4.lifts.squat.oneRM);
  E.layoffAdjust(st4, 50); expect(st4.program.blockIdx === 0 && st4.program.week === 1 && st4.lifts.squat.oneRM === 305 && st4.program.layoffPct === 0, '42+ days: Build week 1, maxes -10%', st4.lifts.squat.oneRM);
  const st4b = mk(); st4b.program.blockIdx = 2; st4b.program.macroPos = 4; st4b.program.week = 2; st4b.program.runCeil = { squat: 3, bench: 3, deadlift: 3 }; st4b.program.blockClean = false; st4b.program.dialMovesBlock = 1; E.layoffAdjust(st4b, 28);
  expect(st4b.program.blockIdx === 1 && st4b.program.macroPos === 3 && st4b.program.variantSet === 'B' && st4b.program.runCeil.squat === 1 && st4b.program.blockClean === true && st4b.program.dialMovesBlock === 0, 'a long gap in Peak goes back to the last Strength block, and the restart clears its bookkeeping', st4b.program);
  expect(E.layoffAdjust(mk(), 3).length === 0, 'short gaps do nothing');
  // Stall check: an unflagged lift that gained under 1% gets a set next macro; a flagged one loses one.
  const st5 = mk(); st5.lifts.squat.macroEst = 365; st5.lifts.squat.est = 366; st5.lifts.bench.macroEst = 255; st5.lifts.bench.est = 256; st5.lifts.bench.macroWasFlagged = true; st5.lifts.deadlift.macroEst = 400; st5.lifts.deadlift.est = 430;
  for (const k of ['squat', 'bench', 'deadlift']) st5.lifts[k].rated = 10;
  st5.lifts.squat.stallRun = 1; st5.lifts.bench.stallRun = 1;
  const stall = E.stallCheck(st5);
  expect(stall && stall.lines.length === 2 && st5.learned.build.squat === 1 && st5.learned.build.bench === -1 && stall.restWeeks === 2 && st5.learned.build.deadlift == null, 'stall rule', { stall, learned: st5.learned });
  expect(E.stallCheck(mk()) === null, 'no stall without a previous macro');
  const st5b = mk(); st5b.lifts.squat.macroEst = 365; st5b.lifts.squat.est = 366; st5b.lifts.squat.rated = 10; expect(E.stallCheck(st5b) === null && st5b.lifts.squat.stallRun === 1, 'one flat macro only starts the count', st5b.lifts.squat);
  st5b.lifts.squat.macroRated = 0; st5b.lifts.squat.est = 500; st5b.lifts.squat.rated = 20; expect(E.stallCheck(st5b) === null && st5b.lifts.squat.stallRun === 0, 'a macro that moved clears the count', st5b.lifts.squat);
  const st5c = mk(); st5c.settings.restPrimary = 240; st5c.settings.restSecondary = 180; /* long rests: the required work has no room (optional slots never count, F7) */ st5c.lifts.squat.macroEst = 365; st5c.lifts.squat.est = 366; st5c.lifts.squat.rated = 10; st5c.lifts.squat.stallRun = 1; st5c.learned = { build: { squat: 1 } }; const sc = E.stallCheck(st5c); expect(sc && /no room/.test(sc.lines[0]) && st5c.learned.build.squat === 1, 'no set promised when a session has no room for it', sc);
  const st5d = mk(); st5d.lifts.squat.macroEst = 365; st5d.lifts.squat.est = 366; st5d.lifts.squat.rated = 10; st5d.lifts.squat.stallRun = 1; st5d.program.macroDialDown = true; expect(E.stallCheck(st5d) === null && !(st5d.learned.build || {}).squat && st5d.program.macroDialDown === false, 'no upward step in a macro where the dial stepped down', st5d.learned);
  // Sanitizer: a session being edited keeps its target id; one without it is dropped; defaults.
  const st6 = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, current: { id: 's_1', phase: 'edit', editOf: 's_0', exercises: [] } });
  expect(st6.current && st6.current.phase === 'edit' && st6.current.editOf === 's_0', 'edit phase survives the sanitizer', st6.current);
  const st7 = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, current: { id: 's_1', phase: 'edit', exercises: [] } });
  expect(st7.current === null, 'edit phase without a target is dropped');
  expect(E.defaultState().settings.includePeak === false && !('cardioMin' in E.defaultState().settings) && !('cardioMin' in E.sanitizeState({ settings: { cardioMin: 40 }, setupDone: true }).settings), 'new defaults: no Peak, and no bike target (cardio is logged by hand since 2026-12-15; a stored target is dropped)');
  expect(mk().settings.includePeak === false, 'sanitizer defaults includePeak to false');
  expect(E.sanitizeState({ settings: { includePeak: true }, lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true }).settings.includePeak === true, 'stored includePeak true survives');
  // The dial recovers below zero after any clean block, steps above zero only when every lift was adding sets.
  const st8 = mk(); st8.program.volumeDial = -1; st8.program.blockIdx = 0; st8.program.week = 5; st8.program.dayIdx = 3; st8.program.blockClean = true;
  const r8 = E.advanceDay(st8); expect(r8.dialUp === true && st8.program.volumeDial === 0, 'dial recovers to 0 after a clean block', { r8, dial: st8.program.volumeDial });
  const st9 = mk(); st9.program.blockIdx = 0; st9.program.week = 5; st9.program.dayIdx = 3; st9.program.blockClean = true;
  E.advanceDay(st9); expect(st9.program.volumeDial === 0, 'dial stays at 0 without every lift at learned 2', st9.program.volumeDial);
  // Two straight weeks in the yellow zone: deload suggested and the dial steps down once per block.
  const st10 = mk(); st10.program.blockIdx = 0; st10.program.week = 3; st10.program.readinessHist = [70, 70, 70, 70, 70, 70]; st10.program.readinessLowWeeks = 1;
  const low = [1, 2, 3, 4].map(i => ({ id: 's' + i, skipped: false, readiness: { score: 45, color: 'yellow' }, post: { difficulty: 2 }, exercises: [], skippedSlots: [], week: 3, mesoCount: 0, blockIdx: 0 }));
  const r10 = E.weeklyReview(st10, low, low);
  expect(r10.suggestDeload === true && r10.volumeDial === -1, 'two low-readiness weeks: deload suggested, dial -1', { suggest: r10.suggestDeload, dial: r10.volumeDial, log: r10.log });
  st10.program.volumeDial = -1; st10.program.week = 4; st10.program.readinessLowWeeks = 2;
  const r10b = E.weeklyReview(st10, low, low);
  expect((r10b.volumeDial == null || r10b.volumeDial === -1), 'the dial moves at most once per block', { dial: r10b.volumeDial, log: r10b.log });
  // One week under 50 but not under 48 does nothing on its own (two in a row do, above).
  const st11 = mk(); st11.program.blockIdx = 0; st11.program.week = 3; st11.program.readinessHist = [70, 70, 70, 70, 70, 70];
  const low49 = low.map(s => Object.assign({}, s, { readiness: { score: 49, color: 'yellow' } }));
  const r11 = E.weeklyReview(st11, low49, low49);
  expect(!r11.suggestDeload && (r11.volumeDial || 0) === 0, 'one week at 49 is not chronic', { suggest: r11.suggestDeload, dial: r11.volumeDial });
  // Audit 17 (C1P10-01): the average is quoted rounded down, so a week of 49, 50, 50 (49.7, under the line) never reads "sat at 50".
  { const st = mk(); st.program.blockIdx = 0; st.program.week = 3; st.program.readinessLowWeeks = 1; const wk = [49, 50, 50].map((sc, i) => ({ id: 'q' + i, readiness: { score: sc, color: sc >= 50 ? 'green' : 'yellow' }, post: { difficulty: 2 }, exercises: [], skippedSlots: [], week: 3, mesoCount: 0, blockIdx: 0 }));
    const r = E.weeklyReview(st, wk, wk); expect(r.reasons.some(x => /readiness has sat at 49 for 2 weeks/.test(x)) && !r.reasons.some(x => /sat at 50/.test(x)), 'a second week at 49.7 reads 49, not 50', r.reasons); }
  // Audit 17 (C1P2-D01): one week under 48 (was 40) is chronic on its own: deload suggested, dial -1. A week at 45 did nothing before.
  const st11b = mk(); st11b.program.blockIdx = 0; st11b.program.week = 3; st11b.program.readinessHist = [70, 70, 70, 70, 70, 70];
  const r11b = E.weeklyReview(st11b, low, low);
  expect(r11b.suggestDeload === true && r11b.volumeDial === -1 && r11b.reasons.some(x => /^readiness/.test(x)), 'one week averaging 45 (under 48): deload suggested, dial -1', { suggest: r11b.suggestDeload, dial: r11b.volumeDial, reasons: r11b.reasons });
  const st11c = mk(); st11c.program.blockIdx = 0; st11c.program.week = 3; st11c.program.readinessHist = [70, 70, 70, 70, 70, 70];
  const at48 = low.map(s => Object.assign({}, s, { readiness: { score: 48, color: 'yellow' } }));
  expect(!E.weeklyReview(st11c, at48, at48).suggestDeload, 'a week averaging exactly 48 is not under 48', null);
}
// Regressions from the 2026-10-30 review.
{
  const mk = () => E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  // Self-loaded exercises in barbell slots belong to no lift (so they progress on their own and do not feed the barbell review).
  const st = mk();
  st.program.swaps = { press_secondary: 'db_shoulder', squat_variation: 'belt_squat' };
  for (let d = 0; d < E.DAYS.length; d++) {
    st.program.dayIdx = d;
    for (const e of E.buildSession(st, 'full').exercises) {
      if (e.ex === 'db_shoulder' || e.ex === 'belt_squat') expect(e.lift === null, 'self-loaded exercise has no lift', { ex: e.ex, lift: e.lift });
      if (E.EX[e.ex].tm) expect(!!e.lift, 'barbell exercise keeps its lift', { ex: e.ex });
    }
  }
  // The weekly review ignores a dumbbell press that finished below the top of its rep range.
  const st2 = mk(); st2.program.week = 2;
  const sess = { id: 'x', skipped: false, readiness: { score: 70, color: 'green' }, post: { difficulty: 2 }, skippedSlots: [], week: 2, mesoCount: 0, blockIdx: 0,
    exercises: [{ ex: 'db_shoulder', lift: null, role: 'secondary', slotKey: 'press_secondary', sets: [1, 2, 3].map(() => ({ kind: 'work', done: true, w: 50, reps: 12, actualReps: 9, rpe: 9, rpeTarget: 8 })) }] };
  const rv = E.weeklyReview(st2, [sess], [sess]);
  expect(!(rv.flags && rv.flags.bench), 'dumbbell rep-range shortfall does not flag bench', rv.flags);
  // Sanitizer keeps carried-weight links, the current exercise and the calibration base across a reload.
  const raw = { lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, program: { calibBaseTs: 1790000000000 },
    current: { id: 's_9', phase: 'lift', lastEi: 2, exercises: [{ ex: 'comp_squat', slotKey: 'squat_primary', role: 'primary', lift: 'squat', fold: 'closed', sets: [{ kind: 'work', w: 255, reps: 8, actualW: 225, manualW: true }, { kind: 'work', w: 255, reps: 8, actualW: 225, manualW: true, carriedFrom: 0 }] }] } };
  const cl = E.sanitizeState(raw, { trusted: true });
  expect(cl.current && cl.current.exercises[0].sets[1].carriedFrom === 0, 'carriedFrom survives a reload', cl.current && cl.current.exercises[0].sets[1]);
  expect(cl.current.exercises[0].sets[0].carriedFrom == null, 'no carriedFrom invented');
  expect(cl.current.lastEi === 2, 'current exercise survives a reload', cl.current.lastEi);
  expect(cl.current.exercises[0].fold === 'closed', 'fold state survives a reload');
  expect(cl.program.calibBaseTs === 1790000000000, 'calibration base survives a reload', cl.program.calibBaseTs);
  // Layoff: a fresh window and a new calibration base for every lift, in every branch.
  for (const days of [8, 15, 25]) {
    const s3 = mk(); s3.lifts.squat.oneRM = 380; s3.lifts.squat.blockStartRM = 365; s3.program.blockIdx = 1; s3.program.week = 3;
    const t0 = Date.now(); E.layoffAdjust(s3, days);
    expect(s3.program.chronicSince >= t0 && s3.program.calibBaseTs >= t0, 'layoff starts a fresh window', { days, p: s3.program.chronicSince });
    expect(['squat', 'bench', 'deadlift'].every(k => s3.lifts[k].blockStartRM === s3.lifts[k].oneRM), 'layoff rebases every lift', { days, squat: s3.lifts.squat });
  }
}
// ---------- Audit 8: whole-program pass ----------
{
  const mk8 = () => E.sanitizeState({ lifts: { squat: { oneRM: 300 }, bench: { oneRM: 200 }, deadlift: { oneRM: 350 } }, setupDone: true, settings: { tmPct: 0.9 } });
  const easy = (date, week, w) => ({ exercises: [{ ex: 'comp_squat', lift: 'squat', slotKey: 'squat_primary', sets: [1, 2, 3, 4].map(() => ({ kind: 'work', done: true, w, reps: 8, rpe: 5, rpeTarget: 7 })) }], skippedSlots: [], post: { difficulty: 2 }, date, blockIdx: 0, week, mesoCount: 0 });
  // An under-entered max rises from easy sets: held after one session, raised after the second.
  const u = mk8(); const l1 = E.calibrate(u, easy('2026-01-05', 1, 235)); const m1 = u.lifts.squat.oneRM; E.calibrate(u, easy('2026-01-12', 2, 235)); const m2 = u.lifts.squat.oneRM;
  expect(m1 === 300 && /at least/.test(l1.join(' ')) && m2 > 300 && m2 <= 307.5, 'easy sets prove a floor and raise an under-entered max slowly', { m1, m2, l1 });
  // Easy sets at a sensible max do not raise it.
  const v = mk8(); E.calibrate(v, easy('2026-01-05', 1, 200)); E.calibrate(v, easy('2026-01-12', 2, 200)); expect(v.lifts.squat.oneRM === 300, 'easy sets at a fair max change nothing', v.lifts.squat.oneRM);
  // "Too easy? Raise it in Settings" (A14-C3-09): three easy sessions in a row, and only when their floor reading is at least the max.
  const easy3 = (st, w) => { let l = []; for (const d of ['2026-01-05', '2026-01-07', '2026-01-09']) l = E.calibrate(st, easy(d, 1, w)); return l.join(' '); };
  { const st = mk8(), l = easy3(st, 205); expect(!/Too easy\?/.test(l) && /too easy to read; 1RM stays 300/.test(l) && st.lifts.squat.easyRun === 3, 'three easy sessions whose floor reads under the max (about 295 on 300) give no "Too easy?" note', l); }
  { const st = mk8(), l = easy3(st, 212.5); expect(/Squat: 3 sessions under RPE 6\.5\. Too easy\? Raise 300 in Settings/.test(l) && st.lifts.squat.oneRM === 300, 'three easy sessions whose floor reads at least the max (about 301 on 300) give the note', l); }
  { const at = E.sessionEstimate(easy('x', 1, 210), 'squat', 297.5, { minRpe: 4, floorRpe: E.TUNE.calibrate.minRpe }).est, st = E.sanitizeState({ lifts: { squat: { oneRM: at }, bench: { oneRM: 200 }, deadlift: { oneRM: 350 } }, setupDone: true, settings: { tmPct: 0.9 } });
    const l = easy3(st, 210); expect(st.lifts.squat.oneRM === at && /Too easy\?/.test(l), 'a floor reading exactly at the max is enough for the note', { at, l }); }
  { const st = mk8(); E.calibrate(st, easy('2026-01-05', 1, 212.5)); const l = E.calibrate(st, easy('2026-01-07', 1, 212.5)).join(' '); expect(!/Too easy\?/.test(l), 'two easy sessions are not yet three: no note', l); }
  // Sets without RPEs are not "on target".
  const w = mk8(); w.program.week = 2;
  const noRpe = [0, 1, 2, 3].map(d => { w.program.dayIdx = d; const s = E.buildSession(w, 'full'); s.exercises.forEach(e => e.sets.forEach(x => { x.done = true; x.actualReps = x.reps; })); return Object.assign(s, { mode: 'full', post: { difficulty: 2 }, soreness: { legs: 1, push: 1, hinge: 1 } }); });
  w.program.dayIdx = 3; const rv = E.weeklyReview(w, noRpe, noRpe);
  expect(!rv.log.some(l => /\+1 set/.test(l) && /Squat|Bench|Deadlift/.test(l)) && rv.log.some(l => /no RPEs logged/.test(l)), 'no RPEs, no earned sets', rv.log);
  // Forced-light days are not a chronic signal.
  const f = mk8(); f.program.week = 3;
  const lightS = (red, forced) => ({ exercises: [], skippedSlots: [], mode: 'light', readiness: { score: red ? 30 : 70, color: red ? 'red' : 'green' }, forcedLight: forced || undefined, post: { difficulty: 2 }, ts: 1, blockIdx: 0, week: 3, mesoCount: 0 });
  const wk = [lightS(true), lightS(true), lightS(false, true), lightS(false, true)];
  const rf = E.weeklyReview(f, wk, wk);
  expect(!rf.reasons.some(r => /light sessions this block/.test(r)), 'two reds then forced-light days do not count as chronic', rf.reasons);
  // Deload now with one accumulation week left runs the block's own deload.
  const d = mk8(); d.program.week = E.BLOCKS[0].weeks; d.program.dayIdx = 1; E.startDeloadNow(d);
  expect(d.program.week === E.BLOCKS[0].weeks + 1 && !d.program.special && E.position(d).isDeload, 'deload now in the last week jumps to the planned deload', d.program);
  // An inserted deload keeps the calibration floor and moves the replay base.
  const g = mk8(); g.program.week = 2; g.lifts.squat.oneRM = 280; const t0 = Date.now(); E.startDeloadNow(g);
  expect(g.lifts.squat.floorRM === 300 && g.program.calibBaseTs >= t0, 'inserted deload keeps the floor', g.lifts.squat);
  // Test week: a single at 98% of the max does not bump it; a miss caps it; no RPE reads as RPE 9.
  const tst = (wt, reps, rpe) => [{ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets: [{ kind: 'test', done: true, w: wt, reps: 1, actualReps: reps, rpe }] }], skippedSlots: [], mode: 'full' }];
  const t1 = mk8(); t1.settings.autoCalibrate = false; const r1 = E.mesoReview(t1, tst(285, 1, 9), true);
  expect(!(r1.oneRM.squat > 300), 'a test under the max does not bump it', r1);
  const r2 = E.mesoReview(t1, tst(310, 0, null), true); expect(!r2.oneRM.squat, 'a missed single above the max holds it', r2);
  const r2b = E.mesoReview(t1, tst(295, 0, null), true); expect(r2b.oneRM.squat === 287.5, 'a miss under the max caps it just under the miss', r2b);
  { const near = E.mesoReview(t1, tst(305, 0, null), true), past = E.mesoReview(t1, tst(307.5, 0, null), true); expect(near.oneRM.squat === 297.5 && !past.oneRM.squat, 'a miss just over the max (305 on 300) still caps it just under the miss; once "just under" is not under the max (307.5), it holds', { near: near.oneRM, past: past.oneRM }); }
  const r3 = E.mesoReview(t1, tst(305, 1, null), true); expect(r3.oneRM.squat > 300, 'a test single without an RPE above the max raises it to that weight', r3);
  const r3b = E.mesoReview(t1, tst(280, 1, null), true); expect(!r3b.oneRM.squat, 'a test single without an RPE cannot lower the max', r3b);
  // Small lifter: the bar never forces a set to failure (unless the bar itself is near the max, which gets a note).
  const sm = E.sanitizeState({ lifts: { squat: { oneRM: 100 }, bench: { oneRM: 60 }, deadlift: { oneRM: 120 } }, setupDone: true, settings: { barWeight: 45 } });
  let worst = 0; for (let wk2 = 1; wk2 <= 4; wk2++) for (let dd = 0; dd < 4; dd++) { sm.program.week = wk2; sm.program.dayIdx = dd; for (const e of E.buildSession(sm, 'full').exercises) for (const x of e.sets) if (x.kind === 'work' && e.pctTM != null && !e.note) worst = Math.max(worst, x.rpeTarget || 0); }
  expect(worst <= 9, 'a light lifter is not prescribed sets to failure', worst);
  // Bookkeeping survives a reload.
  const cl8 = E.sanitizeState(JSON.parse(JSON.stringify({ lifts: { squat: { oneRM: 300, floorRM: 290, lbHits: 1, lbKey: '2026-01-05', rated: 7, macroRated: 3 } }, setupDone: true, settings: { tmPct: 0.875, tmPctChosen: 0.9 }, program: { stallMeso: 4, special: { type: 'rest', weeksLeft: 1, resumeDayIdx: 0, macroEnd: true } }, sessions: [{ id: 's1', ts: 1, date: '2026-01-01', exercises: [], forcedLight: true, calib: { squat: [300, 302.5] }, calibLines: ['Squat 1RM 300 -> 302.5.'] }] })), { trusted: false });
  const L8 = cl8.lifts.squat;
  expect(L8.floorRM === 290 && L8.lbHits === 1 && L8.lbKey === '2026-01-05' && L8.rated === 7 && L8.macroRated === 3, 'lift bookkeeping survives a reload', L8);
  expect(cl8.settings.tmPctChosen === 0.9 && cl8.program.stallMeso === 4 && cl8.program.special && cl8.program.special.macroEnd === true, 'program bookkeeping survives a reload', { s: cl8.settings.tmPctChosen, p: cl8.program.stallMeso, sp: cl8.program.special });
  expect(cl8.sessions[0].forcedLight === true && cl8.sessions[0].calib.squat[1] === 302.5 && cl8.sessions[0].calibLines.length === 1, 'session records survive a reload', cl8.sessions[0]);
  // A compacted save (nulls dropped) loads back to the same state, mid-session included.
  const full = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  const cur = E.buildSession(full, 'full'); Object.assign(cur, { id: 's9', ts: 5, date: '2026-01-02', phase: 'lift', startedAt: 5, mesoCount: 0, blockIdx: 0, dayIdx: 0, notes: '', skippedSlots: [] });
  cur.exercises.forEach(e => e.sets.forEach((x, i) => { x.done = i < 2; x.actualReps = i < 2 ? x.reps : null; x.rpe = i === 1 ? 7 : null; x.actualW = null; }));
  full.current = cur; full.timer = { end: 99, total: 120, label: 'Squat' };
  // The format every build before compaction wrote (frozen here: old saves and backups must keep
  // loading exactly as they did). The app's own packer, appcore.js, is checked against it below.
  const DROP_FALSE = new Set(['ind', 'open', 'done', 'manualW', 'hitFloor', 'autoStopped', 'needsWeight', 'optional', 'skipped', 'isDeload', 'isTest', 'isRest', 'paused', 'setLightRest', 'calibrated', 'timerSrc', 'autoReps', 'autoW', 'minTyped', 'macroWasFlagged']);
  const packer = (k, v) => (k === 'kind' && v === 'work') ? undefined : ((k === 'dayId' || k === 'dayName' || k === 'blockName') && typeof v === 'string') ? undefined : (v === null || v === '' || v === undefined) ? undefined : (v === false && DROP_FALSE.has(k)) ? undefined : (v === 0 && (k === 'plus' || k === 'cut')) ? undefined : ((k === 'cue' || k === 'startHint' || k === 'load') && typeof v === 'string') ? undefined : v;
  // A few stored sessions too, with every kind of flag set and unset.
  for (let i = 0; i < 6; i++) { full.program.dayIdx = i % 4; const ss = E.buildSession(full, i % 3 === 0 ? 'light' : 'full'); Object.assign(ss, { id: 'p' + i, ts: 100 + i, date: '2026-01-0' + (i + 1), mesoCount: 0, blockIdx: 0, dayIdx: i % 4, skippedSlots: i === 2 ? [ss.exercises[ss.exercises.length - 1].slotKey] : [], post: { difficulty: 2 }, readiness: { score: 70, color: 'green', answers: { sleep: 4, energy: 3, motivation: 5, groups: { legs: 2, push: 1, hinge: 0 } } }, calibrated: i % 2 === 0, savedAt: 200 + i }); ss.exercises.forEach(e => e.sets.forEach((x, j) => { x.done = j % 3 !== 0; x.actualReps = x.done ? x.reps : null; x.rpe = j === 2 ? 8 : null; x.actualW = j === 4 ? (x.w || 0) + 5 : null; x.manualW = j === 4; })); full.sessions.push(ss); }
  full.program.dayIdx = 0;
  const a1 = JSON.stringify(E.sanitizeState(JSON.parse(JSON.stringify(full)), { trusted: true })), a2 = JSON.stringify(E.sanitizeState(JSON.parse(JSON.stringify(full, packer)), { trusted: true }));
  if (a1 !== a2) { let i = 0; while (a1[i] === a2[i]) i++; console.log('compact diff at', a1.slice(Math.max(0, i - 120), i + 60), '\n vs', a2.slice(Math.max(0, i - 120), i + 60)); }
  expect(a1 === a2, 'a compacted save loads back identically', a1.length + ' vs ' + a2.length);
  const a3 = JSON.stringify(E.sanitizeState(JSON.parse(AC.pack(full)), { trusted: true }));
  expect(a1 === a3, "the app's own packer (finished sessions compacted) loads back identically", a1.length + ' vs ' + a3.length);
}
// ---------- Final algorithm audit: the rules this change set added ----------
{
  const mk = (rm) => E.sanitizeState({ lifts: { squat: { oneRM: rm || 340 }, bench: { oneRM: 285 }, deadlift: { oneRM: 370 } }, setupDone: true, settings: { includePeak: true } });
  const squatDay = (w, rpes, week, tgt) => ({ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets: rpes.map(r => ({ kind: 'work', done: true, w, reps: 8, rpe: r, rpeTarget: tgt })) }], skippedSlots: [], post: { difficulty: 2 }, date: '2026-11-0' + week, week, mesoCount: 0, blockIdx: 0, ts: week, readiness: { score: 70, color: 'green' } });
  // A week-1 drop corrects the number; it is not a fatigue signal. A week-2 drop is. (340 drops to 325: the 5% cap, on the grid.)
  const a = mk(); E.calibrate(a, squatDay(235, [8, 8.5, 8.5], 1, 6));
  expect(a.lifts.squat.oneRM === 325 && !a.program.calibDrops.squat && a.program.fatigueBase.squat === 325, 'week-1 drop: max follows, not counted, base moves', { rm: a.lifts.squat.oneRM, p: a.program.calibDrops });
  a.program.week = 2; E.calibrate(a, squatDay(230, [9, 9, 9], 2, 7));
  expect(a.lifts.squat.oneRM < 325 && a.program.calibDrops.squat === 1, 'week-2 drop still counts', { rm: a.lifts.squat.oneRM, p: a.program.calibDrops });
  const again = E.sanitizeState(JSON.parse(JSON.stringify(a)), { trusted: true });
  expect(again.program.fatigueBase.squat === 325 && again.program.calibDrops.squat === 1, 'fatigueBase survives a reload, and the one-time migration does not run again', again.program);
  // The one-time migration clears a saved week-1 charge, once.
  const old = { lifts: { squat: { oneRM: 322.5, blockStartRM: 340, floorRM: 340 }, bench: { oneRM: 285 }, deadlift: { oneRM: 370 } }, setupDone: true, program: { blockIdx: 0, week: 2, dayIdx: 0, mesoCount: 0, calibDrops: { squat: 1 }, setAdj: { squat: -1, bench: 0, deadlift: 0, acc: 0 }, flags: { squat: 1, bench: 0, deadlift: 0 } } };
  old.sessions = [Object.assign(squatDay(235, [8, 8.5, 8.5], 1, 6), { id: 'w1a' })];
  const m1 = E.sanitizeState(JSON.parse(JSON.stringify(old)));
  expect(!m1.program.calibDrops.squat && m1.program.fatigueBase.squat === 322.5 && m1.program.setAdj.squat === 0 && m1.program.flags.squat === 0 && m1.lifts.squat.blockStartRM === 340, 'migration: week-1 charge cleared, block replay base kept', m1.program);
  old.program.week = 3; const m2 = E.sanitizeState(JSON.parse(JSON.stringify(old)));
  expect(m2.program.calibDrops.squat === 1 && m2.program.setAdj.squat === -1, 'migration only touches week 2 of the first block', m2.program);
  // Week-1 RPE over plan holds; a miss in week 1 still cuts.
  const b = mk(); const wk = [squatDay(235, [8, 8.5, 8.5], 1, 6)];
  const rb = E.weeklyReview(b, wk, wk); expect(rb.setAdj.squat === 0 && rb.flags.squat === 0, 'week 1 RPE over plan holds the sets', rb.log);
  const wm = [squatDay(235, [8, 9, 8.5], 1, 6)]; wm[0].exercises[0].sets[1].actualReps = 6; const rm = E.weeklyReview(mk(), wm, wm); expect(rm.setAdj.squat === -1, 'a miss in week 1 still cuts', rm.log); // short and rated 9: a miss (decision 5)
  const c = mk(); c.program.week = 2; const wk2 = [squatDay(245, [9, 9, 9, 9], 2, 7)]; expect(E.weeklyReview(c, wk2, wk2).setAdj.squat === -1, 'week 2 RPE over plan still cuts', null);
  // Readiness: all OK with slightly sore legs is a normal day; check-ins alone never lower the TM.
  expect(E.readinessScore({ sleep: 3, energy: 3, motivation: 3, soreness: 2.5 }).color === 'green', 'all OK and slightly sore is green', E.readinessScore({ sleep: 3, energy: 3, motivation: 3, soreness: 2.5 }));
  expect(E.readinessScore({ sleep: 3, energy: 3, motivation: 3, soreness: 4 }).color === 'yellow', 'all OK and sore stays yellow', null);
  const d = mk(); d.program.week = 2; d.program.volumeDial = -2; d.program.readinessLowWeeks = 1; const low = [1, 2, 3, 4].map(i => ({ id: 'r' + i, readiness: { score: 45, color: 'yellow' }, post: { difficulty: 2 }, exercises: [], skippedSlots: [], week: 2, mesoCount: 0, blockIdx: 0 }));
  const rd = E.weeklyReview(d, low, low); expect(rd.suggestDeload && rd.tmPct === d.settings.tmPct, 'a readiness-only signal at the dial floor leaves the TM alone', rd);
  // Test week.
  const tl = (rows) => [{ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets: rows.map(([w, reps, rpe]) => ({ kind: 'test', done: true, w, reps: 1, actualReps: reps, rpe })).concat([{ kind: 'work', done: true, w: 245, reps: 3, actualReps: 3, rpe: 7 }]) }], skippedSlots: [], mode: 'full' }];
  const tm = (rows) => { const r = E.mesoReview(mk(), tl(rows), true); return r.oneRM.squat || 340; };
  for (const [rows, want] of [[[[315, 1, 7.5], [340, 1, 10]], 340], [[[315, 1, 7.5], [330, 1, 9.5]], 337.5], [[[330, 1, 9]], 345], [[[330, 1, 8], [345, 1, 10]], 345], [[[315, 1, 8], [345, 0, null]], 342.5], [[[340, 1, 9.5], [345, 0, null]], 340], [[[345, 0, null], [350, 1, 10]], 350], [[[295, 1, null], [315, 1, null]], 340], [[[360, 1, null]], 360]]) expect(tm(rows) === want, 'test week reading', { rows, got: tm(rows), want });
  // Labels follow the chart.
  const t = mk(); t.program.blockIdx = 2; t.program.week = 3; const ts = E.buildSession(t, 'full').exercises[0].sets.filter(x => x.kind === 'test' && !x.open).map(x => x.rpeTarget);
  expect(ts[0] === 6 && ts[1] === 8, 'test line labels come from the chart', ts);
  // The test day's work-up (A14-C1-11): the lead-in runs 5 and 5 reps into the test's own 5, 3, 2, 1, so the reps never climb back after a triple.
  for (const rm of [135, 255, 340, 365, 425, 600]) {
    const q = mk(rm); q.program.blockIdx = 2; q.program.week = 3; const sq = E.buildSession(q, 'full').exercises[0].sets;
    const up = sq.slice(1, sq.findIndex(x => x.kind === 'test')), reps = up.map(x => x.reps);
    expect(reps.length >= 4 && reps.every((r, i) => !i || r <= reps[i - 1]), 'test-day work-up reps never rise', { rm, seq: up.map(x => x.w + 'x' + x.reps) });
    const lead = up.filter(x => !x.pct);
    expect(lead.every(x => x.reps === 5), 'the lead-in before the test lines is all sets of 5', { rm, lead: lead.map(x => x.w + 'x' + x.reps) });
  }
  { const q = mk(365); q.program.blockIdx = 2; q.program.week = 3; const sq = E.buildSession(q, 'full').exercises[0].sets.slice(0, 5).map(x => x.w + 'x' + x.reps).join(' ');
    expect(sq === '45x8 90x5 135x5 180x5 230x3', 'a 365 squat test day starts 45x8, 90x5, 135x5, 180x5, 230x3', sq); }
  expect(JSON.stringify(E.warmups(180, 45, 5, 'lead').map(x => [x.w, x.reps])) === '[[45,8],[90,5],[135,5]]', 'the lead ramp is half and three quarters of the first test line, 5 reps each', E.warmups(180, 45, 5, 'lead'));
  const low2 = mk(); low2.settings.tmPct = 0.85; E.applyTM(low2, 'squat', 340); low2.program.blockIdx = 1; low2.program.week = 3; const op = E.buildSession(low2, 'full').exercises[0].sets.find(x => x.kind === 'single'); expect(op.rpeTarget === 6, 'opener label follows a lowered TM', op);
  // Dial and Peak.
  const pk = mk(); pk.program.volumeDial = 2; pk.program.blockIdx = 2; pk.program.week = 1; const pkS = E.buildSession(pk, 'full').exercises[0].sets.filter(x => x.kind === 'work').length; pk.program.volumeDial = 0; expect(pkS === E.buildSession(pk, 'full').exercises[0].sets.filter(x => x.kind === 'work').length, 'a positive dial never reaches the Peak', pkS);
  const up = mk(); up.program.blockIdx = 0; up.program.week = 5; up.program.dayIdx = 3; up.program.blockClean = true; up.learned = { build: { squat: 3, bench: 3, deadlift: 3 } }; up.program.runCeil = { squat: 3, bench: 3, deadlift: 3 }; E.advanceDay(up); expect(up.program.volumeDial === 0, 'the dial does not climb past 0 by itself', up.program.volumeDial);
  // Build B deficit pull and deadlift bonus reps.
  const db = mk(); db.program.variantSet = 'B'; db.program.dayIdx = 1; db.program.week = 2; const ds = E.buildSession(db, 'full').exercises.find(e => e.ex === 'deficit_deadlift'); expect(ds.sets.filter(x => x.kind === 'work').length === 3 && ds.sets.find(x => x.kind === 'work').reps === 6, 'Build deficit pull runs sixes (week 2: 3x6)', ds.sets); db.program.week = 4;
  const sb = mk(); sb.program.blockIdx = 1; sb.program.variantSet = 'A'; sb.program.swaps = { hinge_variation: 'deficit_deadlift' }; sb.program.dayIdx = 1; sb.program.week = 1; expect(E.buildSession(sb, 'full').exercises.find(e => e.ex === 'deficit_deadlift').sets.find(x => x.kind === 'work').reps === 5, 'a Strength swap to deficit keeps the Strength scheme', null);
  const dp = mk(); dp.program.dayIdx = 2; for (const w of [1, 2, 3, 4]) { dp.program.week = w; const p = E.buildSession(dp, 'full').exercises[0].sets.filter(x => x.kind === 'work')[0].plus; expect(p <= 1, 'deadlift bonus reps at most one', { w, p }); }
  // Bonus reps do not make a first set hard; a hard set with no bonus reps still does.
  expect(E.roundTo(E.liftCorrection([{ w: 235, reps: 10, rpe: 8.5, first: true, planned: 8 }], 235, 8, 6).w, 5) === 235, 'bonus reps do not count as a hard first set', null);
  // Second-lift misses are seen.
  const se = mk(); se.program.week = 2; const sw = [squatDay(245, [7, 7, 7, 7], 2, 7)]; sw[0].exercises.push({ ex: 'paused_squat', lift: 'squat', role: 'secondary', slotKey: 'squat_variation', sets: [1, 2, 3].map(() => ({ kind: 'work', done: true, w: 205, reps: 8, actualReps: 5, rpe: 10, rpeTarget: 6 })) });
  const rs = E.weeklyReview(se, sw, sw); expect(rs.log.some(l => /missed reps on a second lift/.test(l)) && rs.setAdj.squat === 0, 'a missed second lift is reported and blocks an add', rs.log);
}
// ---------- Final review: what the first patch still got wrong ----------
{
  const mk = () => E.sanitizeState({ lifts: { squat: { oneRM: 340 }, bench: { oneRM: 285 }, deadlift: { oneRM: 370 } }, setupDone: true, settings: { includePeak: true } });
  const day = (ex, lift, w, rpes, week, tgt, id) => ({ id, exercises: [{ ex, lift, role: 'primary', slotKey: lift + '_primary', sets: rpes.map(r => ({ kind: 'work', done: true, w, actualW: w, reps: 8, actualReps: 8, rpe: r, rpeTarget: tgt })) }], skippedSlots: [], post: { difficulty: 2 }, date: '2026-11-0' + week, week, mesoCount: 0, blockIdx: 0, ts: week, readiness: { score: 70, color: 'green' } });
  const base = () => ({ lifts: { squat: { oneRM: 322.5, blockStartRM: 340, floorRM: 340 }, bench: { oneRM: 285 }, deadlift: { oneRM: 370 } }, setupDone: true, program: { blockIdx: 0, week: 2, dayIdx: 0, mesoCount: 0, calibDrops: { squat: 1 }, setAdj: { squat: -1, bench: 0, deadlift: 0, acc: 0 }, flags: { squat: 1, bench: 0, deadlift: 0 } }, sessions: [day('comp_squat', 'squat', 235, [8, 8.5, 8.5], 1, 6, 'w1')], log: [], lastReport: { title: 'Week 1 review', lines: ['Squat: -1 set next week (felt much harder than planned).'] } });
  const load = (o) => E.sanitizeState(JSON.parse(JSON.stringify(o)));
  // The owner's case: restored, said once, stable across reloads.
  const own = load(base());
  expect(own.program.setAdj.squat === 0 && own.program.flags.squat === 0 && !own.program.calibDrops.squat && own.program.fatigueBase.squat === 322.5, 'migration: RPE-only week-1 cut comes back', own.program);
  expect(own.log.length === 1 && /set cut is undone/.test(own.log[0].msg) && /holding/.test(own.lastReport.lines[0]), 'migration says so in the log and the report', own.log);
  const own2 = load(JSON.parse(JSON.stringify(own)));
  expect(own2.log.length === 1 && own2.program.fatigueBase.squat === 322.5 && own2.program.setAdj.squat === 0, 'migration runs once', own2.log);
  // A real miss in week 1 keeps its cut; the fatigue count still clears.
  const miss = base(); miss.sessions[0].exercises[0].sets[1].actualReps = 5; miss.sessions[0].exercises[0].sets[1].rpe = null; // short and not rated: a miss (short at RPE 8.5 or below only stopped short)
  const mm = load(miss);
  expect(mm.program.setAdj.squat === -1 && mm.program.flags.squat === 1 && !mm.program.calibDrops.squat && !mm.log.length, 'migration: a missed-rep cut stays', mm.program);
  // A drop in week 2 stays counted, whichever lift had it.
  const a2 = base(); a2.program.calibDrops.bench = 1; a2.lifts.bench.blockStartRM = 300; a2.sessions.push(Object.assign(day('comp_bench', 'bench', 200, [9, 9, 9], 2, 7, 'w2b'), { calib: { bench: [300, 285] } }));
  const ma = load(a2);
  expect(ma.program.calibDrops.bench === 1 && !ma.program.fatigueBase.bench && !ma.program.calibDrops.squat, 'migration: a week-2 drop on another lift stays', ma.program);
  const b2 = base(); b2.program.calibDrops.squat = 2; b2.lifts.squat.oneRM = 307.5; b2.sessions.push(Object.assign(day('comp_squat', 'squat', 230, [9, 9, 9], 2, 7, 'w2s'), { calib: { squat: [322.5, 307.5] } }));
  const mb = load(b2);
  expect(mb.program.calibDrops.squat === 1 && mb.program.fatigueBase.squat === 322.5, 'migration: week-1 drop removed, week-2 drop kept, base before it', mb.program);
  // A week-1 state is corrected too, and an empty fatigueBase afterwards does not run it again.
  const w1 = base(); w1.program.week = 1; w1.program.setAdj.squat = 0; w1.program.flags.squat = 0;
  const m1 = load(w1);
  expect(!m1.program.calibDrops.squat && m1.program.fatigueBase.squat === 322.5, 'migration works in week 1', m1.program);
  const fresh = base(); fresh.program.fatigueBase = {};
  const mf = load(fresh);
  expect(mf.program.calibDrops.squat === 1 && mf.program.setAdj.squat === -1, 'a stored empty fatigueBase never migrates', mf.program);
  // Undo snapshots have no sessions: nothing to read, so no set comes back.
  const un = base(); un.sessions = [];
  const mu = load(un);
  expect(mu.program.setAdj.squat === -1, 'migration without sessions leaves the set alone', mu.program);

  // Layoff tiers accepted one after another land where one long layoff would.
  const st = mk(); E.layoffAdjust(st, 15, 0); E.layoffAdjust(st, 22, E.layoffCut(15)); E.layoffAdjust(st, 43, E.layoffCut(22));
  const one = mk(); E.layoffAdjust(one, 43, 0);
  expect(Math.abs(st.lifts.squat.oneRM - one.lifts.squat.oneRM) <= 2.5, 'stacked layoff tiers match a single layoff', [st.lifts.squat.oneRM, one.lifts.squat.oneRM]);
  expect(E.layoffCut(13) === 0 && E.layoffCut(14) === 0.025 && E.layoffCut(21) === 0.05 && E.layoffCut(42) === 0.1, 'layoff cut by gap', null);
  // The opener takes the layoff week's cut.
  const so = mk(); so.program.blockIdx = E.BLOCKS.findIndex(b => b.id === 'strength'); so.program.week = 3; so.program.macroPos = E.MACRO.findIndex(m => m.block === 'strength');
  const op0 = E.buildSession(so, 'full').exercises[0].sets.find(x => x.kind === 'single');
  so.program.layoffPct = -0.05; const op1 = E.buildSession(so, 'full');
  const op1s = op1.exercises[0].sets.find(x => x.kind === 'single');
  expect(op1s.w < op0.w && /about \d+ clean reps? left/.test(op1.exercises[0].note), 'opener is cut too, and its note counts whole reps', [op0.w, op1s.w, op1.exercises[0].note]);

  // Cut lines: the last week says what really comes next, the floor says so, and the count uses next week's dial.
  const hard = (st0, week) => { st0.program.week = week; const w = [day('comp_squat', 'squat', 300, [9.5, 9.5, 9.5, 9.5], week, 7, 'x' + week)]; return E.weeklyReview(st0, w, w); };
  const last = hard(mk(), 4);
  expect(last.log.some(l => /^Squat: flagged .*next week is the deload/.test(l)) && !last.log.some(l => /^Squat: \d+ -> \d+/.test(l)), 'last week: no false set count', last.log);
  const low = mk(); low.program.setAdj.squat = -2; const fl = hard(low, 2);
  expect(fl.log.some(l => /^Squat: already at the fewest sets/.test(l)), 'at the floor: no "4 -> 4"', fl.log);
  const nxt = mk(); const rn = hard(nxt, 2), cut = rn.log.find(l => /^Squat: \d+ -> \d+ sets/.test(l));
  expect(cut && !rn.log.includes(''), 'a normal week logs the count, and no blank line is left behind', rn.log);
  // Week-1 overshoot counts as usual with calibration off.
  const co = mk(); co.settings.autoCalibrate = false; const wk = [day('comp_squat', 'squat', 235, [8.5, 8.5, 8.5], 1, 6, 'c1')];
  const rc = E.weeklyReview(co, wk, wk);
  expect(rc.setAdj.squat < 0 || rc.loadAdj.squat < 0, 'calibration off: week-1 overshoot is answered by the review', rc.log);

  // A heavier single rated easy is not overruled by a lighter line.
  const pk = mk(); const peakIdx = E.BLOCKS.findIndex(b => b.id === 'peak'); pk.program.blockIdx = peakIdx;
  const test = (rows) => ({ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets: rows.map(([w, r, reps]) => ({ kind: 'test', done: true, w, actualW: w, reps: 1, actualReps: reps == null ? 1 : reps, rpe: r })) }], post: { difficulty: 2 }, skippedSlots: [], week: 3 });
  const held = E.mesoReview(pk, [test([[295, 8], [315, 6.5]])], true).oneRM.squat;
  expect(held == null || held === 340, 'a heavier easy single holds the max', held);
  const normalT = E.mesoReview(mk(), [test([[295, 8], [345, 9]])], true).oneRM.squat;
  expect(normalT >= 340, 'a normal test still reads the heaviest single', normalT);
  // Two stalls in a row must really be in a row.
  const sc = mk(); sc.lifts.squat.macroEst = 340; sc.lifts.squat.est = 341; sc.lifts.squat.rated = 10; sc.lifts.squat.macroRated = 0; sc.lifts.squat.stallRun = 1;
  sc.lifts.squat.rated = 1; E.stallCheck(sc);
  expect(!sc.lifts.squat.stallRun, 'a macro with too few ratings breaks the run', sc.lifts.squat.stallRun);
  // A deload in the last planned week starts a new replay base.
  const dl = mk(); dl.program.week = 4; dl.lifts.squat.oneRM = 322.5; E.startDeloadNow(dl);
  expect(dl.program.calibBaseTs > 0 && dl.lifts.squat.blockStartRM === 322.5, 'last-week deload resets the replay base', dl.program.calibBaseTs);
  // Pushing on ends when a deload, an easy week or a restart replaces the week.
  for (const f of [(x) => E.startDeloadNow(x), (x) => E.startActiveRest(x, 1), (x) => E.layoffAdjust(x, 15, 0)]) { const x = mk(); x.program.pushOn = true; f(x); expect(x.program.pushOn === false, 'pushOn clears', null); }
  // Fatigue-stop sets survive a reload.
  const cutSess = load({ lifts: { squat: { oneRM: 340 }, bench: { oneRM: 285 }, deadlift: { oneRM: 370 } }, setupDone: true, current: { id: 'c', phase: 'lift', exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', cut: 2, autoCut: 2, autoStopped: true, sets: [{ kind: 'work', w: 200, reps: 8 }] }] } });
  expect(cutSess.current.exercises[0].autoCut === 2, 'autoCut is kept', cutSess.current.exercises[0]);
}
// ---------- Audit 12: the in-session cap holds on the plates ----------
{
  // 300 planned with 5 lb jumps: +2.5% is 307.5, which the nearest-total rounding used to make 310 (+3.3%).
  const st12 = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  expect(E.correctedLoad(st12, 307.5, 300, 1.025) === 305, 'a correction never rounds past the +2.5% cap', E.correctedLoad(st12, 307.5, 300, 1.025));
  expect(E.correctedLoad(st12, 300.2, 300, 1.0) === 300, 'Peak and light sessions stay at the plan', E.correctedLoad(st12, 300.2, 300, 1.0));
  expect(E.correctedLoad(st12, 262, 300, 1.025) === E.loadRound(st12, 262), 'a correction down rounds as before', E.correctedLoad(st12, 262, 300, 1.025));
  // Every plate set, bar and planned weight: never over the cap unless the cap is under the plan itself, never under the plan when rounding up.
  const PL = [[45, 35, 25, 10, 5, 2.5], [45, 25, 10, 5], [45], [45, 35, 25, 10, 5, 2.5, 1.25], [55, 15, 10]];
  for (let i = 0; i < 3000; i++) {
    const plates = pick(PL), bar = pick([15, 35, 45, 55]);
    const s = E.sanitizeState({ lifts: { squat: { oneRM: 300 }, bench: { oneRM: 200 }, deadlift: { oneRM: 400 } }, setupDone: true, settings: { plates, barWeight: bar } });
    const planned = E.loadRound(s, bar + rnd() * 400), up = pick([1, 1.025]), w = planned * (0.8 + rnd() * 0.3);
    const t = E.correctedLoad(s, Math.min(w, planned * up), planned, up);
    expect(t <= Math.max(planned, planned * up) + 1e-9 && (w <= planned || t >= planned - 1e-9) && t === E.loadRound(s, t), 'corrected loads stay on the plates and inside the cap', { plates, bar, planned, up, w, t });
  }
}
// ---------- Audit 12, cycle 2: the reviews only write what they own ----------
// app.js packs each stored session once and keeps it (packState): an engine call that changed a
// logged session in place would be saved stale. The weekly review writes only its own program fields.
{
  const OWN = new Set(['readinessHist', 'readinessBase', 'readinessLowWeeks', 'dialMovesBlock', 'macroDialDown', 'blockClean', 'lastAddWeek']);
  for (let round = 0; round < 60; round++) {
    const st = E.sanitizeState({ lifts: { squat: { oneRM: 300 + rnd() * 150 }, bench: { oneRM: 200 + rnd() * 100 }, deadlift: { oneRM: 350 + rnd() * 150 } }, setupDone: true, settings: { includePeak: rnd() < 0.5 } });
    for (let k = Math.floor(rnd() * 30); k > 0; k--) E.advanceDay(st);
    const P = st.program, week = [];
    if (E.position(st).rest) continue;
    for (let d = 0; d < 4; d++) {
      P.dayIdx = d;
      const s = E.buildSession(st, pick(['full', 'full', 'trim', 'light']));
      Object.assign(s, { id: 'r' + round + d, ts: 1.7e12 + round * 1e9 + d * 1e8, date: '2026-0' + (1 + (round % 9)) + '-1' + d, mesoCount: P.mesoCount, blockIdx: P.blockIdx, dayIdx: d, skippedSlots: [], post: { difficulty: 1 + Math.floor(rnd() * 4) },
        readiness: { score: Math.round(20 + rnd() * 70), color: pick(['green', 'yellow', 'red']) }, soreness: rnd() < 0.7 ? { legs: 1 + Math.floor(rnd() * 4), push: 1 + Math.floor(rnd() * 4), hinge: 1 + Math.floor(rnd() * 4) } : undefined });
      s.exercises.forEach(e => e.sets.forEach(x => { x.done = rnd() < 0.9; x.actualW = x.w; x.actualReps = x.reps - (rnd() < 0.1 ? 1 : 0); x.rpe = x.kind === 'warm' || rnd() < 0.15 ? null : Math.round((6 + rnd() * 4) * 2) / 2; }));
      week.push(JSON.parse(JSON.stringify(s)));
    }
    P.dayIdx = 3;
    const sessBefore = JSON.stringify(week), progBefore = JSON.parse(JSON.stringify(P)), otherBefore = JSON.stringify({ lifts: st.lifts, learned: st.learned, acc: st.acc, settings: st.settings });
    E.weeklyReview(st, week, week);
    expect(JSON.stringify(week) === sessBefore, 'the weekly review never writes to a logged session');
    const wrote = Object.keys(Object.assign({}, progBefore, P)).filter(k => JSON.stringify(P[k]) !== JSON.stringify(progBefore[k]) && !OWN.has(k));
    expect(wrote.length === 0, 'the weekly review writes only its own program fields', wrote);
    expect(JSON.stringify({ lifts: st.lifts, learned: st.learned, acc: st.acc, settings: st.settings }) === otherBefore, 'the weekly review leaves maxes, learned counts, accessories and settings alone');
    E.mesoReview(st, week, !!E.position(st).block.test); for (const s of week) E.calibrate(st, s); E.stallCheck && E.stallCheck(st);
    expect(JSON.stringify(week) === sessBefore, 'meso review and calibration never write to a logged session');
  }
}
const LIFTS_F7 = ['squat', 'bench', 'deadlift'];
// ---------- The time budget (F7): it covers the required work; optional slots never block a set ----------
{
  const mk = () => E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  const s0 = mk(); s0.program.dayIdx = 0; const plan = E.buildSession(s0, 'full');
  const opt = plan.exercises.filter(e => e.optional);
  expect(opt.length > 0 && E.estimateMinutes(plan, true) < E.estimateMinutes(plan) && E.estimateMinutes(plan) === plan.estMinutes, 'the required estimate leaves out the optional slots; estMinutes is still the whole session', { req: E.estimateMinutes(plan, true), all: plan.estMinutes });
  // Strength week 2: a set the review earns fits the required work, whatever the optional slots take.
  const st = mk(); st.program.blockIdx = E.BLOCKS.findIndex(b => b.id === 'strength'); st.program.week = 2; st.program.macroPos = E.MACRO.findIndex(m => m.block === 'strength');
  const good = [0, 1, 2, 3].map(d => { st.program.dayIdx = d; const s = E.buildSession(st, 'full'); s.exercises.forEach(e => e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; x.rpe = x.kind === 'warm' ? null : Math.max(5, (x.rpeTarget || 7) - 1); })); return Object.assign(s, { id: 'g' + d, ts: d + 1, date: '2026-03-0' + (d + 2), mesoCount: 0, blockIdx: st.program.blockIdx, dayIdx: d, skippedSlots: [], post: { difficulty: 1 }, soreness: { legs: 1, push: 1, hinge: 1 }, readiness: { score: 80, color: 'green' } }); });
  st.program.dayIdx = 3;
  const rv = E.weeklyReview(st, good, good);
  expect(LIFTS_F7.some(l => rv.setAdj[l] > 0), 'Strength week 2 can earn a set now that optional slots do not count', rv.log);
  // Whatever the review adds, every session left in the block keeps its required work inside the budget.
  st.program.setAdj = rv.setAdj; let worst = 0;
  for (let w = 3; w <= E.BLOCKS[st.program.blockIdx].weeks; w++) for (let d = 0; d < 4; d++) { st.program.week = w; st.program.dayIdx = d; worst = Math.max(worst, E.estimateMinutes(E.buildSession(st, 'full'), true)); }
  expect(worst <= E.TUNE.sessionCapMin, 'the required work stays inside the budget after an earned set', worst);
}
// ---------- Storage compaction (F8): finished sessions store less, and load back the same ----------
// Realistic states: 36 simulated weeks (warm-ups, openers, test weeks, corrected and missed sets),
// a session in progress, typed and carried weights, edits, bodyweight work, an Undo copy, and sets
// an old build stored with no weight. Each must survive sanitize -> pack -> sanitize byte for byte,
// in the new format and in the format older builds wrote.
{
  const legacyPack = (v) => JSON.stringify(v, (k, x) => (k === 'kind' && x === 'work') ? undefined : ((k === 'dayId' || k === 'dayName' || k === 'blockName') && typeof x === 'string') ? undefined : (x === null || x === '' || x === undefined) ? undefined : (x === false && new Set(['ind', 'open', 'done', 'manualW', 'hitFloor', 'autoStopped', 'needsWeight', 'optional', 'skipped', 'isDeload', 'isTest', 'isRest', 'paused', 'setLightRest', 'calibrated', 'timerSrc', 'autoReps', 'autoW', 'minTyped', 'macroWasFlagged']).has(k)) ? undefined : (x === 0 && (k === 'plus' || k === 'cut')) ? undefined : ((k === 'cue' || k === 'startHint' || k === 'load') && typeof x === 'string') ? undefined : x);
  const sim = require(path.join(__dirname, '..', 'dev', 'sim', 'sim3.js'));
  const SE = globalThis.Engine; // sim3 loads the engine afresh; keep the copy the rest of this file uses
  const base = sim.run(Object.assign(sim.lens.A('normal'), { engine: path.join(__dirname, '..', 'src', 'engine.js'), weeks: 36, seed: 3 })).st;
  globalThis.Engine = SE;
  const clean = (raw) => E.sanitizeState(JSON.parse(typeof raw === 'string' ? raw : JSON.stringify(raw)), { trusted: true });
  const roundTrip = (S1, tag) => {
    const j1 = JSON.stringify(S1), packed = AC.pack(S1), S2 = clean(packed), j2 = JSON.stringify(S2);
    if (j1 !== j2) { let i = 0; while (j1[i] === j2[i]) i++; console.log('round-trip diff (' + tag + ')', j1.slice(Math.max(0, i - 160), i + 60), '\n vs', j2.slice(Math.max(0, i - 160), i + 60)); }
    expect(j1 === j2, 'sanitize -> pack -> sanitize is byte-identical (' + tag + ')', j1.length + ' vs ' + j2.length);
    expect(JSON.stringify(clean(legacyPack(S1))) === j1, 'the old stored format still loads to the same state (' + tag + ')');
    return packed;
  };
  base.settings.cardioMin = 40;
  let S1 = clean(base);
  expect(S1.sessions.length > 120, 'the simulated history is long', S1.sessions.length);
  const kinds = new Set(); for (const s of S1.sessions) for (const e of s.exercises) for (const x of e.sets) if (x.done) kinds.add(x.kind + (x.actualW !== x.w ? '~w' : '') + (x.actualReps < x.reps ? '~miss' : ''));
  expect(['warm', 'work', 'single', 'test', 'work~w', 'test~w'].every(k => kinds.has(k)), 'the history has warm-ups, openers, tests and corrected sets', [...kinds]);
  const packed0 = roundTrip(S1, 'simulated history');
  const legacy0 = legacyPack(S1);
  expect(packed0.length < legacy0.length * 0.85, 'compaction stores at least 15% less', packed0.length + ' vs ' + legacy0.length);
  const stored0 = JSON.parse(packed0);
  expect(stored0.sessions.filter(s => s.pk === 1).length > S1.sessions.length * 0.8, 'most finished sessions are compacted', stored0.sessions.filter(s => s.pk === 1).length);
  // The hand-made cases on top: an edited session, a typed weight, a bodyweight set, an old-build set with no weight on record, an Undo copy, and an open session.
  const st = JSON.parse(JSON.stringify(S1));
  const last = st.sessions[st.sessions.length - 1], first = st.sessions.find(s => !s.skipped && s.exercises.length);
  last.edited = true; last.exercises[0].sets.filter(x => x.kind === 'work' && x.done)[0].actualW += 10;
  const missed = st.sessions[st.sessions.length - 3].exercises[0].sets.filter(x => x.kind === 'work' && x.done); missed[missed.length - 1].actualReps -= 2; // missed reps
  const oldSess = st.sessions[st.sessions.length - 2], oldSet = oldSess.exercises[0].sets.find(x => x.done && x.w != null);
  oldSet.actualW = null; oldSet.actualReps = null; // as an old build stored it: "as planned" was left unsaid
  first.exercises.push({ slotKey: 'abs', ex: 'hanging_raise', role: 'accessory', optional: true, rest: 60, sets: [{ w: null, reps: 12, kind: 'work', done: true, actualW: null, actualReps: 12 }, { w: null, reps: 12, kind: 'work', done: true, actualW: 25, actualReps: 10, manualW: true }] });
  st.undo = { label: 'Deleted Squat day', snap: JSON.stringify({ program: st.program, lifts: st.lifts }), restoreSession: JSON.parse(JSON.stringify(st.sessions[5])) };
  st.program.dayIdx = 1;
  const cur = E.buildSession(E.sanitizeState(st, { trusted: true }), 'full');
  Object.assign(cur, { id: 's_open', ts: Date.now(), date: '2027-01-04', phase: 'lift', startedAt: Date.now(), mesoCount: st.program.mesoCount, blockIdx: st.program.blockIdx, dayIdx: 1, notes: '', skippedSlots: [] });
  const cw = cur.exercises[0].sets.filter(x => x.kind === 'work');
  cur.exercises[0].sets.forEach(x => { if (x.kind === 'warm') { x.done = true; x.actualW = x.w; x.actualReps = x.reps; x.autoW = true; x.autoReps = true; } });
  cw[0].done = true; cw[0].actualW = cw[0].w; cw[0].actualReps = cw[0].reps; cw[0].rpe = 7; cw[0].doneAt = Date.now();
  cw[1].actualW = cw[1].w + 10; cw[1].manualW = true; if (cw[2]) { cw[2].actualW = cw[1].actualW; cw[2].manualW = true; cw[2].carriedFrom = cur.exercises[0].sets.indexOf(cw[1]); }
  st.current = cur;
  S1 = clean(st);
  expect(S1.current && S1.current.phase === 'lift' && S1.undo && S1.undo.restoreSession, 'the hand-made state has an open session and an Undo copy');
  const packed1 = roundTrip(S1, 'hand-made cases');
  const stored1 = JSON.parse(packed1);
  expect(!stored1.current.pk && stored1.current.exercises[0].sets.filter(x => x.done).every(x => x.actualW != null && x.actualReps != null), 'the open session is never compacted');
  expect(stored1.undo.restoreSession.pk === 1, "the Undo copy's session is compacted and comes back", stored1.undo.restoreSession.pk);
  const back = clean(packed1);
  const ob = back.sessions.find(s => s.id === oldSess.id).exercises[0].sets.find(x => x.done && x.w != null);
  expect(ob.actualW === null && ob.actualReps === null && !stored1.sessions.find(s => s.id === oldSess.id).pk, 'a set an old build stored with no weight stays that way (its session is stored as it is)', ob);
  const bw = back.sessions.find(s => s.id === first.id).exercises.filter(e => e.ex === 'hanging_raise').pop();
  expect(bw.sets[0].actualW === null && bw.sets[0].actualReps === 12 && bw.sets[1].actualW === 25 && bw.sets[1].actualReps === 10, 'bodyweight sets, plain and loaded, come back', bw.sets);
  // The per-session cache gives exactly the uncached bytes, before and after a touched change.
  expect(AC.packState(S1) === AC.pack(S1) && AC.packState(S1) === AC.pack(S1), 'the cached pack equals the uncached pack');
  const ts = S1.sessions[S1.sessions.length - 1]; ts.soreness = { legs: 3, push: 2, hinge: 4 }; AC.touchSession(ts);
  expect(AC.packState(S1) === AC.pack(S1), 'after a touched change too');
  // Random edits of the stored history: weights and reps on and off the plan, unticked sets, no weight.
  // 25 rounds of 72 edits (was 150 of 12: the same 1,800 edits, a sixth of the round trips; audit 17 C1P3, 7.6 s -> 1.8 s, the same appcore mutants caught)
  for (let round = 0; round < 25; round++) {
    const r = JSON.parse(JSON.stringify(S1)); r.current = null; r.undo = null;
    for (let k = 0; k < 72; k++) {
      const s = pick(r.sessions); if (!s.exercises.length) continue; const e = pick(s.exercises); if (!e.sets.length) continue; const x = pick(e.sets);
      const m = Math.floor(rnd() * 7);
      if (m === 0) x.actualW = x.w; else if (m === 1) x.actualW = (x.w || 0) + pick([-10, 2.5, 5]); else if (m === 2) x.actualReps = Math.max(0, x.reps - 1); else if (m === 3) x.done = !x.done;
      else if (m === 4) x.actualW = null; else if (m === 5) { x.w = null; x.actualW = pick([null, 20]); } else x.actualReps = x.reps + pick([0, 2]);
    }
    roundTrip(clean(r), 'random edits ' + round);
  }
}
// ---- Calibration caps survive rounding (audit 13): the guide's "at most 2.5% up / 5% down per
// session" and "never more than 10% off in a block" hold after the max is put on the 2.5 lb grid,
// and a rise never rests on one set. ----
{
  const mkc = (rm) => E.sanitizeState({ lifts: { squat: { oneRM: rm }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  const day = (sets, i) => ({ exercises: [{ ex: 'comp_squat', lift: 'squat', slotKey: 'squat_primary', sets }], skippedSlots: [], post: { difficulty: 2 }, date: `2026-03-${String(1 + i % 28).padStart(2, '0')}`, blockIdx: 1, week: 2, mesoCount: 3 });
  // The repro: 365 with sets reading far higher used to go to 375 (+2.7%).
  { const st = mkc(365); st.lifts.squat.est = 395; E.calibrate(st, day([1, 2, 3, 4].map(() => ({ kind: 'work', done: true, w: 330, reps: 5, rpe: 8, rpeTarget: 8 })), 0)); expect(st.lifts.squat.oneRM === 372.5, 'a rise stops at the 2.5% cap on the grid (365 -> 372.5, not 375)', st.lifts.squat.oneRM); }
  // One rated set is not enough for a rise (the guide: never on one set's evidence).
  { const st = mkc(375); st.lifts.squat.est = 400; E.calibrate(st, day([null, 7, null].map(rpe => ({ kind: 'work', done: true, w: 290, reps: 8, actualReps: 8, rpe, rpeTarget: 7 })), 1)); expect(st.lifts.squat.oneRM === 375, 'one rated set alone does not raise the max', st.lifts.squat.oneRM); }
  // Random sessions: every change stays inside its caps and on the grid.
  for (let i = 0; i < 600; i++) {
    const rm = 100 + Math.round(rnd() * 160) * 2.5, st = mkc(rm);
    if (rnd() < 0.5) st.lifts.squat.est = rm * (0.85 + rnd() * 0.3);
    st.lifts.squat.blockStartRM = rm * (1 + rnd() * 0.12); st.lifts.squat.floorRM = st.lifts.squat.blockStartRM;
    const n = 2 + Math.floor(rnd() * 3), sets = [];
    for (let k = 0; k < n; k++) sets.push({ kind: 'work', done: true, w: Math.round(rm * (0.55 + rnd() * 0.35) / 2.5) * 2.5, reps: 2 + Math.floor(rnd() * 7), rpe: 6.5 + Math.floor(rnd() * 8) * 0.5, rpeTarget: 7 });
    const before = st.lifts.squat.oneRM, floor = Math.min(before, st.lifts.squat.blockStartRM * 0.9);
    E.calibrate(st, day(sets, i));
    const after = st.lifts.squat.oneRM;
    if (after === before) continue;
    expect(Math.abs(after / 2.5 - Math.round(after / 2.5)) < 1e-9, 'a calibrated max is on the 2.5 grid', after);
    if (after > before) expect(after <= Math.max(before * 1.025, Math.floor(before / 2.5) * 2.5 + 2.5) + 1e-9, 'a rise never passes 2.5% (one 2.5 step at most for a light max)', { before, after });
    else expect(after >= before * 0.95 - 1e-9 && after >= floor - 1e-9, 'a drop never passes 5% or the block floor', { before, after, floor });
  }
}
// ---- Audit 13 follow-up, decision 5: a set short of its planned reps is a miss only when it was
// rated RPE 9+ or not rated (or did not go up at all). Rated 8.5 or below it stopped short and is
// read by its reps and RPE like any set. The engine's rule is the one the app and the simulator use. ----
{
  const MS = E.missedSet || ((x) => (x.actualReps != null ? x.actualReps : x.reps) < x.reps); // the old rule, so this block fails (not throws) on the old engine
  for (const [x, want] of [[{ reps: 8, actualReps: 5, rpe: 7 }, false], [{ reps: 8, actualReps: 5, rpe: 8 }, false], [{ reps: 8, actualReps: 7, rpe: 8.5 }, false], [{ reps: 8, actualReps: 7, rpe: 9 }, true], [{ reps: 8, actualReps: 3, rpe: 10 }, true], [{ reps: 8, actualReps: 5, rpe: null }, true], [{ reps: 8, actualReps: 0, rpe: 7 }, true], [{ reps: 8, actualReps: 8, rpe: 10 }, false], [{ reps: 8, actualReps: 10, rpe: 9.5 }, false], [{ reps: 8, actualReps: null, rpe: null }, false], [{ reps: 1, actualReps: 0, rpe: null }, true]])
    expect(MS(x) === want, 'what counts as missed reps', { x, want });
  // In-session: 5 of 8 at RPE 7 (the app passes missed: E.missedSet(set)) neither stops the exercise
  // nor counts as hard, and reads exactly like a full set of 5 at RPE 7 would.
  const short = { w: 235, reps: 5, rpe: 7, first: false, planned: 8 }, first = { w: 235, reps: 8, rpe: 8, first: true, planned: 8 };
  const rShort = E.liftCorrection([first, Object.assign({ missed: MS({ reps: 8, actualReps: 5, rpe: 7 }) }, short)], 235, 8, 8);
  const rFull = E.liftCorrection([first, Object.assign({ missed: false }, short)], 235, 8, 8);
  expect(rShort && !rShort.stop && Math.abs(rShort.w - rFull.w) < 1e-9 && Math.abs(rShort.est - rFull.est) < 1e-9, 'a short set at RPE 7 is read by its reps and RPE, with no fatigue stop', { rShort, rFull });
  const rMiss = E.liftCorrection([first, Object.assign({ missed: MS({ reps: 8, actualReps: 5, rpe: 9.5 }) }, short, { rpe: 9.5 })], 235, 8, 8);
  expect(rMiss && rMiss.stop, 'a short set at RPE 9.5 is still a miss and stops the exercise', rMiss);
  // Calibration: a set stopped short at RPE 8.5 or below no longer blocks a rise or uses the 85% block floor.
  const mkc = (rm) => E.sanitizeState({ lifts: { squat: { oneRM: rm }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  const day = (sets) => ({ exercises: [{ ex: 'comp_squat', lift: 'squat', slotKey: 'squat_primary', role: 'primary', sets }], skippedSlots: [], post: { difficulty: 2 }, date: '2026-03-04', blockIdx: 1, week: 2, mesoCount: 3 });
  const W = (w, reps, got, rpe) => ({ kind: 'work', done: true, w, reps, actualReps: got, rpe, rpeTarget: 8 });
  for (const [rpe, want] of [[7, 307.5], [8.5, 307.5], [9, 300], [null, 300]]) {
    const st = mkc(300); st.lifts.squat.est = 320;
    E.calibrate(st, day([W(255, 5, 5, 8), W(255, 5, 5, 8), W(255, 5, 5, 8), W(255, 5, 4, rpe)]));
    expect(st.lifts.squat.oneRM === want, 'a set stopped short at RPE 8.5 or below does not block a rise; a miss still does', { rpe, got: st.lifts.squat.oneRM, want });
  }
  for (const [rpe, want] of [[8, 270], [9.5, 262.5], [null, 262.5]]) {
    const st = mkc(275); st.lifts.squat.blockStartRM = 300; st.lifts.squat.floorRM = 300; st.lifts.squat.est = 250;
    E.calibrate(st, day([W(215, 5, 5, 9.5), W(215, 5, 5, 10), W(215, 5, 4, rpe)]));
    expect(st.lifts.squat.oneRM === want, 'the 85% block floor needs a real miss; stopped short keeps the 90% floor', { rpe, got: st.lifts.squat.oneRM, want });
  }
  // Weekly review: stopped short is not "missed reps", and is compared as if the reps left undone had
  // been done (RPE + reps short, at most 10), so it never reads as easier than planned.
  const mk = () => E.sanitizeState({ lifts: { squat: { oneRM: 340 }, bench: { oneRM: 285 }, deadlift: { oneRM: 370 } }, setupDone: true, settings: { includePeak: true } });
  const sq = (sets) => ({ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets }], skippedSlots: [], post: { difficulty: 2 }, date: '2026-11-02', week: 2, mesoCount: 0, blockIdx: 0, ts: 2, readiness: { score: 70, color: 'green' } });
  const rev = (sets) => { const c = mk(); c.program.week = 2; const wk = [sq(sets)]; return E.weeklyReview(c, wk, wk); };
  const one = rev([W(245, 8, 8, 8), W(245, 8, 8, 8), W(245, 8, 8, 8), W(245, 8, 5, 7)]);
  expect(one.setAdj.squat === 0 && one.flags.squat === 0 && !one.log.some(l => /missed reps/.test(l)), 'one set stopped short at RPE 7 is not missed reps in the weekly review', one.log);
  const all = rev([1, 2, 3, 4].map(() => W(245, 8, 5, 7)));
  expect(all.setAdj.squat === -1 && all.log.some(l => /Squat.*felt much harder than planned/.test(l)) && !all.log.some(l => /felt easier/.test(l)), 'every set stopped short at RPE 7 reads as much harder than planned, never easier', all.log);
  const deep = rev([W(245, 8, 8, 8), W(245, 8, 8, 8), W(245, 8, 8, 8), W(245, 8, 3, 7)]); // 7 + 5 short is read as RPE 10, not 12: the average stays under +0.75
  expect(!deep.log.some(l => /Squat.*felt (much )?harder/.test(l)), 'a stopped-short set reads as at most RPE 10 in the weekly comparison', deep.log);
  const blank = rev([W(245, 8, 8, 8), W(245, 8, 8, 8), W(245, 8, 5, null)]);
  expect(blank.setAdj.squat === -1 && blank.log.some(l => /missed reps on 1 set/.test(l)), 'a short set with no RPE is still missed reps', blank.log);
  // The History detail marks the same sets as missed.
  const det = E.sessionEstimate(day([W(255, 5, 5, 8), W(255, 5, 4, 7), W(255, 5, 4, 9), W(255, 5, 4, null)]), 'squat', 300, { detail: true, minRpe: 4 }).sets.map(x => !!x.missed);
  expect(JSON.stringify(det) === JSON.stringify([false, false, true, true]), 'the History detail uses the same miss rule', det);
}
// ---- Audit 13 follow-up, decision 4: in a test week a single you made is a floor for the new max,
// even past the +12% cap (exactly that weight, never rounded under it); every other cap stays. ----
{
  const mk = (calOff) => { const s = E.sanitizeState({ lifts: { squat: { oneRM: 340 }, bench: { oneRM: 285 }, deadlift: { oneRM: 370 } }, setupDone: true, settings: { includePeak: true } }); if (calOff) s.settings.autoCalibrate = false; return s; };
  const tl = (rows) => [{ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets: rows.map(([w, reps, rpe]) => ({ kind: 'test', done: true, w, actualW: w, reps: 1, actualReps: reps, rpe })).concat([{ kind: 'work', done: true, w: 245, reps: 3, actualReps: 3, rpe: 7 }]) }], skippedSlots: [], mode: 'full' }];
  const tm = (rows, calOff) => E.mesoReview(mk(calOff), tl(rows), true).oneRM.squat || 340;
  for (const [rows, want, what] of [
    [[[400, 1, 10]], 400, 'a made single at RPE 10 past +12% sets the max'],
    [[[395, 1, null]], 395, 'a made single with no RPE past +12% sets the max'],
    [[[401, 1, null]], 401, 'a made single off the 2.5 grid is not rounded under'],
    [[[386.5, 1, 9.5]], 386.5, 'past the cap the max is the made weight exactly, not rounded up'],
    [[[346, 1, 10]], 346, 'under the cap, rounding never takes the max under a made single'],
    [[[390, 1, 10], [400, 0, null]], 390, 'a heavier miss does not take the max under a made single'],
    [[[370, 1, 7]], 380, 'an easy single still cannot lift the max past +12% on its RPE alone'],
    [[[300, 1, 10]], 325, 'the 5% down cap holds through rounding (340 x 0.95 = 323: 325, not 322.5)'],
    [[[330, 1, 9]], 345, 'an ordinary test is unchanged'],
  ]) expect(tm(rows) === want, 'test week: ' + what, { rows, got: tm(rows), want });
  expect(tm([[400, 1, 10]], true) === 400, 'test week with calibration off honours a made single too', tm([[400, 1, 10]], true));
  // The fatigue rules are untouched.
  expect(E.TUNE.deload.calibDropsLift === 2 && E.TUNE.deload.calibDropPct === 0.06 && E.TUNE.calibrate.blockFloorMissed === 0.85 && E.TUNE.calibrate.blockFloor === 0.9, 'fatigue rules and block floors unchanged', E.TUNE.deload);
}
// ---- Audit 14: rules that no test ran before ----
{
  const mk = (o) => E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, settings: { includePeak: true } }, o || {}));
  // A test-week session logged as "Light session" (Log a past session offered the mode) is still the
  // test: buildSession makes the same singles in every mode, so the max comes from it.
  const testSess = (st, mode, top) => {
    const s = E.buildSession(st, mode), sq = s.exercises[0];
    const sets = sq.sets.map(x => Object.assign({}, x, { done: true, actualW: x.open ? top : x.w, actualReps: x.reps, rpe: x.kind === 'test' ? (x.open ? 9 : 8) : null }));
    return Object.assign({}, s, { mode, isTest: true, exercises: [Object.assign({}, sq, { sets })], skippedSlots: [] });
  };
  const tst = mk({ program: { blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4 } });
  const full = E.mesoReview(tst, [testSess(tst, 'full', 390)], true).oneRM.squat, light = E.mesoReview(tst, [testSess(tst, 'light', 390)], true).oneRM.squat;
  expect(full > 365 && light === full, 'a test logged as a light session still sets the max', { full, light });
  const pk = mk({ program: { blockIdx: 2, week: 1, dayIdx: 0, macroPos: 4 } }), pkLight = Object.assign(testSess(tst, 'light', 390), { isTest: false });
  expect(!E.mesoReview(pk, [pkLight], true).oneRM.squat, 'outside the test week a light session still does not set the max', E.mesoReview(pk, [pkLight], true).log);
  // The +12% test cap holds through rounding (365 x 1.12 = 408.8: 407.5, never 410); a made single still floors it.
  const capped = E.mesoReview(tst, [testSess(tst, 'full', 402.5)], true).oneRM.squat;
  expect(capped === 407.5, 'a capped test rise never rounds past +12%', capped);
  expect(E.mesoReview(tst, [testSess(tst, 'full', 420)], true).oneRM.squat === 420, 'a made single past the cap is still the floor', E.mesoReview(tst, [testSess(tst, 'full', 420)], true).oneRM.squat);
  // Calibration off: the old block-end rules.
  const off = () => { const s = mk(); s.settings.autoCalibrate = false; return s; };
  const blk = (sets) => [{ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets }], skippedSlots: [], mode: 'full' }];
  const Wk = (w, reps, got, rpe) => ({ kind: 'work', done: true, w, actualW: w, reps, actualReps: got, rpe });
  const est = E.mesoReview(off(), blk([Wk(330, 5, 5, 8)]), false); // e1rm 330 / pct(7) = 406.9: capped at +5% = 383.25
  expect(est.oneRM.squat === 382.5 && /estimated from your logged sets/.test(est.log[0]), 'calibration off: logged sets raise the max up to 5% a block, never rounded past it', est.log);
  const clean = E.mesoReview(off(), blk([Wk(280, 5, 5, null)]), false);
  expect(clean.oneRM.squat === 370 && /clean block, small bump/.test(clean.log[0]), 'calibration off: a clean block adds 5 lb (squat)', clean.log);
  const fl = off(); fl.program.flags.squat = 2;
  const eased = E.mesoReview(fl, blk([Wk(280, 5, 4, null)]), false);
  expect(eased.oneRM.squat === 355 && /flagged twice, easing off/.test(eased.log[0]), 'calibration off: a lift flagged twice drops 2.5%', eased.log);
  const short = E.mesoReview(off(), blk([Wk(280, 5, 4, 7)]), false);
  expect(!short.oneRM.squat, 'calibration off: a set stopped short is not a clean block', short.log);
  // Chronic and acute deload signals, each firing on its own (Build week 2).
  const rv = (setup, week, meso) => { const s = mk(); s.program.week = 2; setup(s); return E.weeklyReview(s, week || [], meso || week || []); };
  const sess = (o) => Object.assign({ exercises: [], skippedSlots: [], ts: 10, week: 2, mesoCount: 0, blockIdx: 0, mode: 'full' }, o);
  const sink = rv(s => { s.lifts.squat.blockStartRM = 400; s.lifts.squat.oneRM = 370; });
  expect(sink.reasons.includes('squat max down 6% this block') && sink.volumeDial === -1 && sink.suggestDeload, 'the 6% sink fires, suggests a deload and steps the dial', sink.reasons);
  const noSink = rv(s => { s.lifts.squat.blockStartRM = 390; s.lifts.squat.oneRM = 370; });
  expect(!noSink.reasons.length, 'a 5% drop is not the 6% sink', noSink.reasons);
  const based = rv(s => { s.lifts.squat.blockStartRM = 400; s.lifts.squat.oneRM = 370; s.program.fatigueBase = { squat: 380 }; });
  expect(!based.reasons.length, 'the sink is measured from fatigueBase when there is one', based.reasons);
  const twice = rv(s => { s.program.calibDrops = { bench: 2 }; });
  expect(twice.reasons.includes('bench read well under its max in two weeks of this block') && twice.volumeDial === -1, 'a max lowered twice fires', twice.reasons);
  const red = (n, wk) => sess({ readiness: { score: 30, color: 'red' }, ts: n, week: wk });
  const reds = rv(() => {}, [red(4, 2)], [red(1, 1), red(2, 1), red(3, 1), red(4, 2)]);
  expect(reds.reasons.includes('4 red check-ins this block') && !reds.reasons.includes('two red check-ins this week'), 'four red check-ins in a block fire as chronic', reds.reasons);
  const lt = (n, forced) => sess({ mode: 'light', ts: n, forcedLight: forced });
  const lights = rv(() => {}, [lt(4)], [lt(1), lt(2), lt(3), lt(4)]);
  expect(lights.reasons.includes('4 light sessions this block'), 'four light sessions in a block fire as chronic', lights.reasons);
  const forced = rv(() => {}, [lt(4, true)], [lt(1), lt(2), lt(3), lt(4, true)]);
  expect(!forced.reasons.includes('4 light sessions this block'), 'days forced light by the two-red rule do not count as chronic', forced.reasons);
  const flagged = rv(s => { s.program.flags = { squat: 2, bench: 2, deadlift: 0 }; });
  expect(flagged.reasons.includes('two lifts flagged twice') && flagged.suggestDeload && flagged.volumeDial === 0, 'two lifts flagged twice suggest a deload (acute: the dial stays)', flagged);
  const wk1 = mk(); wk1.lifts.squat.blockStartRM = 400; wk1.lifts.squat.oneRM = 370;
  expect(!E.weeklyReview(wk1, [], []).reasons.length, 'chronic signals wait for week 2', E.weeklyReview(wk1, [], []).reasons);
  // The next-block choice in Program, used once.
  const nb = mk({ program: { blockIdx: 0, week: 5, dayIdx: 3, macroPos: 0, variantSet: 'B', nextBlockOverride: 2 } });
  E.advanceDay(nb);
  expect(nb.program.blockIdx === 2 && nb.program.macroPos === 4 && nb.program.variantSet === 'A' && nb.program.nextBlockOverride == null, 'the next-block choice runs that block next, once', nb.program);
  // Layoff inside a light week and just before a test.
  const dl = mk({ program: { blockIdx: 0, week: 5, dayIdx: 1 } }), dLines = E.layoffAdjust(dl, 10);
  expect(dl.program.week === 5 && dl.program.dayIdx === 1 && /light week already covers it/.test(dLines[0]) && dl.lifts.squat.oneRM === 365, 'a short gap inside a deload week keeps that week', { p: dl.program, dLines });
  const bt = mk({ program: { blockIdx: 2, week: 3, dayIdx: 2, macroPos: 4 } }), bLines = E.layoffAdjust(bt, 10);
  expect(bt.program.week === 2 && bt.program.dayIdx === 0 && bt.program.layoffPct === -0.05 && /before a test/.test(bLines[0]), 'a short gap before a test runs one more heavy week 5% lighter', { p: bt.program, bLines });
  const mid = mk({ program: { blockIdx: 0, week: 2, dayIdx: 2, setAdj: { squat: 1, bench: -1, deadlift: 0, acc: 1 } } }), mLines = E.layoffAdjust(mid, 9);
  expect(mid.program.dayIdx === 0 && mid.program.setAdj.squat === 0 && mid.program.setAdj.bench === -1 && mid.program.setAdj.acc === 0 && /this week starts again/.test(mLines[0]), 'a short gap mid-week restarts the week with earned sets cleared (cuts stay)', { p: mid.program.setAdj, mLines });
  // A set that did not go up (0 reps) reads as a max at that weight in the calibration.
  const zero = E.sessionEstimate({ exercises: [{ ex: 'comp_squat', lift: 'squat', slotKey: 'squat_primary', sets: [Wk(300, 5, 0, null)] }], skippedSlots: [] }, 'squat', 365, { detail: true });
  expect(zero && Math.abs(zero.est - 300) < 1e-6 && zero.sets[0].asTen && zero.sets[0].missed, 'a 0-rep set reads as a max at that weight', zero);
}
// ---- Audit 14: accessory double progression (accessoryProgress), never tested before ----
{
  const st = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, settings: { dbIncrement: 2.5 } });
  const ap = (load, reps, w, extra) => E.accessoryProgress(st, Object.assign({ load, repRange: [12, 15], sets: reps.map((r, i) => ({ done: r != null, w: Array.isArray(w) ? w[i] : w, reps: 12, actualReps: r })) }, extra || {}));
  const r = (p) => p && [p.weight, p.msg];
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  for (const [load, reps, w, want, what] of [
    ['machine', [15, 15, 15], 100, [105, '+5'], 'every set at the top adds 5 lb on a machine'],
    ['db', [15, 15, 15], 40, [42.5, '+2.5'], 'every set at the top adds one dumbbell step'],
    ['machine', [15, 15, 11], 100, [95, '-5'], 'one set under the bottom takes a step off'],
    ['machine', [15, 14, 12], 100, [100, 'hold'], 'inside the range holds'],
    ['machine', [15, 15, 14], 100, [100, 'hold'], 'one set a rep under the top holds'],
    ['machine', [12, 12, 12], 100, [100, 'hold'], 'sets ticked at the bottom of the range hold'],
    ['machine', [16, 18, 15], 100, [105, '+5'], 'over the top counts as the top'],
    ['machine', [15, null, null], 100, [100, 'hold'], 'a step up needs every planned set: one done set at the top of three holds'],
    ['machine', [15, null, null, null], 90, [90, 'hold'], 'leg curl, 1 of 4 sets ticked at 90 x 15: stays 90 (was 95)'],
    ['machine', [15, 15, 15, null], 90, [90, 'hold'], 'three of four sets at the top, the fourth left undone: holds'],
    ['machine', [15, 15, 15, 15], 90, [95, '+5'], 'all four sets done at the top: steps up'],
    ['machine', [11, null, null], 100, [95, '-5'], 'a done set under the bottom still takes a step off, done or not the rest'],
    ['machine', [11, 11], 5, [5, '-5'], 'a weight is never lowered under one step'],
    ['db', [15, 15, 15], [40, 40, 35], [42.5, '+2.5'], 'the weight most sets used is the one progressed'],
    ['db', [15, 15], [35, 40], [42.5, '+2.5'], 'a tie between weights takes the heavier'],
    // C1P2-D03: only the sets at the weight being progressed are judged (was: 100 x15, 100 x15, 110 x10 gave 95)
    ['machine', [15, 15, 10], [100, 100, 110], [105, '+5'], 'a heavier set short of the range does not drop the weight most sets used'],
    ['machine', [15, 15, 13], [100, 100, 110], [105, '+5'], 'a heavier set inside the range does not hold back a step up earned at the weight'],
    ['machine', [15, 11, 11], [100, 110, 110], [105, '-5'], 'sets short at the weight most sets used still take a step off'],
    ['machine', [15, 14, 10], [100, 100, 110], [100, 'hold'], 'a set at the weight inside the range holds, whatever a heavier set did'],
    ['machine', [15, 15, 11], [100, 100, 95], [105, '+5'], 'a lighter set is not judged either: every planned set done, the ones at the weight at the top'],
    ['machine', [15, 15, 15], 50, [50, 'hold'], 'a light weight needs more reps than a plan written without a weight says: 50 x 15 holds'],
    ['machine', [17, 17, 17], 50, [55, '+5'], 'and 50 x 17 steps up'],
  ]) expect(same(r(ap(load, reps, w)), want), 'accessory progression: ' + what, { got: r(ap(load, reps, w)), want });
  expect(ap('bw', [15, 15], null) === null, 'a bodyweight exercise has no weight to progress');
  expect(same(r(ap('machine', [15, 15], 100, { cut: 2 })), [100, 'hold']), 'sets cut (by you or the fatigue stop) count as not done: two of four at the top holds', ap('machine', [15, 15], 100, { cut: 2 }));
  expect(same(r(ap('machine', [15, 15, 15], 100, { cut: 0 })), [105, '+5']), 'no set cut: every set at the top steps up', ap('machine', [15, 15, 15], 100, { cut: 0 }));
  { const wu = E.accessoryProgress(st, { load: 'machine', repRange: [12, 15], sets: [{ kind: 'warm', done: false, w: 50, reps: 8 }, { kind: 'work', done: true, w: 100, reps: 12, actualReps: 15 }, { kind: 'work', done: true, w: 100, reps: 12, actualReps: 15 }] });
    expect(same(r(wu), [105, '+5']), 'warm-up sets are not planned work sets: an untouched warm-up does not block the step up', wu); }
  expect(ap('machine', [null, null], 100) === null, 'nothing done: no change');
  expect(ap('machine', [15, 15], null) === null, 'no weight logged: no change');
  expect(E.accessoryProgress(st, { load: 'machine', repRange: null, sets: [{ done: true, w: 100, reps: 12, actualReps: 15 }] }) === null, 'no rep range: no progression');
  // The typo guard: a weight far from the last one (more than 20 lb and over double or under half) is kept, not followed.
  const typo = ap('machine', [15, 15], 400, { prevW: 100 });
  expect(typo && typo.weight === 100 && typo.msg === 'kept' && typo.suspect === 400, 'a weight that looks like a typo keeps the old one', typo);
  expect(ap('machine', [15, 15], 210, { prevW: 100 }).msg === 'kept', 'a weight just over double the last one is asked about too', ap('machine', [15, 15], 210, { prevW: 100 }));
  expect(same(r(ap('machine', [15, 15], 400, { prevW: 100, prevSuspect: 400 })), [405, '+5']), 'the same weight a second time is followed', ap('machine', [15, 15], 400, { prevW: 100, prevSuspect: 400 }));
  const kept = E.accessoryProgress(st, { load: 'machine', repRange: [12, 15], prevW: 100, sets: [{ done: true, w: 400, okW: 400, reps: 12, actualReps: 12 }] });
  expect(kept && kept.weight === 400 && kept.msg === 'hold', 'a weight kept at the typo check is followed', kept);
  expect(same(r(ap('machine', [15, 15], 115, { prevW: 100 })), [120, '+5']), 'a normal jump is not a typo', ap('machine', [15, 15], 115, { prevW: 100 }));
  expect(same(r(ap('machine', [19, 19], 30, { prevW: 12 })), [35, '+5']), 'a small weight more than doubled but within 20 lb is not a typo', ap('machine', [19, 19], 30, { prevW: 12 }));
  // buildSession shows the stored weight, cut on reduced days to a whole step.
  const acc = E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, acc: { leg_curl: { weight: 100 }, lat_pulldown: { weight: 5 } } });
  const lc = (p, mode) => { Object.assign(acc.program, p); const e = E.buildSession(acc, mode || 'full').exercises.find(x => x.ex === 'leg_curl'); return e.sets[0].w; };
  expect(lc({ blockIdx: 0, week: 1, dayIdx: 0, special: null }) === 100, 'a normal day uses the stored weight');
  expect(lc({ blockIdx: 0, week: 5, dayIdx: 0 }) === 90, 'deload first half: 90%, on the step');
  expect(lc({ blockIdx: 0, week: 1, dayIdx: 0 }, 'light') === 90, 'a light Build day: 90% on the step');
  const pd = E.buildSession(Object.assign(acc, { program: Object.assign(acc.program, { blockIdx: 0, week: 1, dayIdx: 0 }) }), 'light').exercises.find(x => x.ex === 'lat_pulldown');
  expect(pd.sets[0].w === 5, 'a weight of one step is never cut under it on a reduced day', pd.sets[0].w);
  const slot = (bi, wk) => E.buildSession(Object.assign(acc, { program: Object.assign(acc.program, { blockIdx: bi, week: wk, dayIdx: 2, swaps: { squat_variation: 'belt_squat' } }) }), 'full').exercises.find(x => x.ex === 'belt_squat').repRange;
  expect(same(slot(0, 1), [10, 13]) && same(slot(1, 3), [8, 11]), 'a self-loaded exercise in a second-lift slot uses reps + 2 (at least 8) to +3', [slot(0, 1), slot(1, 3)]);
  // The typo guard's other side: a weight under half the last one (and more than 20 lb off) is kept too.
  const low = ap('machine', [15, 15], 40, { prevW: 100 });
  expect(low && low.weight === 100 && low.msg === 'kept' && low.suspect === 40, 'a weight under half the last one looks like a typo and keeps the old one', low);
}
// ---- Audit 14, cycle 2: both sides of each threshold, block-end rounding, the missed single's wording ----
{
  const mk = (rm, calOff, o) => { const s = E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: rm.s || 365 }, bench: { oneRM: rm.b || 255 }, deadlift: { oneRM: rm.d || 425 } }, setupDone: true, settings: { includePeak: true } }, o || {})); if (calOff) s.settings.autoCalibrate = false; return s; };
  const one = (lift, sets) => [{ exercises: [{ ex: 'comp_' + lift, lift, role: 'primary', slotKey: lift + '_primary', sets }], skippedSlots: [], mode: 'full' }];
  const T = (w, reps, rpe) => ({ kind: 'test', done: true, w, actualW: w, reps: 1, actualReps: reps, rpe });
  const Wk = (w, reps, got, rpe) => ({ kind: 'work', done: true, w, actualW: w, reps, actualReps: got, rpe });
  const mr = (st, lift, sets, test) => E.mesoReview(st, one(lift, sets), test);
  // Every cap and floor at a block end goes through capRound: in both directions, and only where there is a cap.
  for (const [st, lift, sets, test, want, what] of [
    [mk({ s: 90 }, true), 'squat', [Wk(70, 5, 5, null)], false, 95, 'calibration off: a clean block adds the full 5 lb to a small max (no cap there)'],
    [mk({ s: 95 }, true), 'squat', [Wk(70, 5, 5, null)], false, 100, 'calibration off: 95 -> 100 on a clean block'],
    [mk({ s: 385 }), 'squat', [T(300, 1, 10)], true, 367.5, 'a poor test never rounds past -5% (385 x 0.95 = 365.75: 367.5, not 365)'],
    [mk({ s: 395 }), 'squat', [T(300, 1, 10)], true, 377.5, 'a poor test never rounds past -5% (395: 377.5, not 375)'],
    [mk({ s: 365 }), 'squat', [T(402.5, 1, 9)], true, 407.5, 'a capped test rise floors to the grid'],
    [mk({ s: 365 }), 'squat', [T(408, 1, 10)], true, 408, 'a made 408 is the floor, off the grid'],
    [mk({ s: 365 }), 'squat', [T(383.62, 1, 8.5)], true, 407.5, 'an estimate just under the cap (408.76) does not round over it to 410'],
    [mk({ b: 45 }, true), 'bench', [Wk(45, 5, 5, 6.5), Wk(45, 8, 8, 7)], false, 47.5, 'calibration off: a small max may always rise one step'],
    [mk({ d: 425 }, true), 'deadlift', [Wk(400, 5, 5, 8)], false, 445, 'calibration off: logged sets never round past +5% (425 x 1.05 = 446.25: 445, not 447.5)'],
    [mk({ s: 366 }), 'squat', [T(358, 1, 9.5)], true, 366, 'a test reading just over a max typed off the grid (366.2 on 366) holds it, never rounds it down to 365 (C1P1-02)'],
    [mk({ s: 401 }), 'squat', [T(392, 1, 9.5)], true, 401, 'a test reading of 401.02 on 401 holds it, not 400 (C1P1-02)'],
    [mk({ s: 366 }), 'squat', [T(360, 1, 9.5)], true, 367.5, 'a reading of 368.3 on 366 still rises to the grid (C1P1-02)'],
  ]) { const r = mr(st, lift, sets, test); expect((r.oneRM[lift] || st.lifts[lift].oneRM) === want, 'block end: ' + what, { got: r.oneRM[lift], want, log: r.log }); }
  // A miss that sets the number (a rated single reads above it) puts the max just under the miss: the log says so, not "from your test single".
  const miss = mr(mk({ s: 365 }), 'squat', [T(380, 1, 7), T(400, 0, null)], true);
  expect(miss.oneRM.squat === 390 && /just under the single that did not go up/.test(miss.log[0]) && !/from your test single/.test(miss.log[0]), 'a max set from a missed single says where it came from', miss.log);
  const made = mr(mk({ s: 365 }), 'squat', [T(390, 1, null), T(400, 0, null)], true);
  expect(made.oneRM.squat === 390 && /from your test single/.test(made.log[0]), 'a max set by a made single still says "from your test single"', made.log);
  const under = mr(mk({ s: 365 }), 'squat', [T(320, 1, 7), T(335, 1, 8), T(400, 0, null)], true);
  expect(under.oneRM.squat === 362.5 && /test came in under the old max/.test(under.log[0]), 'a max lowered by a rated line, with a miss above the max, does not blame the miss', under.log);
  const missLow = mr(mk({ s: 365 }), 'squat', [T(320, 1, 7), T(335, 1, 8), T(350, 0, null)], true);
  expect(missLow.oneRM.squat === 347.5 && /a missed test single/.test(missLow.log[0]), 'a miss under the max lowers it just under the miss, held at -5%, and says so', missLow.log);
  // Both sides of each deload threshold: N fires (pinned above), N - 1 does not.
  const rv = (setup, week, meso) => { const s = mk({}); s.program.week = 2; setup(s); return E.weeklyReview(s, week || [], meso || week || []); };
  const sess = (o) => Object.assign({ exercises: [], skippedSlots: [], ts: 10, week: 2, mesoCount: 0, blockIdx: 0, mode: 'full' }, o);
  const red = (n, wk) => sess({ readiness: { score: 30, color: 'red' }, ts: n, week: wk });
  const r3 = rv(() => {}, [red(3, 2)], [red(1, 1), red(2, 1), red(3, 2)]);
  expect(!r3.reasons.length && !r3.suggestDeload, 'three red check-ins in a block are not chronic', r3.reasons);
  const lt = (n) => sess({ mode: 'light', ts: n });
  const l3 = rv(() => {}, [lt(3)], [lt(1), lt(2), lt(3)]);
  expect(!l3.reasons.length && !l3.suggestDeload, 'three light sessions in a block are not chronic', l3.reasons);
  const f1 = rv(s => { s.program.flags = { squat: 2, bench: 1, deadlift: 0 }; });
  expect(!f1.reasons.includes('two lifts flagged twice') && !f1.suggestDeload, 'one lift flagged twice is not the two-lifts signal', f1.reasons);
  const both = rv(s => { s.program.calibDrops = { bench: 2 }; s.lifts.squat.blockStartRM = 400; s.lifts.squat.oneRM = 370; });
  expect(both.reasons.length === 1 && both.reasons[0] === 'bench read well under its max in two weeks of this block', 'a twice-lowered lift and a sunk lift give one chronic reason (the drop count first)', both.reasons);
  const once = rv(s => { s.program.calibDrops = { bench: 1 }; });
  expect(!once.reasons.length, 'a max lowered once is not chronic', once.reasons);
  // At a macro end the easy week comes first, so earned sets are said to start in Build, not "this block".
  const me = mk({}, false, { program: { blockIdx: 2, week: 4, dayIdx: 3, macroPos: 4 }, learned: { build: { squat: 1, bench: 0, deadlift: 0 } } });
  const res = E.advanceDay(me);
  expect(me.program.special && me.program.special.type === 'rest' && (res.setLines || []).some(l => /^Squat: starts Build at \d+ sets a week, not \d+/.test(l)) && !(res.setLines || []).some(l => /this block/.test(l)), 'a macro end says the set count starts in Build', res.setLines);
}
// ---- Audit 14, cycle 3: the test week's "flagged twice" rule, and rules that had never run ----
{
  const mk = (o, calOff) => { const s = E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, settings: { includePeak: true } }, o || {})); if (calOff) s.settings.autoCalibrate = false; return s; };
  const one = (sets) => [{ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets }], skippedSlots: [], mode: 'full', isTest: true }];
  const T = (w, reps, rpe) => ({ kind: 'test', done: true, w, actualW: w, reps: 1, actualReps: reps, rpe });
  const Wk = (w, reps, got, rpe) => ({ kind: 'work', done: true, w, actualW: w, reps, actualReps: got, rpe });
  const flagged = (calOff) => { const s = mk({}, calOff); s.program.flags = { squat: 2, bench: 0, deadlift: 0 }; return s; };
  const tw = (st, sets) => E.mesoReview(st, one(sets), true);
  // "Flagged twice, easing off" is a calibration-off rule. With calibration on the Peak weeks' flags
  // already lowered the max, so a test week with no rated single must not cut it again.
  const unrated = tw(flagged(), [T(320, 1, null), T(335, 1, null)]);
  expect(!unrated.oneRM.squat && /held at 365/.test(unrated.log[0]), 'test week, calibration on, flagged twice, unrated singles: the max holds', unrated.log);
  const peakOnly = tw(flagged(), [Wk(330, 2, 2, 8)]);
  expect(!peakOnly.oneRM.squat && /held at 365/.test(peakOnly.log[0]), 'test week, calibration on, flagged twice, only Peak sets logged: the max holds', peakOnly.log);
  const offUnrated = tw(flagged(true), [T(320, 1, null), T(335, 1, null)]);
  expect(offUnrated.oneRM.squat === 355 && /flagged twice, easing off/.test(offUnrated.log[0]), 'test week, calibration off, flagged twice, unrated singles: still 2.5% off', offUnrated.log);
  const rated = tw(flagged(), [T(320, 1, 7), T(335, 1, 8), T(400, 1, 9)]);
  const ratedClean = tw(mk(), [T(320, 1, 7), T(335, 1, 8), T(400, 1, 9)]);
  expect(rated.oneRM.squat > 365 && rated.oneRM.squat === ratedClean.oneRM.squat && /from your test single/.test(rated.log[0]), 'test week, flagged twice with a rated single: the single decides', { rated: rated.log, clean: ratedClean.log });
  // A miss far above the +12% cap (with a rated single heavier still, so this holds with or without the R1-02 patch): the reason names the cap, not "just under" the miss; a made single
  // that then floors the max is named as the single.
  const capIn = (miss) => tw(mk(), [T(320, 1, 7), T(335, 1, 8), T(400, 1, 7), T(miss, 0, null)]); // 400 @7 reads about 448, so the miss sets the number
  const far = capIn(440), near = capIn(418), over = capIn(421);
  expect(far.oneRM.squat === 407.5 && /capped at \+12%, under the single that did not go up/.test(far.log[0]), 'a miss far above the cap: the reason names the cap', far.log);
  expect(near.oneRM.squat === 407.5 && /\(just under the single that did not go up\)/.test(near.log[0]) && over.oneRM.squat === 407.5 && /capped at \+12%/.test(over.log[0]), 'the cap wording starts where 97.5% of the miss passes +12% (418 no, 421 yes)', { near: near.log[0], over: over.log[0] });
  const floored = tw(mk(), [T(320, 1, 7), T(335, 1, 8), T(430, 1, 7), T(450, 0, null)]);
  expect(floored.oneRM.squat === 430 && /\(from your test single\)/.test(floored.log[0]), 'a made single past the cap that sets the max is named as the single, even with a heavier miss', floored.log);
  // A single that did not go up caps the max under it, also for a max under 50 lb, where 97.5% of the
  // miss rounds onto the missed weight; and the reason says when the -5% limit, not the miss, set the number.
  const small = (rm, sets) => E.mesoReview(E.sanitizeState({ lifts: { squat: { oneRM: rm }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, settings: { includePeak: true } }), one(sets), true);
  const nearBar = small(47.5, [T(45, 1, null), T(50, 0, null)]), nearBar2 = small(45, [T(47.5, 1, 7), T(52.5, 0, null)]); // 47.5 @7 reads about 53, so the miss sets the number with or without the R1-02 patch
  expect(!nearBar.oneRM.squat && /held at 47.5/.test(nearBar.log[0]) && nearBar2.oneRM.squat === 50, 'a max under 50 lb never rises onto a single that did not go up (47.5, 50 missed: held; 45, 47.5 @7 then 52.5 missed: 50)', { a: nearBar.log[0], b: nearBar2.log[0] });
  const limited = tw(mk(), [T(320, 1, null), T(340, 0, null)]), notLimited = tw(mk(), [T(320, 1, null), T(360, 0, null)]);
  expect(limited.oneRM.squat === 347.5 && /a missed test single, at most 5% down/.test(limited.log[0]) && notLimited.oneRM.squat === 350 && /\(a missed test single\)/.test(notLimited.log[0]), 'a miss more than 5% under the max says the 5% limit held it', { limited: limited.log[0], notLimited: notLimited.log[0] });
  expect(!E.mesoReview(flagged(), [{ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets: [Wk(280, 5, 4, null)] }], skippedSlots: [], mode: 'full' }], false).oneRM.squat, 'outside a test block with calibration on, the block end changes no max');
  // The block-start budget trim: set counts a block inherits are cut, largest first, until no day of
  // the block passes 75 minutes of required work, and the "starts ... at N sets" line gives the cut number.
  const inherit = (L, dial) => { const st = mk({ program: { blockIdx: 0, week: 5, dayIdx: 3, macroPos: 1, variantSet: 'B', volumeDial: dial || 0 }, learned: { strength: L } }); const res = E.advanceDay(st); return { st, adj: st.program.setAdj, lines: res.setLines || [] }; };
  const at = (st, lift, n) => E.weeklySetsWith(st, lift, { setAdj: n, week: 1, noSpecial: true });
  const big = inherit({ squat: 3, bench: 3, deadlift: 3 });
  expect(big.st.program.blockIdx === 1 && big.st.program.week === 1 && big.adj.squat === 2 && big.adj.bench === 2 && big.adj.deadlift === 2, 'inherited +3 on every lift is trimmed to what fits (+2 each)', big.adj);
  expect(big.lines.some(l => l === `Squat: starts Strength at ${at(big.st, 'squat', 2)} sets a week, not ${at(big.st, 'squat', 0)} (from how the last run went).`) && at(big.st, 'squat', 2) !== at(big.st, 'squat', 3), 'the starts-at line reports the trimmed count, not the inherited one', big.lines);
  const fits = inherit({ squat: 1, bench: 1, deadlift: 1 });
  expect(fits.adj.squat === 1 && fits.adj.bench === 1 && fits.adj.deadlift === 1, 'inherited counts that fit are left alone', fits.adj);
  const largest = inherit({ squat: 2, bench: 3, deadlift: 1 });
  expect(largest.adj.squat === 2 && largest.adj.bench === 2 && largest.adj.deadlift === 1, 'the largest inherited count is trimmed first', largest.adj);
  const cut = inherit({ squat: -1, bench: 3, deadlift: 3 });
  expect(cut.adj.squat === -1 && cut.adj.bench === 2 && cut.adj.deadlift === 2, 'a cut is never raised, the deadlift is held to the Strength ceiling of 9 sets (audit 19, C1P3-01: it was 3, which is 10 sets), and the time trim stops once it fits', cut.adj);
  const tie = inherit({ squat: 3, bench: 3, deadlift: -1 });
  expect(tie.adj.deadlift === -1 && tie.adj.squat <= tie.adj.bench && tie.adj.bench - tie.adj.squat <= 1 && tie.adj.squat < 3, 'a tie trims the first lift first, one set at a time', tie.adj);
  const dialUp = inherit({ squat: 3, bench: 3, deadlift: 3 }, 1);
  expect(dialUp.adj.squat === 0 && dialUp.adj.bench === 0 && dialUp.adj.deadlift === 0 && !dialUp.lines.length, 'with the dial at +1 the inherited sets give way to it', { adj: dialUp.adj, lines: dialUp.lines });
  // The Training Max step at the dial floor: a chronic signal at dial -2 takes 2.5 points off, never under 85%.
  const floorRv = (dial, tm, setup) => { const s = mk(); s.program.week = 2; s.program.volumeDial = dial; s.settings.tmPct = tm; s.settings.tmPctChosen = 0.9; setup(s); return E.weeklyReview(s, s.__week || [], s.__week || []); };
  const twice = s => { s.program.calibDrops = { bench: 2 }; };
  const lowReady = s => { s.__week = [1, 2, 3].map(n => ({ exercises: [], skippedSlots: [], ts: n, week: 2, mesoCount: 0, blockIdx: 0, mode: 'full', readiness: { score: 35, color: 'yellow' } })); };
  const f90 = floorRv(-2, 0.9, twice), f875 = floorRv(-2, 0.875, twice), f85 = floorRv(-2, 0.85, twice), d1 = floorRv(-1, 0.9, twice), ro = floorRv(-2, 0.9, lowReady), ro1 = floorRv(-1, 0.9, lowReady);
  expect(f90.tmPct === 0.875 && f90.volumeDial === -2 && f90.log.includes('Volume is at its floor, so the Training Max drops to 87.5% of 1RM.'), 'at dial -2 a chronic signal lowers the Training Max 2.5 points', f90);
  expect(f875.tmPct === 0.85 && f85.tmPct === 0.85 && !f85.log.some(l => /Training Max/.test(l)), 'the Training Max step stops at 85%', { f875: f875.tmPct, f85: f85.log });
  expect(d1.tmPct === 0.9 && d1.volumeDial === -2, 'above the floor the dial steps, not the Training Max', d1);
  expect(ro.reasons.length === 1 && /readiness/.test(ro.reasons[0]) && ro.tmPct === 0.9 && ro1.volumeDial === -2, 'readiness alone moves the dial but never lowers the Training Max', { ro: ro.reasons, tm: ro.tmPct, dial1: ro1.volumeDial });
  // Their way back at a block end: a lowered Training Max comes back first (2.5 points per clean block),
  // then a clean Build block raises a dial under 0; a clean Strength block does not; a block that was not clean gives nothing.
  const end = (blockIdx, macroPos, dial, tm, clean) => { const st = mk({ program: { blockIdx, week: E.totalWeeks(E.BLOCKS[blockIdx]), dayIdx: 3, macroPos, variantSet: 'A', volumeDial: dial } }); st.settings.tmPct = tm; st.settings.tmPctChosen = 0.9; st.program.blockClean = clean; const res = E.advanceDay(st); return { dial: st.program.volumeDial, tm: st.settings.tmPct, res, sqTm: st.lifts.squat.tm }; };
  const tmBack = end(0, 0, -2, 0.85, true), tmBack2 = end(0, 0, -2, 0.875, true), tmDirty = end(0, 0, -2, 0.85, false), tmStr = end(1, 2, -2, 0.85, true);
  expect(tmBack.tm === 0.875 && tmBack.dial === -2 && tmBack.res.tmUp === 0.875 && tmBack.sqTm === E.roundTo(365 * 0.875, 2.5), 'a clean block restores 2.5 Training Max points first, and the dial waits', tmBack);
  expect(tmBack2.tm === 0.9 && tmBack2.dial === -2, 'the Training Max comes back to the chosen percentage, not past it', tmBack2);
  expect(tmDirty.tm === 0.85 && tmDirty.dial === -2 && !tmDirty.res.tmUp, 'a block that was not clean restores nothing', tmDirty);
  expect(tmStr.tm === 0.875, 'a clean Strength block restores the Training Max too (any clean block)', tmStr);
  const bUp = end(0, 0, -1, 0.9, true), sUp = end(1, 2, -1, 0.9, true), bDirty = end(0, 0, -1, 0.9, false), b0 = end(0, 0, 0, 0.9, true);
  expect(bUp.dial === 0 && bUp.res.dialUp, 'a clean Build block at dial -1 gives 0', bUp);
  expect(sUp.dial === -1 && !sUp.res.dialUp, 'a clean Strength block does not give the dial back', sUp);
  expect(bDirty.dial === -1 && !bDirty.res.dialUp, 'a Build block that was not clean does not give the dial back', bDirty);
  expect(b0.dial === 0 && !b0.res.dialUp, 'the dial never climbs above 0 by itself without earned sets on every lift', b0);
  // The stall rule's two-week rest: a lift flagged in a macro that did not move for two macros gets one
  // set fewer and two easy weeks; one never flagged gets a set more and the usual one easy week.
  const stall = (flag, run, rated, gain) => {
    const st = mk({ program: { blockIdx: 2, week: E.totalWeeks(E.BLOCKS[2]), dayIdx: 3, macroPos: 4, variantSet: 'A' } });
    Object.assign(st.lifts.squat, { est: 400 * (1 + gain), macroEst: 400, rated: 2 + rated, macroRated: 2, stallRun: run });
    st.program.flags = { squat: flag ? 2 : 0, bench: 0, deadlift: 0 };
    const res = E.advanceDay(st); return { sp: st.program.special, learned: st.learned, lines: (res.stall && res.stall.lines) || [] };
  };
  const sf = stall(true, 1, 4, 0.007), sn = stall(false, 1, 4, 0.007), s1 = stall(true, 0, 4, 0.007), sr = stall(true, 1, 3, 0.007), sg = stall(true, 1, 4, 0.01);
  expect(sf.sp && sf.sp.type === 'rest' && sf.sp.weeksLeft === 2 && (sf.learned.build || {}).squat === -1 && (sf.learned.strength || {}).squat === -1 && sf.lines.some(l => /two easy weeks first/.test(l)), 'a flagged lift that stalled two macros: one set fewer and two easy weeks', sf);
  expect(sn.sp && sn.sp.weeksLeft === 1 && (sn.learned.build || {}).squat === 1 && sn.lines.some(l => /start one set higher/.test(l)), 'an unflagged stall: one set more, one easy week', sn);
  expect(s1.sp.weeksLeft === 1 && !s1.lines.length && sr.sp.weeksLeft === 1 && !sr.lines.length && sg.sp.weeksLeft === 1 && !sg.lines.length, 'one slow macro, three rated sessions, or a 1% gain is not a stall', { s1, sr, sg });
}
// ---- Audit 14, cycle 4: a rise never reaches a missed single; a drop keeps its reason; "no room for another set" ----
{
  const mk = (o, calOff) => { const s = E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, settings: { includePeak: true } }, o || {})); if (calOff) s.settings.autoCalibrate = false; return s; };
  const one = (sets) => [{ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets }], skippedSlots: [], mode: 'full', isTest: true }];
  const T = (w, reps, rpe) => ({ kind: 'test', done: true, w, actualW: w, reps: 1, actualReps: reps, rpe });
  const tw = (st, sets) => E.mesoReview(st, one(sets), true);
  // A rated single that reads just under a miss (350 @8 reads about 379.6, 380 missed) rounded onto the
  // missed weight: the guide's "caps it just under that weight" holds at every size, not only under 50 lb.
  const under = tw(mk(), [T(320, 1, 7), T(350, 1, 8), T(380, 0, null)]), clear = tw(mk(), [T(320, 1, 7), T(350, 1, 8), T(385, 0, null)]);
  expect(under.oneRM.squat === 377.5 && /365 -> 377\.5 \(just under the single that did not go up\)/.test(under.log[0]), 'a rated single reading just under a miss never rounds onto it (380 missed: 377.5, not 380)', under.log);
  expect(clear.oneRM.squat === 380 && /\(from your test single\)/.test(clear.log[0]), 'with the miss clear of the reading (385), the single decides as before (380)', clear.log);
  const madeOver = tw(mk(), [T(320, 1, 7), T(380, 0, null), T(385, 1, 8)]); // 385 @8 reads about 417: a miss under a weight he then made caps nothing
  expect(madeOver.oneRM.squat === 407.5 && /\(from your test single\)/.test(madeOver.log[0]), 'a miss lighter than a single made after it does not cap the max (407.5, the +12% cap)', madeOver.log);
  const lower = tw(mk(), [T(320, 1, 7), T(360, 0, null)]); // (an unrated miss over the max is left to the R1-02 decision)
  expect(lower.oneRM.squat === 357.5 && /test came in under the old max/.test(lower.log[0]), 'a drop is not touched by the clamp (357.5)', lower.log);
  // A made single with no RPE that only softens a calibration-off "flagged twice" cut is not the reason: the flags are.
  const fl = mk({}, true); fl.program.flags = { squat: 2, bench: 0, deadlift: 0 };
  const eased = tw(fl, [T(320, 1, null), T(360, 1, null)]);
  expect(eased.oneRM.squat === 360 && /365 -> 360 \(flagged twice, easing off\)/.test(eased.log[0]), 'a drop softened by a made single keeps "flagged twice, easing off" (cycle 3 said "from your test single")', eased.log);
  // Calibration off, a very easy week: the bigger jump is said for the block's ceiling and for the 75-minute
  // budget alike, so its words fit both ("at the set cap" did not fit the budget).
  const easyWeek = (prog, calOff) => {
    const st = mk({ program: prog }, calOff);
    const s = E.buildSession(st, 'full'); Object.assign(s, { week: st.program.week, blockIdx: st.program.blockIdx, mesoCount: 0, ts: 5, post: { difficulty: 1 }, soreness: { legs: 1, push: 1, hinge: 1 }, mode: 'full', readiness: { score: 80, color: 'green' } });
    for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualReps = x.reps; x.actualW = x.w; x.rpe = x.kind === 'work' && e.lift ? Math.max(5, (x.rpeTarget || e.rpeTarget || 7) - 1.5) : null; }
    const r = E.weeklyReview(st, [s, Object.assign({}, s, { ts: 6 })], [s, Object.assign({}, s, { ts: 6 })]); return { line: r.log.find(l => /^Squat/.test(l)) || '', load: r.loadAdj.squat };
  };
  const budget = { blockIdx: 0, week: 2, dayIdx: 0, volumeDial: 1, setAdj: { squat: 1, bench: 0, deadlift: 0, acc: 0 }, runCeil: { squat: 2, bench: 3, deadlift: 3 } };
  const ceiling = { blockIdx: 0, week: 2, dayIdx: 0, volumeDial: -2, setAdj: { squat: 2, bench: 0, deadlift: 0, acc: 0 }, runCeil: { squat: 2, bench: 3, deadlift: 3 } };
  const bOn = easyWeek(budget), bOff = easyWeek(budget, true), cOn = easyWeek(ceiling), cOff = easyWeek(ceiling, true);
  expect(/would pass 75 minutes/.test(bOn.line) && /at this block's set ceiling/.test(cOn.line), 'the two states are blocked by the budget and by the ceiling (named with calibration on)', { b: bOn.line, c: cOn.line });
  expect([bOff, cOff].every(x => x.line === 'Squat: no room for another set, so a bigger jump next week (+2.5%).' && x.load === 0.025), 'calibration off: both say "no room for another set" and add 2.5%', { b: bOff, c: cOff });
}
// ---- Audit 16 (C1P2): a block replay lands where live calibration did; the calibration-off clean block ----
{
  const mk2 = (s) => E.sanitizeState({ lifts: { squat: { oneRM: s }, bench: { oneRM: 300 }, deadlift: { oneRM: 500 } }, setupDone: true, settings: { includePeak: true } });
  const Wr = (w, rpe, tgt) => ({ kind: 'work', done: true, w, actualW: w, reps: 5, actualReps: 5, rpe, rpeTarget: tgt });
  const sq = (sets, o) => Object.assign({ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets }], skippedSlots: [], mode: 'full', week: 2, mesoCount: 0, blockIdx: 0, date: '2026-06-01', post: { difficulty: 2 } }, o);
  const easy = (o) => { const w = 1.15 * 330 * E.pctForRTF(9); return sq([Wr(w, 6, 6), Wr(w, 6, 6), Wr(w, 6, 6)], o); }; // all under RPE 6.5, their floor reads 4%+ over 330
  const replay = (st, sessions) => { const c = JSON.parse(JSON.stringify(st)), L = c.lifts.squat; E.applyTM(c, 'squat', L.blockStartRM); L.est = L.estAtBlockStart; L.upKey = null; L.lbHits = 0; L.lbKey = null; L.easyRun = 0; L.easyKey = null; c.program.calibDrops = {}; for (const s of sessions) E.calibrate(c, s); return c; }; // recalibrateBlock's resets
  // Two easy sessions straddling a block start: live and a replay of the new block agree (live raised the max before).
  const st = mk2(330); E.calibrate(st, easy({ week: 4, date: '2026-02-01' }));
  expect(st.lifts.squat.lbHits === 1, 'one easy session over 4% counts once', st.lifts.squat);
  st.program.week = 5; st.program.dayIdx = 3; const adv = E.advanceDay(st);
  expect(adv.mesoDone && st.lifts.squat.lbHits === 0 && st.lifts.squat.easyRun === 0 && st.lifts.squat.upKey === null, 'a block start clears the running counts a replay starts without (C1P2-02)', st.lifts.squat);
  const nb = easy({ week: 1, mesoCount: 1, blockIdx: st.program.blockIdx, date: '2026-02-09' }), before = JSON.parse(JSON.stringify(st));
  E.calibrate(st, nb);
  expect(st.lifts.squat.oneRM === 330 && replay(before, [nb]).lifts.squat.oneRM === 330, 'the first easy session of a block is one in a row, live and on a replay (C1P2-02)', { live: st.lifts.squat.oneRM, replay: replay(before, [nb]).lifts.squat.oneRM });
  // A layoff restart is a new week 1: a rise taken in the old week 1 does not block one now.
  const lay = mk2(400), strong = (cur, o) => { const w = 1.06 * cur * E.pctForRTF(5 + 1.5); return sq([Wr(w, 8.5, 8), Wr(w, 8.5, 8), Wr(w, 8.5, 8)], o); };
  E.calibrate(lay, strong(400, { week: 1 })); const r1 = lay.lifts.squat.oneRM; E.layoffAdjust(lay, 15, 0); const cut = lay.lifts.squat.oneRM;
  E.calibrate(lay, strong(cut, { week: 1, date: '2026-06-20' }));
  expect(r1 === 410 && cut === 400 && lay.lifts.squat.oneRM === 410, 'after a layoff restart, week 1 may rise again (C1P2-02)', { r1, cut, now: lay.lifts.squat.oneRM, upKey: lay.lifts.squat.upKey });
  // A deload taken early starts a replay window too.
  const dl = mk2(330); E.calibrate(dl, easy({ week: 2 })); dl.program.week = 2; dl.program.dayIdx = 1;
  expect(E.startDeloadNow(dl) && dl.lifts.squat.lbHits === 0 && dl.lifts.squat.easyRun === 0, 'an early deload clears the running counts (C1P2-02)', dl.lifts.squat);
  // The first block: the replay starts from no rated sessions.
  const fresh = E.sanitizeState({ lifts: { squat: { oneRM: 0 }, bench: { oneRM: 0 }, deadlift: { oneRM: 0 } }, setupDone: false });
  E.applyTM(fresh, 'squat', 400);
  expect(fresh.lifts.squat.ratedAtBlockStart === 0, 'a max set at setup records the first block as starting from 0 rated sessions (C1P2-03)', fresh.lifts.squat);
  const old = mk2(400); old.lifts.squat.rated = 7; old.lifts.squat.ratedAtBlockStart = null; E.applyTM(old, 'squat', 405);
  expect(old.lifts.squat.ratedAtBlockStart === null, 'an older state with rated sessions and no record keeps the old guard', old.lifts.squat);
  // Calibration off: a clean block is every planned rep of the main lift done; a set left undone or cut is not.
  const off = () => { const s = mk2(400); s.settings.autoCalibrate = false; return s; };
  const blk = (sets, cutN) => [{ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets, cut: cutN }], skippedSlots: [], mode: 'full' }];
  const done = { kind: 'work', done: true, w: 300, actualW: 300, reps: 5, actualReps: 5, rpe: null }, undone = { kind: 'work', done: false, w: 300, reps: 5, actualReps: null, rpe: null };
  expect(E.mesoReview(off(), blk([done, done]), false).oneRM.squat === 405, 'calibration off: every set done is a clean block (+5)');
  const u1 = E.mesoReview(off(), blk([done, undone]), false), c1 = E.mesoReview(off(), blk([done], 2), false);
  expect(!u1.oneRM.squat && !c1.oneRM.squat && /held at 400/.test(u1.log[0]) && /held at 400/.test(c1.log[0]), 'calibration off: a set left undone or cut is not a clean block (C1P2-01)', { u1: u1.log, c1: c1.log });
}
// ---- Audit 16 (C1P3): rules a mutation run showed no check could fail (cycle-1-p3.md) ----
{
  const mk = (o) => E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true }, o || {}));
  const PL = [45, 35, 25, 10, 5, 2.5];
  const work = (e) => e.sets.filter(x => x.kind === 'work');
  // Rep-max math and loading at their edges.
  expect(Math.abs(E.e1rm(100, 5, 4) - 100 / E.pctForRTF(11)) < 1e-9, 'e1rm counts at most 6 reps in reserve', E.e1rm(100, 5, 4));
  expect(Math.abs(E.e1rm(100, 40, 10) - 100 / E.pctForRTF(30)) < 1e-9, 'e1rm counts at most 30 reps', E.e1rm(100, 40, 10));
  expect(E.plannedRPE(0.5, 3) === 5 && E.rtfForPct(1) === 1 && E.rtfForPct(1.05) === 1, 'planned RPE floors at 5; a max or more is one rep', [E.plannedRPE(0.5, 3), E.rtfForPct(1)]);
  expect(E.barRound(47.5, 45, 5, PL) === 50, 'a load exactly between two totals rounds up', E.barRound(47.5, 45, 5, PL));
  expect(JSON.stringify(E.plateLoad(125, 45, [25, 20, 5]).plates) === '[25,5,5,5]' && JSON.stringify(E.plateLoad(135, 45, [45, 35, 10]).plates) === '[45]', 'plates: largest first when that lands exactly (the fewest plates only when it does not)', E.plateLoad(125, 45, [25, 20, 5]));
  { const s45 = mk({ settings: { plates: [45] } }); expect(E.correctedLoad(s45, 182, 178, 1.025) === 178, 'a correction rounding up past the cap steps back to the plan, never under it (plan off the plates after a plate change)', E.correctedLoad(s45, 182, 178, 1.025)); }
  expect(E.sorenessFromGroups({ legs: 2 }) === 2.5 && E.sorenessFromGroups({ legs: 3, push: 1 }) === 4, 'soreness groups map 2 -> 2.5, 3 -> 4');
  expect(E.cardioKcal(40, 110) === Math.round(40 * 110 * 0.0143 * 4.2), 'bike kcal formula', E.cardioKcal(40, 110));
  // buildSession: earned sets on full days only, the two-set floors, bonus-rep cap, layoff cut, test-week loads.
  const at = (o, mode, slot) => { const st = mk(o); return E.buildSession(st, mode || 'full').exercises.find(e => !slot || e.slotKey === slot); };
  expect(work(at({ program: { setAdj: { squat: 2 } } }, 'trim')).length === 3, 'earned sets are for green days only: a trimmed day keeps the written 3', work(at({ program: { setAdj: { squat: 2 } } }, 'trim')).length);
  expect(work(at({ program: { setAdj: { squat: -2 }, volumeDial: -2 } })).length === 2, 'cuts and the dial never take a barbell exercise under 2 sets');
  expect(work(at({ program: { setAdj: { squat: -1 } } }, 'light')).length === 2, 'a light day of a 3-set scheme keeps 2 sets, even after a cut');
  { let bad = 0, n = 0; for (const rm of [200, 300, 365, 500]) for (const bi of [0, 1]) for (let wk = 1; wk <= E.BLOCKS[bi].weeks; wk++) for (let d = 0; d < 3; d++) { const st = mk({ lifts: { squat: { oneRM: rm }, bench: { oneRM: rm * 0.7 }, deadlift: { oneRM: rm * 1.2 } }, program: { blockIdx: bi, week: wk, dayIdx: d } }); for (const e of E.buildSession(st, 'full').exercises) for (const x of work(e)) if (x.plus > 0) { n++; if (e.role !== 'primary' || x.plus > E.expectedRIR(x.w / st.lifts[e.lift].oneRM, x.reps) - (e.lift === 'deadlift' ? 2 : 1) + 1e-9) bad++; } }
    expect(n > 0 && bad === 0, 'bonus reps: primary only, never past RPE 9 (deadlift: one rep more in hand)', { n, bad }); }
  { const base = work(at({ program: { blockIdx: 1, week: 2 } }))[0].w, lay = work(at({ program: { blockIdx: 1, week: 2, layoffPct: -0.05 } }))[0].w; expect(lay < base && lay === E.barRound(base * 0.95, 45, 5, PL), 'a layoff week cuts the work sets by its percentage', { base, lay }); }
  { const t = mk({ program: { blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4 }, acc: { leg_curl: { weight: 100 } } }), s = E.buildSession(t, 'full');
    expect(Math.abs(s.exercises.find(e => e.slotKey === 'bench_secondary').pctTM - 0.8 * 0.7) < 1e-9 && s.exercises.find(e => e.ex === 'leg_curl').sets[0].w === 70, 'the test week runs the other lifts at 70% of the last Peak week, accessories at 70%', s.exercises.map(e => [e.ex, e.pctTM, e.sets[0].w])); }
  for (const rm of [95, 135, 225]) { const sq = at({ lifts: { squat: { oneRM: rm }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, program: { blockIdx: 2, week: 3, macroPos: 4 } }).sets, up = sq.slice(0, sq.findIndex(x => x.open)).map(x => x.w);
    expect(up.every((w, i) => !i || w > up[i - 1]), 'a test day never repeats a weight on the way up', { rm, up }); }
  { const sm = E.sanitizeState({ lifts: { squat: { oneRM: 100 }, bench: { oneRM: 60 }, deadlift: { oneRM: 120 } }, setupDone: true }); sm.program.dayIdx = 3; const cg = work(E.buildSession(sm, 'full').exercises.find(e => e.ex === 'close_grip'))[0];
    expect(cg.w === 45 && cg.reps < 8 && cg.rpeTarget <= 9, 'when the empty bar is over the plan, fewer reps keep the planned effort', cg); }
  expect(work(at({ acc: { leg_curl: { weight: 100 } }, program: { volumeDial: -1, week: 2 } }, 'full', 'hamstrings')).length === work(at({ acc: { leg_curl: { weight: 100 } }, program: { week: 2 } }, 'full', 'hamstrings')).length - 1, 'a negative dial takes a set off the accessories too');
  expect(at({}, 'light').sets && ['full', 'trim', 'light'].every(m => !('cardioMin' in E.buildSession(mk(), m))), 'no session plans cardio, on any kind of day', Object.keys(E.buildSession(mk(), 'light')));
  expect(!at({ settings: { warmupSets: false } }).sets.some(x => x.kind === 'warm'), 'warm-ups hidden: no warm-up sets');
  for (const [tgt, inc, pl] of [[135, 5, PL], [225, 5, PL], [315, 5, PL], [405, 5, PL], [455, 5, PL], [600, 5, PL], [100, 2.5, [45, 25, 10, 5, 2.5, 1.25]], [130, 2.5, [45, 25, 10, 5, 2.5, 1.25]]]) { const r = E.warmups(tgt, 45, inc, 'primary', pl); expect(r.every((x, i) => !i || x.w >= r[i - 1].w + 10), 'warm-up steps are at least 10 lb apart', { tgt, r: r.map(x => x.w) }); }
  expect(E.warmups(455, 45, 5, 'primary', PL).length === 7 && E.warmups(445, 45, 5, 'primary', PL).length === 6, 'a 450+ target gets the six-step ladder', [E.warmups(455, 45, 5, 'primary', PL).length, E.warmups(445, 45, 5, 'primary', PL).length]);
  // The catalog: the other bar position, swaps checked against the slot.
  expect(at({ settings: { squatStyle: 'highbar' }, program: { variantSet: 'B', dayIdx: 2 } }, 'full', 'squat_variation').ex === 'low_bar_squat', 'a high-bar squatter gets low-bar as the variation');
  { const st = mk(); st.program.swaps = { squat_variation: 'comp_bench' }; st.program.dayIdx = 2; expect(E.buildSession(st, 'full').exercises.find(e => e.slotKey === 'squat_variation').ex !== 'comp_bench', 'a swap not offered for the slot is ignored'); }
  { const st = mk(); st.program.special = { type: 'x', weeksLeft: 1 }; E.position(st); expect(st.program.special === null, 'an unknown special week is dropped'); }
  { // C1P1-D01: Peak's first-half deload factors were { vol 0.9, int 0.5 } (all sets at half load); now like Build's: fewer sets, lighter loads, as the note says
    const at2 = (special, d) => { const st = mk({ settings: { includePeak: true }, program: { blockIdx: 2, week: 2, dayIdx: d, macroPos: 4 } }); st.program.special = special; return E.buildSession(st, 'full').exercises.find(e => e.lift && E.EX[e.ex].tm); };
    const work = (e) => e.sets.filter(x => x.kind === 'work'), dl = at2({ type: 'deload', weeksLeft: 1 }, 0), wk = at2(null, 0);
    expect(dl && wk && work(dl).length < work(wk).length && work(dl)[0].w >= 0.85 * work(wk)[0].w && work(dl)[0].w <= work(wk)[0].w, 'an inserted deload in Peak, first half: fewer sets at about 90% of the week\'s load, not every set at half', { deload: dl && work(dl).map(x => x.w), week: wk && work(wk).map(x => x.w) }); }
  { const st = mk({ program: { blockIdx: 2, week: 3, macroPos: 4 } }); st.program.special = { type: 'deload', weeksLeft: 1 }; expect(!E.position(st).isTest && E.positionLabel(st).label === 'Deload, then week 3', 'an inserted deload is never the test week, and says which week follows', E.positionLabel(st)); }
  // In-session correction.
  expect(E.liftCorrection([{ w: 200, reps: 8, rpe: 8.5, first: true }], 200, 8, 7).conf === 1 && E.liftCorrection([{ w: 200, reps: 8, rpe: 8, first: true }], 200, 8, 7).conf === 0.5, 'a first set 1.5 over target counts in full, 1 over counts half');
  expect(E.liftCorrection([{ w: 200, reps: 8, rpe: 6.5, first: false }], 200, 8, 7).conf === 0.5, 'a set at RPE 6-6.5 counts half');
  { const r = E.liftCorrection([{ w: 200, reps: 8, rpe: 10, first: true }], 200, 10, 5); expect(r.hitFloor && r.stop, 'a first set that puts the rest under the floor stops the exercise', r); }
  expect(E.liftCorrection([{ w: 200, reps: 17, rpe: 8, first: true, planned: 8 }], 200, 8, 7) === null, 'a set logged 9+ reps over the plan is a typo, not evidence');
  // sessionEstimate: which sets speak for a max, and how much.
  const ses = (sets, o) => Object.assign({ exercises: [{ ex: 'comp_squat', lift: 'squat', slotKey: 'squat_primary', role: 'primary', sets }], skippedSlots: [], post: { difficulty: 2 }, date: '2026-03-04', blockIdx: 0, week: 2, mesoCount: 0 }, o || {});
  const Wx = (w, rpe, o) => Object.assign({ kind: 'work', done: true, w, reps: 8, actualReps: 8, rpe }, o || {});
  expect(E.sessionEstimate({ exercises: [{ ex: 'rdl', lift: 'deadlift', slotKey: 'hamstrings', sets: [Wx(200, 8), Wx(200, 8)] }], skippedSlots: [] }, 'deadlift', 425) === null, 'a far variation (RDL) does not speak for the deadlift');
  expect(E.sessionEstimate(ses([Wx(250, 8), Wx(250, 8)], { skippedSlots: ['squat_primary'] }), 'squat', 365) === null, 'a skipped slot is not read');
  expect(E.sessionEstimate(ses([Wx(200, 8, { actualW: 320 })]), 'squat', 365) === null, 'a weight 1.6x the plan is a typo, left out');
  expect(Math.abs(E.sessionEstimate(ses([Wx(200, 10, { reps: 10, actualReps: 10 })]), 'squat', 150).est - 195) < 1e-9, 'an implied max is held within 30% of the current one', E.sessionEstimate(ses([Wx(200, 10, { reps: 10, actualReps: 10 })]), 'squat', 150));
  { const v = E.sessionEstimate({ exercises: [{ ex: 'paused_squat', lift: 'squat', slotKey: 'squat_variation', sets: [Wx(200, 8), Wx(200, 8)] }], skippedSlots: [] }, 'squat', 365); expect(v.conf === 0.75, 'a variation counts half (first set half again)', v); }
  expect(E.sessionEstimate(ses([Wx(250, 8, { rpeTarget: 6 }), Wx(250, 8, { rpeTarget: 6 })]), 'squat', 365).confHigh > 0 && E.sessionEstimate(ses([Wx(250, 7, { rpeTarget: 6 }), Wx(250, 7, { rpeTarget: 6 })]), 'squat', 365) === null && E.sessionEstimate(ses([Wx(250, 7, { rpeTarget: 6.5 }), Wx(250, 7, { rpeTarget: 6.5 })]), 'squat', 365).confHigh === 0, 'RPE 7.5+ is near-failure evidence; RPE 7 on a target-6.5 day is not, and on a target-6 day it is not read at all (planned far from failure)');
  expect(Math.abs(E.sessionEstimate(ses([Wx(200, 5)]), 'squat', 365, { minRpe: 4, floorRpe: 6.5 }).est - E.e1rm(200, 8, 6)) < 1e-9 && Math.abs(E.sessionEstimate(ses([Wx(200, 6)]), 'squat', 365, { minRpe: 4, floorRpe: 6.5 }).est - E.e1rm(200, 8, 6.5)) < 1e-9, 'the floor reading reads an easy set one rep harder than it was rated, 6.5 at most');
  expect(E.fatigueAllowance({ blockIdx: 0, week: 1 }) === 0 && Math.abs(E.fatigueAllowance({ blockIdx: 0, week: 4 }) - 0.03) < 1e-12, 'the fatigue allowance runs 0 in week 1 to 3% in the last week');
  // calibrate.
  { const st = mk(); st.lifts.squat.est = 395; const rise = ses([1, 2, 3, 4].map(() => Wx(330, 8, { reps: 5, actualReps: 5, rpeTarget: 8 })), { blockIdx: 1, week: 2, mesoCount: 3 });
    E.calibrate(st, Object.assign({}, rise, { post: { difficulty: 4 } })); expect(st.lifts.squat.oneRM === 365, 'a session that crushed you never raises a max', st.lifts.squat.oneRM);
    const st2 = mk(); st2.lifts.squat.est = 380; E.calibrate(st2, rise); expect(Math.abs(st2.lifts.squat.est - Math.min(365 * 1.15, 0.5 * 380 + 0.5 * E.sessionEstimate(rise, 'squat', 365).est * (1 + E.fatigueAllowance(rise)))) < 1e-9, 'the smoothed estimate is half the last one and half today\'s (with the allowance)', st2.lifts.squat.est);
    const st3 = mk(); st3.lifts.squat.est = 600; E.calibrate(st3, ses([Wx(250, 8), Wx(250, 8)])); expect(st3.lifts.squat.est <= 365 * 1.15 + 1e-9, 'the smoothed estimate stays within 15% over the max', st3.lifts.squat.est); }
  { const st = mk(); const easy = (d) => ses([Wx(275, 5), Wx(275, 5), Wx(275, 5)], { date: d, blockIdx: 1, week: 2, mesoCount: 3 }); for (const d of ['2026-03-02', '2026-03-03', '2026-03-04', '2026-03-05']) E.calibrate(st, easy(d));
    expect(st.lifts.squat.oneRM === 372.5, 'easy sets raise a max at most once a week', st.lifts.squat.oneRM); }
  { const st = mk(); E.calibrate(st, ses([Wx(277.5, 7), Wx(277.5, null, { actualReps: 6 })])); expect(st.lifts.squat.oneRM === 350, 'a miss makes a drop sure even with little near-failure weight (365 -> 350)', st.lifts.squat.oneRM); }
  { const st = mk(); st.lifts.squat.est = 365; E.calibrate(st, ses([Wx(255, 9.5)])); expect(st.lifts.squat.oneRM === 347.5, 'a one-set session lowers the max to the smoothed estimate, not to that set, without the late-block credit (365 -> 347.5)', st.lifts.squat.oneRM); }
  { const st = mk(); st.lifts.squat.est = 330; const fast = ses([1, 2, 3].map(() => Wx(300, 7, { reps: 5, actualReps: 5, rpeTarget: 6.5 })), { blockIdx: 1, week: 2, mesoCount: 3 }); const r = E.sessionEstimate(fast, 'squat', 365);
    E.calibrate(st, fast); expect(r.est > 365 * 1.04 && r.confHigh === 0 && st.lifts.squat.oneRM === 365, 'the fast rise needs a set near failure', { est: r.est, oneRM: st.lifts.squat.oneRM }); }
  { const st = E.sanitizeState({ lifts: { squat: { oneRM: 345, blockStartRM: 400 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true }); E.calibrate(st, ses([1, 2, 3].map(() => Wx(245, 9.5)), { blockIdx: 0, week: 2 }));
    expect(st.lifts.squat.oneRM === 345, 'a block floor above a low max never raises it, when the sets read lower still', st.lifts.squat.oneRM); }
  // weeklyReview: both sides of each score step.
  const wr = (sets, o, prog) => { const st = mk(); Object.assign(st.program, { week: 2 }, prog || {}); const s = Object.assign(ses(sets), { readiness: { score: 70, color: 'green' }, ts: 5, mode: 'full' }, o || {}); return E.weeklyReview(st, [s], [s]); };
  const T7 = (rpe, o) => Wx(245, rpe, Object.assign({ rpeTarget: 7 }, o || {}));
  const four = (rpe, o) => [1, 2, 3, 4].map(() => T7(rpe, o));
  expect(wr(four(8.5)).setAdj.squat === -1, 'RPE 1.5 over plan cuts a set');
  expect(wr(four(7.75)).log.some(l => /^Squat: holding \(felt harder than planned/.test(l)), 'RPE 0.75 over plan is "harder than planned"', wr(four(7.75)).log);
  expect(wr(four(6.25)).log.some(l => /felt easier than planned/.test(l)), 'RPE 0.75 under plan is "easier than planned"', wr(four(6.25)).log);
  expect(wr(four(7), { post: { difficulty: 3 } }, { flags: { squat: 1, bench: 0, deadlift: 0 } }).flags.squat === 1, 'on target but rated very hard: no credit, the flag stays');
  expect(!wr(four(7.75), { soreness: { legs: 1, push: 1, hinge: 1 } }).log.some(l => /recovered by the next session/.test(l)), 'recovered is a bonus only on a week not already negative');
  { const s = four(7); const r = wr(s, { post: { difficulty: 1 }, exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets: s }, { ex: 'paused_squat', lift: 'squat', role: 'secondary', slotKey: 'squat_variation', sets: [1, 2, 3].map(() => Wx(205, 10, { actualReps: 5, rpeTarget: 6 })) }] });
    expect(r.setAdj.squat === 0, 'a missed second lift costs a point: on target and easy is no longer an add', r.log); }
  expect(wr(four(5.5), { post: { difficulty: 1 }, soreness: { legs: 1, push: 1, hinge: 1 } }, { setAdj: { squat: 2, bench: 0, deadlift: 0, acc: 0 }, runCeil: {} }).log.some(l => /set ceiling/.test(l)), 'with no ceiling recorded a run may add up to 2 sets');
  expect(wr(four(7), { soreness: { legs: 1, push: 1, hinge: 1 } }, { lastAddWeek: { squat: 1 } }).log.some(l => /a set was added last week/.test(l)), 'on target alone: a set every second week at most');
  { const st = mk({ settings: { restPrimary: 60, restSecondary: 60, restAccessory: 60 }, program: { blockIdx: 0, week: 2, dayIdx: 3, volumeDial: 2, setAdj: { squat: 1, bench: 1, deadlift: 1, acc: 0 }, runCeil: { squat: 3, bench: 3, deadlift: 3 } } });
    const wk = [0, 1, 2, 3].map(d => { st.program.dayIdx = d; const s = E.buildSession(st, 'full'); s.exercises.forEach(e => e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; x.rpe = x.kind === 'warm' || !e.lift ? null : Math.max(5, (x.rpeTarget || 7) - 1.5); })); return Object.assign(s, { id: 'c' + d, ts: d + 1, mesoCount: 0, blockIdx: 0, dayIdx: d, skippedSlots: [], post: { difficulty: 1 }, soreness: { legs: 1, push: 1, hinge: 1 }, readiness: { score: 80, color: 'green' }, mode: 'full' }); });
    st.program.dayIdx = 3; const r = E.weeklyReview(st, wk, wk); const capped = ['squat', 'bench', 'deadlift'].filter(l => r.log.some(x => x.startsWith(l[0].toUpperCase() + l.slice(1) + ': recovering well, holding (at the weekly set cap')));
    expect(capped.length > 0 && capped.every(l => E.weeklySetsWith(st, l, { setAdj: r.setAdj[l] + 1, week: 3 }) > E.capFor(st, l)), 'the phase cap holds when time does not', r.log);
    const room = mk({ settings: { restPrimary: 240, restSecondary: 180 }, program: { blockIdx: 0, week: 3, setAdj: { squat: 0, bench: 0, deadlift: 0, acc: 1 }, runCeil: { squat: 3, bench: 3, deadlift: 3 } } }); // week 3: the plan adds no set of its own to week 4, so the earned one need not wait (review.stagger)
    const wk2 = wk.map((s, d) => { room.program.dayIdx = d; const b = E.buildSession(room, 'full'); b.exercises.forEach(e => e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; x.rpe = x.kind === 'warm' || !e.lift ? null : Math.max(5, (x.rpeTarget || 7) - 1.5); })); return Object.assign(b, { id: 'r' + d, ts: d + 1, mesoCount: 0, blockIdx: 0, dayIdx: d, skippedSlots: [], post: { difficulty: 1 }, soreness: { legs: 1, push: 1, hinge: 1 }, readiness: { score: 80, color: 'green' }, mode: 'full' }); });
    room.program.dayIdx = 3; const r2 = E.weeklyReview(room, wk2, wk2);
    expect(r2.setAdj.acc === 0 && r2.setAdj.squat === 1 && r2.log.some(l => /to make room for the squat set/.test(l)), 'a main-lift set takes the accessory set back when that makes room', r2.log);
    const long = mk({ settings: { restPrimary: 60, restSecondary: 300, restAccessory: 90 }, program: { blockIdx: 0, week: 2, runCeil: { squat: 3, bench: 3, deadlift: 3 } } });
    const wk3 = wk.map((s, d) => { long.program.dayIdx = d; const b = E.buildSession(long, 'full'); b.exercises.forEach(e => e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; x.rpe = x.kind === 'warm' || !e.lift ? null : Math.max(5, (x.rpeTarget || 7) - 1.5); })); return Object.assign(b, { id: 'l' + d, ts: d + 1, mesoCount: 0, blockIdx: 0, dayIdx: d, skippedSlots: [], post: { difficulty: 1 }, soreness: { legs: 1, push: 1, hinge: 1 }, readiness: { score: 80, color: 'green' }, mode: 'full' }); });
    long.program.dayIdx = 3; long.program.week = 3; const dayD = (long.program.dayIdx = 3, E.estimateMinutes(E.buildSession(long, 'full'), true)); long.program.week = 2; const r3 = E.weeklyReview(long, wk3, wk3);
    expect(dayD > E.TUNE.sessionCapMin && r3.setAdj.deadlift === 1, 'a long day that a set does not lengthen does not block it', { dayD, adj: r3.setAdj }); }
  { const off = (sets, o, prog) => { const st = mk(); st.settings.autoCalibrate = false; Object.assign(st.program, { week: 2 }, prog || {}); const s = Object.assign(ses(sets), { readiness: { score: 70, color: 'green' }, ts: 5, mode: 'full' }, o || {}); return E.weeklyReview(st, [s], [s]); };
    expect(off(four(5.5), { post: { difficulty: 1 } }, { runCeil: { squat: 0, bench: 3, deadlift: 3 } }).loadAdj.squat === 0, 'calibration off: a bigger jump needs a score of 3, not 2');
    expect(off(four(10), { post: { difficulty: 4 } }).loadAdj.squat === -0.05, 'calibration off: a big cut takes 5% off the loads'); }
  expect(wr(four(9), {}, { setAdj: { squat: -2, bench: 0, deadlift: 0, acc: 0 } }).setAdj.squat === -2, 'cuts stop at -2 sets');
  expect(wr(four(7), {}, { flags: { squat: 1, bench: 0, deadlift: 0 } }).flags.squat === 0, 'a good week clears a flag');
  { const st = mk({ program: { blockIdx: 1, week: 2, dayIdx: 3, macroPos: 2 } }); const s = Object.assign(ses(four(7)), { blockIdx: 1, readiness: { score: 70, color: 'green' }, ts: 5, mode: 'full' }); expect(E.weeklyReview(st, [s], [s]).setAdj.acc === 0, 'accessory sets are added in Build only'); }
  expect(wr(four(9), {}, { setAdj: { squat: 0, bench: 0, deadlift: 0, acc: 1 } }).setAdj.acc === 0, 'a flagged lift takes the accessory set back');
  { const st = mk(); st.program.week = 2; st.program.readinessHist = Array.from({ length: 20 }, () => 70); const sc = [1, 2, 3].map(n => ({ exercises: [], skippedSlots: [], ts: n, week: 2, readiness: { score: 60, color: 'green' } })); E.weeklyReview(st, sc, sc);
    expect(st.program.readinessHist.length === 12, 'the readiness baseline keeps the last 12 check-ins', st.program.readinessHist.length);
    const w1 = mk(); w1.program.week = 1; E.weeklyReview(w1, sc, sc); expect(w1.program.readinessHist.length === 0, 'week 1 check-ins stay out of the baseline'); }
  { const st = mk(); st.program.week = 2; st.program.chronicSince = 10; const red = (n) => ({ exercises: [], skippedSlots: [], ts: n, week: 2, mode: 'full', readiness: { score: 30, color: 'red' } }); const r = E.weeklyReview(st, [red(12)], [red(4), red(6), red(8), red(12)]);
    expect(!r.reasons.some(x => /red check-ins this block/.test(x)), 'sessions before an inserted deload do not count toward chronic signals', r.reasons); }
  { const last = mk(); last.program.week = 4; last.program.flags = { squat: 2, bench: 2, deadlift: 0 }; last.lifts.squat.blockStartRM = 400; last.lifts.squat.oneRM = 370; const r = E.weeklyReview(last, [], []);
    expect(!r.suggestDeload && (r.volumeDial || 0) === 0 && last.program.blockClean === false, 'the last week never suggests a deload, one chronic signal leaves the dial, and the block is no longer clean', r); }
  { const st = mk(); st.program.week = 2; const two = [1, 2].map(n => ({ exercises: [], skippedSlots: [], ts: n, week: 2, readiness: { score: 30, color: 'yellow' } })); E.weeklyReview(st, two, two); expect(!st.program.readinessLowWeeks, 'two check-ins are too few to read readiness', st.program.readinessLowWeeks); }
  expect(wr(four(9), { mode: 'light' }).log.some(l => /^Squat: no overload session logged/.test(l)), 'a light session is not read as an overload');
  expect(wr([1, 2, 3, 4].map(() => T7(10, { manualW: true, actualW: 225 }))).log.some(l => /^Squat: holding \(no RPEs logged/.test(l)), 'sets typed lighter than planned say nothing about the plan\'s effort');
  { const st = mk(); st.program.dayIdx = 3; let n = 0; for (let d = 0; d < 4; d++) { st.program.dayIdx = d; for (const e of E.buildSession(st, 'full').exercises) if (e.lift === 'bench' && E.EX[e.ex].mult >= 0.8) n += work(e).length; } expect(E.weeklySets(st, 'bench') === n, 'the weekly count leaves out far variations (the overhead press)', { n, got: E.weeklySets(st, 'bench') }); }
  // mesoReview (calibration off), applyTM.
  { const off = () => { const s = mk(); s.settings.autoCalibrate = false; return s; }; const blk = (lift, sets) => [{ exercises: [{ ex: 'comp_' + lift, lift, role: 'primary', slotKey: lift + '_primary', sets }], skippedSlots: [], mode: 'full' }];
    expect(E.mesoReview(off(), blk('bench', [{ kind: 'work', done: true, w: 200, actualW: 200, reps: 5, actualReps: 5, rpe: null }]), false).oneRM.bench === 257.5, 'calibration off: a clean bench block adds 2.5 lb');
    const near = E.mesoReview(off(), blk('squat', [{ kind: 'work', done: true, w: 288, actualW: 288, reps: 5, actualReps: 5, rpe: 7 }]), false); const read = E.e1rm(288, 5, 7);
    expect(read >= 365 && read < 365 * 1.01 && near.oneRM.squat === 370, 'calibration off: sets reading under +1% are a clean block (+5), not an estimate', { read, got: near.oneRM.squat }); }
  { const st = mk(); E.applyTM(st, 'squat', 365); expect(st.lifts.squat.tm === 327.5, 'the Training Max is on the 2.5 lb grid (365 x 90% = 328.5: 327.5)', st.lifts.squat.tm); }
  // advanceDay, stallCheck, layoff, deload and easy weeks.
  const end = (o, l) => { const st = mk(o); st.learned = l || {}; const res = E.advanceDay(st); return { st, res }; };
  { const { st } = end({ program: { blockIdx: 0, week: 5, dayIdx: 3, macroPos: 0, flags: { squat: 2, bench: 0, deadlift: 0 }, setAdj: { squat: -1, bench: 3, deadlift: 0, acc: 0 }, runCeil: { squat: 3, bench: 3, deadlift: 3 } } }, { build: { squat: -1, bench: 3 } });
    expect(st.learned.build.squat === -1 && st.learned.build.bench === 3, 'learned set counts stay within -1..3', st.learned.build); }
  { const { st } = end({ program: { blockIdx: 0, week: 5, dayIdx: 3, macroPos: 1, variantSet: 'B' } }, { strength: { squat: 1 } }); expect(st.program.runCeil.squat === 2 && st.program.runCeil.bench === 1, 'a run may climb one step above what the last run reached', st.program.runCeil); }
  { const { st } = end({ program: { blockIdx: 1, week: 4, dayIdx: 3, macroPos: 3, macroRough: 1, blockClean: true }, settings: { includePeak: false } }); expect(st.program.special && st.program.special.weeksLeft === 1, 'one rough block is not a rough macro: one easy week', st.program.special);
    const r2 = end({ program: { blockIdx: 1, week: 4, dayIdx: 3, macroPos: 3, macroRough: 1, blockClean: false }, settings: { includePeak: false } }).st; expect(r2.program.special && r2.program.special.weeksLeft === 2, 'two rough blocks in a macro: two easy weeks', r2.program.special); }
  { const st = mk({ program: { blockIdx: 0, week: 5, dayIdx: 3 } }); st.lifts.squat.floorRM = 400; E.advanceDay(st); expect(st.lifts.squat.floorRM === 365, 'a block start moves the calibration floor to the max', st.lifts.squat.floorRM); }
  { const { st } = end({ settings: { includePeak: true }, program: { blockIdx: 2, week: 3, dayIdx: 3, macroPos: 4, runCeil: { squat: 0, bench: 0, deadlift: 0 } } }); expect(!st.learned.peak, 'the Peak block never learns set counts', st.learned); }
  { const { res } = end({ settings: { includePeak: true }, program: { blockIdx: 2, week: 3, dayIdx: 3, macroPos: 4, mesoCount: 9, stallMeso: 8 } }); expect(res.mesoDone && res.stall === undefined, 'the stall check runs once a macro, not at every block end', res); }
  { const st = mk(); expect(E.layoffAdjust(st, 6).length === 0 && E.layoffAdjust(mk(), 7).length === 1, 'a layoff starts at 7 days'); const s2 = mk(); s2.lifts.squat.est = 380; E.layoffAdjust(s2, 15); expect(s2.lifts.squat.est === null, 'a layoff restart clears the smoothed estimate'); }
  { const st = mk({ program: { week: 2, dayIdx: 2 } }); E.startDeloadNow(st); expect(st.program.special.type === 'deload' && st.program.special.resumeDayIdx === 2, 'an early deload resumes the interrupted day', st.program.special); }
  { const st = mk(); E.startActiveRest(st, 3); expect(st.program.special.weeksLeft === 3, 'an easy break can last more than a week', st.program.special); }
  // accessory typo guard: more than 20 lb and more than double.
  { const st = mk(); const r = E.accessoryProgress(st, { load: 'machine', repRange: [12, 15], prevW: 30, sets: [1, 2].map(() => ({ done: true, w: 65, reps: 12, actualReps: 15 })) }); expect(r && r.msg === 'kept', 'a jump of 35 lb to more than double is asked about', r); }
  // C1P6-09: week 1 says why an easy reading earns nothing without naming a deload (the program's first block has none before it).
  { const r = wr(four(5), { post: { difficulty: 1 } }, { week: 1 }); expect(r.log.some(l => /^Squat: holding \(felt easier, as expected in week 1, session rated easy, as expected in week 1/.test(l)) && !r.log.some(l => /deload/.test(l)), 'week 1: an easy reading and an easy rating are explained as week 1, not as after a deload', r.log); }
  // Audit 17 (C1P1): the guide's accessory and dial wording, held to the code. Accessories climb in Build only (one set
  // per run); the same good week in Strength holds them. A -1 dial takes one deadlift set in Build A (the RDL is not a
  // deadlift set) and two in Build B (the deficit pull is).
  { const g = (prog) => wr(four(6), { post: { difficulty: 1 } }, prog).setAdj.acc;
    expect(g({ blockIdx: 0 }) === 1 && g({ blockIdx: 1 }) === 0 && g({ blockIdx: 0, setAdj: { squat: 0, bench: 0, deadlift: 0, acc: 1 } }) === 1, 'accessory sets climb in Build only, one set per run', [g({ blockIdx: 0 }), g({ blockIdx: 1 })]); }
  { const dl = (v, dial) => E.weeklySets(mk({ program: { week: 3, variantSet: v, volumeDial: dial } }), 'deadlift');
    expect(dl('A', 0) - dl('A', -1) === 1 && dl('B', 0) - dl('B', -1) === 2, 'a -1 dial is one deadlift set a week in Build A, two in Build B', [dl('A', 0), dl('A', -1), dl('B', 0), dl('B', -1)]); }
  // The tuned tables are the owner's: any change to a value must be deliberate (decisions.md), so it fails here until this fingerprint is updated with it (last: Build's 6s for a pinned competition, paused or block-pull deadlift, secondaryByEx, on 2027-01-01 at the owner's request, test CY6; before it: TUNE.sustain.capByWeek, TUNE.fresh and the Strength deload's 50% / 85% on 2026-12-23, tests SUS2, SKIP and DELOAD; before it: TUNE.accessory and TUNE.calibrate.allowanceDeficit added on 2026-12-22, tests ACC and ALW; before it: TUNE.sustain and TUNE.ratio added on 2026-12-21 at the owner's request, the sustainable-sets rule and each variation's own ratio, tests SUS and RAT; before it: TUNE.energy and TUNE.review.stagger added on 2026-12-15 at the owner's request, the deficit, maintenance and surplus rules and the pace at which sets may be added, tests EB; before it, TUNE.deload.readinessVeryLow 40 -> 48, audit 17 C1P2-D01: a simulator win on fatigue at equal gain; before that, Peak's deloadA set like Build's, C1P1-D01, approved after audit 16).
  { const j = JSON.stringify({ RM: E.RM, BLOCKS: E.BLOCKS, MACRO: E.MACRO, REST: E.REST, TEST: E.TEST, TUNE: E.TUNE, CAPS: E.CAPS, CAPS_BY_BLOCK: E.CAPS_BY_BLOCK, ACC_CAP: E.ACC_CAP, DAYS: E.DAYS }); let h = 2166136261; for (let i = 0; i < j.length; i++) { h ^= j.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    expect(h.toString(16) === '7c17ef0a', 'the tuned tables (RM, BLOCKS, MACRO, REST, TEST, TUNE, caps, DAYS) are unchanged; a change approved by the owner updates this fingerprint', h.toString(16)); }
  // Audit 19 (C1P4-01): the exercise catalogue's load multipliers set every variation's load and decide which lifts calibration and the weekly review read (0.8 and over). The tables above do not hold them: a paused squat, deficit deadlift or RDL made 5-10% heavier passed every check.
  { const j = JSON.stringify(Object.keys(E.EX).map(k => [k, E.EX[k].mult == null ? null : E.EX[k].mult, E.EX[k].tm || null])); let h = 2166136261; for (let i = 0; i < j.length; i++) { h ^= j.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    expect(h.toString(16) === 'f4429073', 'the exercise catalogue (each exercise, its load multiplier and the lift it loads from) is unchanged; a deliberate change updates this fingerprint', h.toString(16)); }
}
// ---- Audit 16 (C1P3-D02, approved): the simulator's lens M fails a set outright, and the app's wiring answers it ----
// Lens M is lens B plus misses: a load that leaves no rep at all is a 0-rep set. Maxes typed 30% too high just before
// Strength week 3 make the opener singles fail; each missed opener, read as the app reads it (one rep at RPE 10, a
// miss), fires the fatigue stop. Lens B, same run, never fails a set.
{
  const sim = require(path.join(__dirname, '..', 'dev', 'sim', 'sim3.js'));
  const SE = globalThis.Engine;
  const high = { engine: path.join(__dirname, '..', 'src', 'engine.js'), weeks: 16, seed: 7, weekHook: (st, E2) => { if (!st._raised && E2.BLOCKS[st.program.blockIdx].id === 'strength' && st.program.week === 3 && !st.program.special) { st._raised = 1; /* at the first Strength week 3, whichever calendar week the run reaches it in */ for (const l of ['squat', 'bench', 'deadlift']) E2.applyTM(st, l, Math.round(st.lifts[l].oneRM * 1.3 / 5) * 5); } } };
  const tally = (r) => { const t = { missed: 0, singles: 0, zero: 0, stopped: 0 };
    for (const s of r.st.sessions) for (const e of s.exercises) { let miss = false; for (const x of e.sets) { if (!x.done) continue; if (x.actualReps === 0) t.zero++; if (x.kind === 'single') { t.singles++; if (x.actualReps === 0) { t.missed++; miss = true; } } } if (miss && e.autoStopped && e.autoCut > 0) t.stopped++; }
    return t; };
  const m = tally(sim.run(Object.assign(sim.lens.M('normal'), high))), b = tally(sim.run(Object.assign(sim.lens.B('normal'), high)));
  globalThis.Engine = SE;
  expect(m.singles >= 3 && m.missed >= 2, "lens M: opener singles over the lifter's capacity fail outright", m);
  expect(m.stopped === m.missed, 'lens M: every missed opener fires the fatigue stop and cuts the triples', m);
  expect(b.zero === 0 && b.singles === m.singles, 'lens B never fails a set outright, even over capacity', b);
  expect(JSON.stringify(sim.lens.M('fragile')) === JSON.stringify(Object.assign(sim.lens.B('fragile'), { fails: true })), 'lens M is lens B with misses, nothing else');
  // Audit 17 (C1P2-01): a declined deload suggestion is "Push on" in the app (deload-later sets pushOn, submitCheckin runs a
  // green day trimmed, afterSession clears it at the week's end). The simulator ran those weeks full, so a trial with
  // deloadDecline measured a week the app never runs.
  const dr = sim.run(Object.assign(sim.lens.B('fragile'), { weeks: 36, seed: 1, deloadDecline: 1 }));
  globalThis.Engine = SE;
  const pushed = dr.st.sessions.filter(s => s.readiness && s.readiness.color === 'green' && s.mode === 'trim').length;
  expect(pushed > 0, 'simulator: a declined deload runs green days trimmed, as the app does', pushed);
}
// ---- Audit 17 (C1P3): rules a mutation run showed no check could fail (152 mutants of engine lines 366-1253, seed 11) ----
{
  const mk = (o) => E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true }, o || {}));
  const W = (w, reps, rpe, more) => Object.assign({ kind: 'work', done: true, w, reps, rpe, rpeTarget: 7 }, more || {});
  const sq = (sets, more) => Object.assign({ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets }], skippedSlots: [], post: { difficulty: 2 }, date: '2026-05-04', ts: 5, week: 2, blockIdx: 0, mesoCount: 0, mode: 'full', readiness: { score: 70, color: 'green' } }, more || {});
  const nWork = (e) => e.sets.filter(x => x.kind === 'work').length;
  // Block end: a lift flagged twice learns one set under the lower of where it started and ended.
  { const st = mk(); Object.assign(st.program, { blockIdx: 0, week: 5, dayIdx: 3 }); st.learned = { build: { squat: 0 } }; st.program.setAdj.squat = 1; st.program.flags.squat = 2; E.advanceDay(st);
    expect(st.learned.build.squat === -1, 'flagged twice: learned sets step down from the lower of start and end', st.learned);
    const c = mk(); Object.assign(c.program, { blockIdx: 0, week: 5, dayIdx: 3, runCeil: { squat: 2, bench: 2, deadlift: 2 } }); c.learned = { build: { squat: 0 } }; c.program.setAdj.squat = 1; E.advanceDay(c);
    expect(c.learned.build.squat === 0, 'a clean run that stopped under its ceiling learns nothing', c.learned); }
  // A rough block counts once toward a rough macro.
  { const st = mk(); Object.assign(st.program, { blockIdx: 0, week: 5, dayIdx: 3, blockClean: false }); E.advanceDay(st); expect(st.program.macroRough === 1, 'one rough block counts once', st.program.macroRough); }
  // The stall check runs at the end of a macro only: not after Build A, but after Strength B when the Peak is off.
  { const st = mk(); Object.assign(st.program, { blockIdx: 0, week: 5, dayIdx: 3, macroPos: 0 }); st.lifts.squat.macroEst = 100; E.advanceDay(st);
    expect(st.lifts.squat.macroEst === 100, 'no stall check after the first Build block', st.lifts.squat.macroEst);
    const e = mk(); Object.assign(e.program, { blockIdx: 1, week: 4, dayIdx: 3, macroPos: 3, variantSet: 'B' }); e.lifts.squat.macroEst = 100; e.lifts.squat.est = 365; E.advanceDay(e);
    expect(e.lifts.squat.macroEst === 365, 'the stall check runs after the last Strength block when the Peak is off', e.lifts.squat.macroEst); }
  // Stall on a flagged lift: one set fewer than it had, not straight to -1.
  { const st = mk(); st.learned = { build: { bench: 1 }, strength: { bench: 1 } }; Object.assign(st.lifts.bench, { macroEst: 255, est: 256, rated: 10, stallRun: 1, macroWasFlagged: true }); E.stallCheck(st);
    expect(st.learned.build.bench === 0 && st.learned.strength.bench === 0, 'a flagged stall takes one set off what was learned', st.learned); }
  // An easy week: a 2-week one lasts 8 sessions.
  { const st = mk(); E.startActiveRest(st, 2); for (let i = 0; i < 4; i++) E.advanceDay(st); const mid = st.program.special && st.program.special.weeksLeft; for (let i = 0; i < 4; i++) E.advanceDay(st);
    expect(mid === 1 && !st.program.special, 'a 2-week easy week lasts two weeks', { mid, sp: st.program.special }); }
  // A good week (score 1, no set added) clears one flag, not two.
  { const st = mk(); st.program.week = 2; st.program.flags.squat = 2; const wk = [sq([1, 2, 3].map(() => W(265, 8, 7)))]; const r = E.weeklyReview(st, wk, wk);
    expect(r.flags.squat === 1, 'on target clears one flag step', { flags: r.flags, log: r.log }); }
  // A set typed lighter by hand is left out of the effort read (it was not the planned set).
  { const st = mk(); st.program.week = 2; const wk = [sq([1, 2, 3].map(() => W(265, 8, 10, { actualW: 235, manualW: true, actualReps: 8 })))]; const r = E.weeklyReview(st, wk, wk);
    expect(r.setAdj.squat === 0 && r.flags.squat === 0, 'hand-lightened sets do not read as overshoot', r.log);
    const c = mk(); c.program.week = 2; const wc = [sq([1, 2, 3].map(() => W(265, 8, 10, { actualW: 235, actualReps: 8 })))]; expect(E.weeklyReview(c, wc, wc).setAdj.squat === -1, 'sets the in-session correction lightened still read', null); }
  // The cut line counts next week, not the week after.
  { const st = mk(); st.program.week = 1; const was = E.weeklySetsWith(st, 'squat', { setAdj: 0, week: 2 }); const wk = [sq([1, 2, 3].map(() => W(265, 8, null, { actualReps: 5 })), { week: 1 })]; const r = E.weeklyReview(st, wk, wk);
    expect(r.log.some(l => l.startsWith(`Squat: ${was} -> `)), 'the cut line starts from next week\'s count', { was, log: r.log }); }
  // Readiness exactly at readinessAbs (50) is not low.
  { const st = mk(); st.program.week = 3; const wk = [1, 2, 3, 4].map(i => ({ id: 'q' + i, readiness: { score: 50, color: 'green' }, post: { difficulty: 2 }, exercises: [], skippedSlots: [], week: 3, mesoCount: 0, blockIdx: 0 })); E.weeklyReview(st, wk, wk);
    expect(st.program.readinessLowWeeks === 0, 'a week averaging exactly 50 is not a low week', st.program.readinessLowWeeks); }
  // weeklySetsWith honours a hypothetical earlier week.
  { const st = mk(); st.program.week = 3; const h = E.weeklySetsWith(st, 'squat', { week: 1 }); st.program.week = 1; expect(h === E.weeklySets(st, 'squat'), 'weeklySetsWith counts the week it is asked for', h); }
  // Deload weeks ignore earned sets and load adjustments.
  { const st = mk(); Object.assign(st.program, { blockIdx: 0, week: 5, dayIdx: 0 }); const a = E.buildSession(st, 'full').exercises[0]; st.program.setAdj.squat = 2; st.program.loadAdj.squat = 0.05; const b = E.buildSession(st, 'full').exercises[0];
    expect(nWork(a) === nWork(b) && a.sets.find(x => x.kind === 'work').w === b.sets.find(x => x.kind === 'work').w, 'a deload ignores earned sets and load adjustments', { a: nWork(a), b: nWork(b) }); }
  // A light Strength day keeps 70% of the sets (4 -> 3), not the 2-set minimum.
  { const st = mk(); Object.assign(st.program, { blockIdx: 1, week: 1, dayIdx: 0 }); expect(nWork(E.buildSession(st, 'light').exercises[0]) === 3, 'light Strength primary: 3 of 4 sets', nWork(E.buildSession(st, 'light').exercises[0])); }
  // Reps follow the scheme whenever the plates land within 10% of the plan (and the scheme's reps do not read RPE 9.5+ there: audit 19, C1P1-D01).
  { let bad = null; const susKeep = Object.assign({}, E.TUNE.sustain); Object.assign(E.TUNE.sustain, { cap: 99, capDeficit: 99, capByWeek: {} }); /* the plate rule alone: the sustainable-sets rule (SUS, below) is switched off here */ 
    for (const rm of [135, 185, 225, 300, 365, 425, 500, 600]) { const st = mk({ lifts: { squat: { oneRM: rm }, bench: { oneRM: rm * 0.7 }, deadlift: { oneRM: rm * 1.15 } } });
      for (const bi of [0, 1]) { const B = E.BLOCKS[bi]; for (let wk = 1; wk <= B.weeks; wk++) for (let d = 0; d < 4; d++) { Object.assign(st.program, { blockIdx: bi, week: wk, dayIdx: d });
        for (const e of E.buildSession(st, 'full').exercises) { if (!e.lift || e.pctTM == null) continue; const role = e.role === 'accessory' ? 'secondary' : e.role;
          const sch = (role === 'primary' && B.primaryByLift && B.primaryByLift[e.lift]) ? B.primaryByLift[e.lift][wk - 1] : (role === 'secondary' && B.secondaryByEx && B.secondaryByEx[e.ex]) ? B.secondaryByEx[e.ex][wk - 1] : B[role][wk - 1];
          const intended = st.lifts[e.lift].tm * E.EX[e.ex].mult * e.pctTM;
          for (const x of e.sets) if (x.kind === 'work' && x.w <= intended * 1.1 && x.reps !== sch.reps && E.plannedRPE(x.w / (st.lifts[e.lift].oneRM * E.EX[e.ex].mult), sch.reps) < 9.5) bad = bad || { rm, bi, wk, d, ex: e.ex, w: x.w, reps: x.reps, want: sch.reps }; } } } }
    expect(!bad, 'reps follow the scheme when the load is on plan', bad); Object.assign(E.TUNE.sustain, susKeep); }
  // Test week without warm-up sets still has its 80% line.
  { const st = mk({ settings: { includePeak: true, warmupSets: false } }); Object.assign(st.program, { blockIdx: 2, week: 3, dayIdx: 0 }); expect(E.buildSession(st, 'full').exercises[0].sets.some(x => x.kind === 'warm' && x.pct === 0.8), 'the 80% test line stays without warm-ups', null); }
  // Warm-up ramps, pinned (45 lb bar, 5 lb steps).
  for (const [t, r, want] of [[115, 'primary', '[[45,10],[60,5],[80,3],[100,1]]'], [115, 'secondary', '[[45,8],[70,4],[90,2]]'], [200, 'primary', '[[45,10],[80,8],[110,5],[140,3],[165,2],[180,1]]'], [200, 'secondary', '[[45,8],[100,5],[140,3],[170,1]]'], [315, 'primary', '[[45,10],[125,5],[175,3],[220,2],[250,1],[285,1]]'], [455, 'primary', '[[45,10],[135,5],[205,5],[275,3],[330,2],[375,1],[410,1]]']])
    expect(JSON.stringify(E.warmups(t, 45, 5, r).map(x => [x.w, x.reps])) === want, 'warm-up ramp ' + t + ' ' + r, E.warmups(t, 45, 5, r));
  // In-session: a non-first set at RPE 7.5 counts in full; the floor steps down from a set loaded at the floor rounded to the plates.
  expect(E.liftCorrection([{ w: 200, reps: 5, rpe: 7.5, first: false }], 200, 5, 7.5).conf === 1, 'a later set at RPE 7.5 counts in full', null);
  { const r = E.liftCorrection([{ w: 200, reps: 3, rpe: 10, first: true, missed: true }, { w: 152.5, reps: 4, rpe: 10, missed: true }], 200, 8, 8, { down: 0.75, up: 1.025, inc: 5 });
    expect(r && r.w < 149, 'a hard set at the floor rounded up to the plates still steps the floor down', r); }
  // Calibration: typo guards, test sessions, and a rise that only goes as far as the estimate.
  { const s = sq([W(300, 5, 9, { actualW: 195 })]); expect(E.sessionEstimate(s, 'squat', 365) != null, 'a set at 65% of the plan is read, not called a typo', null);
    const t = sq([W(300, 5, 9, { actualReps: 14 })]); expect(E.sessionEstimate(t, 'squat', 365) == null, 'nine reps over the plan is a typo', null); }
  const rise = (more) => { const st = mk({ lifts: { squat: { oneRM: 400 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } } }); st.lifts.squat.est = 409; const s = sq([1, 2, 3, 4].map(() => W(331.25, 5, 8, { rpeTarget: 8 })), Object.assign({ blockIdx: 1, week: 1, mesoCount: 3 }, more || {})); const log = E.calibrate(st, s); return { rm: st.lifts.squat.oneRM, log }; };
  { const r = rise(); expect(r.rm === 407.5, 'a rise goes to the estimate (408.7 -> 407.5), not to the 2.5% cap', r); }
  { const r = rise({ isTest: true }); expect(r.rm === 400 && r.log.length === 0, 'test-week sessions are never calibrated', r); }
  { const st = mk({ lifts: { squat: { oneRM: 400 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } } }); st.lifts.squat.est = 409; const s = sq([1, 2, 3, 4].map(() => W(331.25, 5, 8, { rpeTarget: 8 })), { blockIdx: 1, week: 1, mesoCount: 3 });
    s.exercises.push({ ex: 'comp_bench', lift: 'bench', role: 'secondary', slotKey: 'bench_secondary', sets: [W(200, 8, null, { actualReps: 4 })] }); E.calibrate(st, s);
    expect(st.lifts.squat.oneRM === 407.5, 'a bench miss does not block a squat rise', st.lifts.squat.oneRM); }
  { const st = mk({ lifts: { squat: { oneRM: 400 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } } }); st.lifts.squat.est = 409; const s = sq([{ kind: 'warm', done: true, w: 135, reps: 5, actualReps: 3 }].concat([1, 2, 3, 4].map(() => W(331.25, 5, 8, { rpeTarget: 8 }))), { blockIdx: 1, week: 1, mesoCount: 3 }); E.calibrate(st, s);
    expect(st.lifts.squat.oneRM === 407.5, 'a short warm-up is not a miss', st.lifts.squat.oneRM); }
  // Calibration off, block end: a skipped session and a 25-rep typo do not stop the clean-block bump.
  { const st = mk({ settings: { autoCalibrate: false } }); const ok = sq([W(265, 8, 6)]);
    const skipped = sq([{ kind: 'work', done: false, w: 265, reps: 8 }], { skipped: true });
    expect(E.mesoReview(st, [ok, skipped], false).oneRM.squat === 370, 'a skipped session does not spoil a clean block', E.mesoReview(st, [ok, skipped], false));
    expect(E.mesoReview(st, [sq([W(265, 25, 8, { reps: 8, actualReps: 25 })])], false).oneRM.squat === 370, 'a 25-rep typo is not read as a max', null); }
  // Layoff wording.
  { const st = mk(); expect(/the coming week runs/.test(E.layoffAdjust(st, 10).join(' ')), 'a layoff at the start of a week says the coming week', null);
    expect(/2\.5% lower and the first week 2\.5% lighter/.test(E.layoffAdjust(mk(), 16).join(' ')), 'the 14-20 day layoff says 2.5% and 2.5%', null); }
}
// ---- Audit 17 (C2P1): readiness rules a mutation probe showed no check could fail (cycle-2-p1.md) ----
// The This week card (app.js readinessHint) tells the lifter what the review will do, so these rules are pinned too.
{
  const mk = () => E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  const ck = (n, score, week) => Array.from({ length: n }, (_, i) => ({ id: 'k' + i, exercises: [], skippedSlots: [], ts: i + 1, week, mesoCount: 0, blockIdx: 0, mode: 'full', post: { difficulty: 2 }, readiness: { score, color: 'yellow' } }));
  const rv = (week, wk, setup) => { const st = mk(); st.program.week = week; if (setup) setup(st); const r = E.weeklyReview(st, wk, wk); return { r, P: st.program }; };
  // Under readinessVeryLow in week 1 counts as a low week but asks for nothing: readiness signals start at chronicFromWeek.
  { const w1 = rv(1, ck(3, 35, 1)), w2 = rv(2, ck(3, 35, 2));
    expect(!w1.r.suggestDeload && !w1.r.reasons.length && w1.P.readinessLowWeeks === 1, 'week 1, three check-ins at 35: counted as a low week, no deload asked', { reasons: w1.r.reasons, lw: w1.P.readinessLowWeeks });
    expect(w2.r.suggestDeload && w2.r.reasons.some(x => /^readiness has sat at 35 for 1 week$/.test(x)), 'week 2, the same week asks for a deload', w2.r.reasons); }
  // A block start clears the low-week count: a low last week of one block is not half of the next block's two weeks.
  { const st = mk(); Object.assign(st.program, { blockIdx: 0, week: 5, dayIdx: 3, readinessLowWeeks: 1 }); E.advanceDay(st);
    expect(st.program.week === 1 && st.program.mesoCount === 1 && st.program.readinessLowWeeks === 0, 'a block start clears readinessLowWeeks', { week: st.program.week, meso: st.program.mesoCount, lw: st.program.readinessLowWeeks }); }
  // The lifter's baseline needs 4 check-ins; with one, a drop against it is worded against the usual score.
  { const three = rv(2, ck(3, 60, 2)).P, four = rv(2, ck(4, 60, 2)).P;
    expect(three.readinessBase == null && four.readinessBase === 60, 'the readiness baseline needs 4 check-ins outside week 1', { three: three.readinessBase, four: four.readinessBase }); }
  { const { r } = rv(2, ck(3, 40, 2), st => { st.program.readinessHist = Array.from({ length: 12 }, () => 75); });
    expect(r.reasons.includes('readiness 40 against your usual 66'), 'a drop under readinessLow and 15 under the baseline names the usual score (9 x 75 + 3 x 40 over 12 = 66)', r.reasons); }
}
// ---- Audit 18 (C1P3): session-side rules a mutation run showed no check could fail (174 mutants of engine lines 60-1256, seed-free) ----
{
  const mk = (o) => E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true }, o || {}));
  const at = (st, b, wk, d, more) => { Object.assign(st.program, { blockIdx: b, week: wk, dayIdx: d }, more || {}); return st; };
  const slot = (s, key) => s.exercises.find(e => e.slotKey === key);
  const work = (e) => e.sets.filter(x => x.kind === 'work');
  const PL = [45, 35, 25, 10, 5, 2.5];
  // Plates: the fewest-plates search lists the largest first, and a load it cannot make takes the closest one under it.
  { const r = E.plateLoad(145, 45, [45, 35, 15]); expect(r.exact && r.plates.join() === '35,15', 'plates from the fewest-plates search come largest first', r);
    const n = E.plateLoad(189, 45, [45, 35]); expect(!n.exact && n.short === 2 && n.plates.join() === '35,35', 'a load the plates cannot make takes the closest one under it, not the greedy pick', n); }
  // The correction's load never passes the cap it is given (1.0 on a light day and in the Peak).
  { const st = mk(); expect(E.correctedLoad(st, 330, 300, 1.0) === 300 && E.correctedLoad(st, 330, 300, 1.025) === 305, 'the corrected load stays under the cap passed in', [E.correctedLoad(st, 330, 300, 1.0), E.correctedLoad(st, 330, 300, 1.025)]); }
  // The warm single before an opener: only when the jump is over 10%, and only when it lands more than 5 lb over the last warm-up.
  { expect(E.openerWarm(100, 80, 45, 5, PL) === 90 && E.openerWarm(100, 86, 45, 5, PL) === null && E.openerWarm(100, 92, 45, 5, PL) === null, 'opener warm single: 90 after 80, none after 86 or 92', [E.openerWarm(100, 80, 45, 5, PL), E.openerWarm(100, 86, 45, 5, PL)]); }
  // Deload halves: days A and B are the first half.
  for (const d of [0, 1, 2, 3]) { const s = E.buildSession(at(mk(), 0, 5, d), 'full'); expect(s.isDeload && s.notes.some(n => n.includes(d < 2 ? 'first half' : 'second half')), 'deload days A and B are the first half, C and D the second', { d, notes: s.notes }); }
  // An early deload in week 1 lightens week 1's scheme, not the block's last week.
  { const st = at(mk(), 0, 1, 0); E.startDeloadNow(st); const e = slot(E.buildSession(st, 'full'), 'squat_primary');
    expect(Math.abs(e.pctTM - E.BLOCKS[0].primary[0].pct * E.BLOCKS[0].deloadA.int) < 1e-9, 'an early deload in week 1 lightens week 1', e.pctTM); }
  // Rest times: heavy blocks add 60 s on the main lift; an easy week inside one does not.
  { const h = mk(); const heavy = slot(E.buildSession(at(h, 1, 1, 0), 'full'), 'squat_primary'); expect(heavy.rest === h.settings.restPrimary + 60, 'Strength: +60 s on the main lift', heavy.rest);
    const st = at(mk(), 1, 1, 0); E.startActiveRest(st, 1); const e = E.buildSession(st, 'full').exercises.find(x => x.role === 'primary'); expect(e.rest === st.settings.restPrimary, 'an easy week rests the plain time', e.rest); }
  // Test week: the open single aims at RPE 9, then the back-off sets as written.
  { const st = at(mk({ settings: { includePeak: true } }), 2, 3, 0); const s = E.buildSession(st, 'full'); const e = slot(s, 'squat_primary'), open = e.sets.find(x => x.open);
    expect(s.isTest && work(e).length === E.TEST.backoff.sets && open && open.kind === 'test' && open.rpeTarget === 9 && open.w == null, 'test week: an open single at RPE 9 and the written back-off sets', { n: work(e).length, open }); }
  // Day factors: a light day runs the block's light intensity; a load adjustment adds to the week's percentage before the trim.
  for (const b of [0, 1]) { const e = slot(E.buildSession(at(mk(), b, 1, 0), 'light'), 'squat_primary'); expect(Math.abs(e.pctTM - E.BLOCKS[b].primary[0].pct * E.BLOCKS[b].light.int) < 1e-9, 'a light day runs the light intensity', { b, pct: e.pctTM }); }
  { const st = at(mk(), 0, 2, 0); st.program.loadAdj.squat = 0.025; const e = slot(E.buildSession(st, 'trim'), 'squat_primary');
    expect(Math.abs(e.pctTM - (E.BLOCKS[0].primary[1].pct + 0.025) * E.TUNE.trim.load) < 1e-9, 'a load adjustment adds to the week percentage, then the trim', e.pctTM); }
  // Earned sets never reach the Peak; a 2-set scheme on a light day may run 1 set.
  { const st = at(mk({ settings: { includePeak: true } }), 2, 1, 0); st.program.setAdj.squat = 2; expect(work(slot(E.buildSession(st, 'full'), 'squat_primary')).length === E.BLOCKS[2].primary[0].sets, 'earned sets never reach the Peak', null); }
  { const e = slot(E.buildSession(at(mk(), 1, 1, 0), 'light'), 'bench_secondary'); expect(work(e).length === 1, 'a 2-set scheme on a light day runs 1 set (only 3+ keep 2)', work(e).length); }
  // The empty bar over a light lifter's plan: reps drop to the least that keeps the planned effort, never under 3.
  { let n = 0; const susKeep = Object.assign({}, E.TUNE.sustain); Object.assign(E.TUNE.sustain, { cap: 99, capDeficit: 99, capByWeek: {} }); /* the plate rule alone: the sustainable-sets rule (SUS, below) is switched off here */ 
    for (const brm of [50, 55, 60, 65, 70, 80, 90]) for (let b = 0; b < 2; b++) for (let wk = 1; wk <= E.BLOCKS[b].weeks; wk++) for (let d = 0; d < 4; d++) {
      const st = at(mk({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: brm }, deadlift: { oneRM: 425 } } }), b, wk, d);
      for (const e of E.buildSession(st, 'full').exercises) { if (e.lift !== 'bench' || e.pctTM == null) continue;
        const w0 = work(e)[0]; if (!w0) continue; const base = (e.role === 'primary' ? E.BLOCKS[b].primary : E.BLOCKS[b].secondary)[wk - 1].reps; if (w0.reps === base) continue; n++;
        const mult = E.EX[e.ex].mult, oneRM = brm * mult, intended = st.lifts.bench.tm * mult * e.pctTM, want = Math.max(8, E.plannedRPE(Math.min(1, intended / oneRM), base));
        expect(w0.reps >= 3 && (w0.reps === 3 || E.plannedRPE(w0.w / oneRM, w0.reps) <= want) && E.plannedRPE(w0.w / oneRM, w0.reps + 1) > want, 'empty bar: the fewest reps cut that keeps the planned effort, never under 3', { brm, b, wk, d, ex: e.ex, reps: w0.reps, want }); } }
    expect(n > 20, 'empty-bar lines were found', n); Object.assign(E.TUNE.sustain, susKeep); }
  // A trimmed day trims the opener single too.
  { const st = at(mk(), 1, 3, 0); const op = slot(E.buildSession(st, 'trim'), 'squat_primary').sets.find(x => x.kind === 'single');
    const exp = E.barRound(st.lifts.squat.tm * E.BLOCKS[1].primary[2].opener.pct * E.TUNE.trim.load, st.settings.barWeight, st.settings.increment, st.settings.plates);
    expect(op && op.w === exp, 'a trimmed day trims the opener', { op, exp }); }
  // Accessories: an earned set is a full-day set; a positive dial adds barbell sets only; dumbbells drop on their own step; bodyweight needs no weight.
  { const st = at(mk(), 0, 2, 0); st.program.setAdj.acc = 1; const a = (m) => work(slot(E.buildSession(st, m), 'hamstrings')).length, base = E.BLOCKS[0].accessory[1].sets;
    expect(a('full') === base + 1 && a('trim') === base && a('light') === Math.round(base * E.BLOCKS[0].light.vol), 'an earned accessory set is a full-day set only', [a('full'), a('trim'), a('light')]);
    const p = at(mk(), 0, 2, 0); p.program.volumeDial = 1; expect(work(slot(E.buildSession(p, 'full'), 'hamstrings')).length === base, 'a positive dial adds barbell sets only', null); }
  { const st = at(mk({ settings: { dbIncrement: 2.5 } }), 1, 1, 1); st.acc = { db_curl: { weight: 35 } }; const e = slot(E.buildSession(st, 'light'), 'biceps');
    expect(e && e.load === 'db' && work(e)[0].w === 22.5, 'a light day drops a dumbbell on the dumbbell step (35 x 0.7 -> 22.5)', e && work(e)[0].w);
    expect(slot(E.buildSession(mk(), 'full'), 'abs').needsWeight === false, 'a bodyweight exercise asks for no weight', null);
    expect(E.accessoryProgress(mk(), { load: 'bw', repRange: [10, 13], sets: [{ kind: 'work', done: true, w: 20, reps: 10, actualReps: 13 }] }) === null, 'bodyweight work never progresses by weight', null); }
  // Minutes: 8 to set up, each set its rest plus 0.75, each warm-up 1.1 plus 0.5; without warm-ups 5 / 3 / 1 by role.
  { const sets = (n) => Array.from({ length: n }, () => ({ kind: 'work' })), warm = (n) => Array.from({ length: n }, () => ({ kind: 'warm' }));
    const sess = { exercises: [{ role: 'primary', rest: 180, sets: sets(3) }, { role: 'secondary', rest: 120, sets: sets(3) }, { role: 'accessory', rest: 90, sets: sets(2) }, { role: 'accessory', rest: 90, optional: true, sets: sets(2) }] };
    expect(E.estimateMinutes(sess) === 47 && E.estimateMinutes(sess, true) === 41, 'minutes without warm-ups: 47, 41 required', [E.estimateMinutes(sess), E.estimateMinutes(sess, true)]);
    const w = { exercises: [{ role: 'primary', rest: 180, sets: warm(4).concat(sets(3)) }] }; expect(E.estimateMinutes(w) === 24, 'minutes with 4 warm-ups: 8 + 11.25 + 4.4 + 0.5', E.estimateMinutes(w)); }
  // Warm-up ramps: 85 gets two steps, 150 the 3x-bar ramp, and no step lands within 10 lb of the work weight.
  { expect(JSON.stringify(E.warmups(85, 45, 5, 'primary', PL)) === '[{"w":45,"reps":10},{"w":60,"reps":3},{"w":70,"reps":1}]', 'warm-ups to 85', E.warmups(85, 45, 5, 'primary', PL));
    expect(E.warmups(150, 45, 5, 'primary', PL).map(x => x.reps).join() === '10,8,5,3,2,1', 'warm-ups to 150 (3x the bar)', E.warmups(150, 45, 5, 'primary', PL));
    let bad = 0; for (const bar of [15, 20, 35, 45]) for (const inc of [1.25, 2.5, 5]) for (let t = bar; t <= 700; t += 1.25) for (const role of ['primary', 'secondary', 'lead']) for (const s of E.warmups(t, bar, inc, role, null).slice(1)) if (s.w > t - 10) bad++;
    expect(bad === 0, 'no warm-up step within 10 lb of the work weight', bad); }
  // In-session correction edges.
  { const C = { down: 0.85, up: 1.025, inc: 5 };
    expect(E.liftCorrection([{ w: 100, reps: 25, rpe: 8 }], 300, 5, 7) === null, 'a set logged over 20 reps is a typo, not evidence', null);
    const lo = E.liftCorrection([{ w: 250, reps: 5, rpe: 5 }], 300, 5, 7); expect(lo && Math.abs(lo.conf - E.TUNE.correction.lowRpeWeight) < 1e-9, 'a set under RPE 6 counts lowRpeWeight', lo && lo.conf);
    const f = E.liftCorrection([{ w: 255, reps: 5, rpe: 10, first: true }], 300, 5, 7, C); expect(f.w === 255 && f.hitFloor && f.why === 'floor', 'a hard first set at the floor does not lower it', f);
    const m = E.liftCorrection([{ w: 270, reps: 3, rpe: 9, first: true }, { w: 255, reps: 2, rpe: 9, missed: true, planned: 3 }], 300, 3, 9, C); expect(m.w < 255 && !m.hitFloor && m.why === 'miss', 'a miss at the floor lowers it a step (RPE-9 target)', m);
    const o = E.liftCorrection([{ w: 300, reps: 5, rpe: 7, first: true }, { w: 290, reps: 5, rpe: 8 }], 300, 5, 6, C); expect(!o.stop, 'two over target but under RPE 8.5 is not a fatigue stop', o);
    const one = E.liftCorrection([{ w: 280, reps: 5, rpe: 9.5 }], 300, 5, 7, C); expect(!one.stop, 'one rated set alone is not an over stop (nothing was corrected yet)', one);
    const both = E.liftCorrection([{ w: 300, reps: 5, rpe: 7, first: true }, { w: 280, reps: 3, rpe: 10, missed: true, planned: 5 }], 300, 5, 7, C); expect(both.stop && both.why === 'miss', 'a miss that is also over target is named a miss', both);
    let bad = 0; for (let i = 0; i < 3000; i++) { const pw = 100 + Math.floor(rnd() * 80) * 5, ev = [{ w: pw * (0.8 + rnd() * 0.3), reps: 1 + Math.floor(rnd() * 8), rpe: 6 + Math.floor(rnd() * 9) / 2, first: true }]; const r = E.liftCorrection(ev, pw, 5, 7, C); if (!r) continue;
      if (r.hitFloor !== (pw + (r.ideal - pw) * r.conf < pw * 0.85 - 1e-9)) bad++; }
    expect(bad === 0, 'the floor fires exactly when the reading is under it', bad); }
  // Week and block ends.
  { const st = at(mk(), 0, 2, 3, { layoffPct: -0.05 }); E.advanceDay(st); expect(st.program.layoffPct === 0 && st.program.week === 3, 'the layoff cut lasts one week', st.program.layoffPct);
    const f = at(mk(), 0, 5, 3); f.program.flags.squat = 1; E.advanceDay(f); expect(!f.lifts.squat.macroWasFlagged, 'one flag does not mark the macro flagged', f.lifts.squat);
    const l = at(mk(), 0, 5, 3); l.learned = { build: { squat: 1 } }; l.program.setAdj.squat = 0; l.program.flags.squat = 2; E.advanceDay(l); expect(l.learned.build.squat === -1, 'flagged twice: one under the lower of start (1) and end (0)', l.learned);
    const c = at(mk(), 0, 5, 3, { blockClean: false, runCeil: { squat: 1, bench: 1, deadlift: 1 } }); c.program.setAdj.squat = 1; E.advanceDay(c); expect(!(c.learned.build.squat > 0) && c.program.blockClean === true, 'a rough run learns nothing, and the next block starts clean', { l: c.learned, clean: c.program.blockClean });
    const k = at(mk(), 0, 5, 3, { chronicSince: 5 }); E.advanceDay(k); expect(k.program.chronicSince === 0, 'a new block starts a new fatigue window', k.program.chronicSince);
    const p = at(mk({ settings: { includePeak: true }, learned: { peak: { squat: 2 } } }), 1, 4, 3, { macroPos: 3 }); E.advanceDay(p); expect(E.BLOCKS[p.program.blockIdx].test && p.program.setAdj.squat === 0, 'the Peak starts at its written sets whatever is stored', p.program.setAdj); }
  // Layoffs.
  { const m = mk(); m.lifts.squat.oneRM = 47.5; E.layoffAdjust(m, 50); expect(m.lifts.squat.oneRM === 45, 'a layoff cut never takes a max under the bar', m.lifts.squat.oneRM);
    const r = at(mk(), 0, 2, 1); E.startActiveRest(r, 1); E.layoffAdjust(r, 10); expect(r.program.special && r.program.special.type === 'rest', 'a short gap inside an easy week keeps that week', r.program.special);
    const g = at(mk(), 1, 2, 0, { macroPos: 3 }); E.layoffAdjust(g, 45); expect(g.program.macroPos === 0 && g.program.blockIdx === 0, '42+ days: back to the first Build of the macro', g.program);
    const h = at(mk(), 0, 3, 0, { runCeil: { squat: 3, bench: 3, deadlift: 3 } }); h.learned = { build: { squat: 1 } }; Object.assign(h.lifts.squat, { macroEst: 300, stallRun: 1 }); E.layoffAdjust(h, 15);
    expect(h.program.runCeil.squat === 2 && h.program.runCeil.bench === 1 && h.lifts.squat.macroEst == null && h.lifts.squat.stallRun === 0, '14+ days: the run ceiling and the stall baseline start again', { rc: h.program.runCeil, L: h.lifts.squat }); }
  // Deload now: refused inside an easy week or the block's own deload; in the Peak it is a one-week easy week.
  { const r = at(mk(), 0, 2, 1); E.startActiveRest(r, 1); expect(E.startDeloadNow(r) === false && r.program.special.type === 'rest', 'no deload over an easy week', r.program.special);
    const d = at(mk(), 0, 5, 1); expect(E.startDeloadNow(d) === false && d.program.week === 5 && !d.program.special, 'no deload inside the block deload', d.program);
    const p = at(mk({ settings: { includePeak: true } }), 2, 1, 1); expect(E.startDeloadNow(p) === true && p.program.special.type === 'rest' && p.program.special.weeksLeft === 1, 'a deload in the Peak is one easy week', p.program.special);
    expect(E.positionLabel(at(mk(), 0, 5, 0)).label === 'Deload', 'the block deload is labelled Deload', null); }
}
// ---- Audit 19 (C1P1): session-side fixes and changes (readiness rounding, near-failure rounding, rest on easy days) ----
{
  const mk = (o) => E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true }, o || {}));
  const at = (st, b, wk, d, more) => { Object.assign(st.program, { blockIdx: b, week: wk, dayIdx: d }, more || {}); return st; };
  const slot = (s, key) => s.exercises.find(e => e.slotKey === key);
  const work = (e) => e.sets.filter(x => x.kind === 'work');
  // C1P1-01: a score of exactly x.5 rounds up from every answer set (57.5 read 57 from 12 of them, 58 from the rest). Score x 8 is a whole number, so the oracle is exact.
  { let bad = 0, n = 0;
    for (let a = 1; a <= 5; a++) for (let b = 1; b <= 5; b++) for (let d = 1; d <= 5; d++) for (const c of [1, 2, 2.5, 3, 4, 5]) { const x8 = 60 * (a - 1) + 50 * (b - 1) + Math.round(200 * (1 - (c - 1) / 4)) + 40 * (d - 1), r = E.readinessScore({ sleep: a, energy: b, soreness: c, motivation: d }); n++;
      if (r.score !== Math.floor((x8 + 4) / 8) || r.color !== (x8 >= 400 ? 'green' : x8 >= 280 ? 'yellow' : 'red')) bad++; }
    expect(bad === 0 && n === 750, 'every check-in: the score is the exact score rounded half up, the colour by the exact score (50 green, 35 yellow)', bad); }
  // C1P1-D01 (carried A16 C1P1-D03): plates that round a set up to within half a rep of failure, a full RPE over its plan, cut reps as the empty bar does.
  { const susKeep = Object.assign({}, E.TUNE.sustain); Object.assign(E.TUNE.sustain, { cap: 99, capDeficit: 99, capByWeek: {} }); /* the plate rule alone: the sustainable-sets rule (SUS, below) is switched off here */ const small = (m, s) => mk({ lifts: { squat: { oneRM: m }, bench: { oneRM: m }, deadlift: { oneRM: m } }, settings: s || {} });
    const w0 = work(slot(E.buildSession(at(small(110, { barWeight: 35 }), 0, 3, 0), 'full'), 'squat_primary'))[0];
    expect(w0.w === 85 && w0.reps === 7 && w0.rpeTarget === 8.5, '85 lb for a plan of 82.5 (110 max): 7 reps at RPE 8.5, not 8 at 9.5', w0);
    let near = 0, cuts = 0, noted = 0, bad = null;
    for (const plates of [[45, 35, 25, 10, 5, 2.5], [45, 35, 25, 10, 5], [45]]) for (const bar of [35, 45]) for (let m = 100; m <= 400; m += 5) { const st = small(m, { plates, barWeight: bar }), fine = plates.length > 1;
      for (let b = 0; b < 2; b++) { const B = E.BLOCKS[b]; for (let wk = 1; wk <= B.weeks; wk++) for (let d = 0; d < 4; d++) for (const e of E.buildSession(at(st, b, wk, d), 'full').exercises) { if (!e.lift || e.pctTM == null) continue;
        const role = e.role === 'accessory' ? 'secondary' : e.role, sch = (role === 'primary' && B.primaryByLift && B.primaryByLift[e.lift]) ? B.primaryByLift[e.lift][wk - 1] : (role === 'secondary' && B.secondaryByEx && B.secondaryByEx[e.ex]) ? B.secondaryByEx[e.ex][wk - 1] : B[role][wk - 1];
        const x = work(e)[0], one = m * E.EX[e.ex].mult, intended = st.lifts[e.lift].tm * E.EX[e.ex].mult * e.pctTM, plan = E.plannedRPE(Math.min(1, intended / one), sch.reps), want = Math.max(8, plan), asWritten = E.plannedRPE(x.w / one, sch.reps);
        if (fine && x.reps > 3 && x.rpeTarget >= 9.5 && x.rpeTarget >= plan + 1) near++;
        if (fine && x.reps < sch.reps && x.w <= intended * 1.1) { cuts++; if (!(asWritten >= 9.5 && asWritten >= plan + 1 && (x.reps === 3 || x.rpeTarget <= want) && E.plannedRPE(x.w / one, x.reps + 1) > want)) bad = bad || { m, bar, b, wk, d, ex: e.ex, w: x.w, reps: x.reps, plan, asWritten }; }
        if (x.w > intended && x.w !== bar && x.rpeTarget >= 9.5 && x.rpeTarget >= plan + 1 && !(sch.opener && e.role === 'primary')) { noted++; if (!/plates make/.test(e.note || '')) bad = bad || { note: e.note || null, m, bar, b, wk, d, ex: e.ex, w: x.w, reps: x.reps }; } } } }
    expect(near === 0 && cuts > 50 && noted > 0 && !bad, 'no set over 3 reps is rounded up to RPE 9.5+ a full point over its plan; a cut inside 10% comes only from that, by the fewest reps; what a cut cannot fix carries the note', { near, cuts, noted, bad }); Object.assign(E.TUNE.sustain, susKeep);
    // The default numbers on a full plate set: nothing is cut and no note is added.
    let moved = 0; { const st = mk(); for (let b = 0; b < 3; b++) for (let wk = 1; wk <= E.BLOCKS[b].weeks; wk++) for (let d = 0; d < 4; d++) for (const mode of ['full', 'trim', 'light']) for (const e of E.buildSession(at(st, b, wk, d), mode).exercises) if (e.lift && e.pctTM != null && (/plates make|empty bar/.test(e.note || '') || work(e).some(x => x.rpeTarget >= 9.5))) moved++; }
    expect(moved === 0, 'the default maxes on a full plate set: no near-failure set, no rounding note', moved); }
  // C1P1-D02: the main lift's +60 s is for heavy sets: a deload week (the block's own or one taken early) and a light session of a heavy block rest the plain time; a trimmed day and the test week keep it.
  { const R = mk().settings.restPrimary, rest = (st, mode) => E.buildSession(st, mode || 'full').exercises.find(e => e.role === 'primary').rest;
    expect(rest(at(mk(), 1, 4, 0)) === R && rest(at(mk(), 1, 4, 2)) === R, 'Strength deload week: the plain rest in both halves', rest(at(mk(), 1, 4, 0)));
    const early = at(mk(), 1, 2, 0); E.startDeloadNow(early); expect(E.position(early).inserted && rest(early) === R, 'a deload taken early in Strength: the plain rest', rest(early));
    expect(rest(at(mk(), 1, 1, 0), 'light') === R && rest(at(mk(), 2, 1, 0), 'light') === R, 'a light session in Strength or Peak: the plain rest', rest(at(mk(), 1, 1, 0), 'light'));
    expect(rest(at(mk(), 1, 1, 0), 'trim') === R + 60 && rest(at(mk(), 2, 1, 0), 'full') === R + 60, 'a trimmed Strength day and a Peak day keep +60 s', rest(at(mk(), 1, 1, 0), 'trim'));
    expect(rest(at(mk(), 2, 3, 0), 'full') === R + 60 && rest(at(mk(), 2, 3, 0), 'light') === R + 60, 'the test week keeps +60 s for its singles, whatever the mode', rest(at(mk(), 2, 3, 0), 'light'));
    expect(rest(at(mk(), 0, 5, 0)) === R && rest(at(mk(), 0, 1, 0), 'light') === R, 'Build never had it', rest(at(mk(), 0, 5, 0))); }
}
// ---- Audit 19 (C1P2): a light max moves one step; a missed opener is missed reps in the review; the dial's range has one source ----
{
  const mkL = (rm) => E.sanitizeState({ lifts: { squat: { oneRM: rm }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true });
  const sess = (w, rpe, date) => ({ exercises: [{ ex: 'comp_squat', lift: 'squat', role: 'primary', slotKey: 'squat_primary', sets: [1, 2, 3].map(() => ({ kind: 'work', done: true, w, reps: 5, actualReps: 5, rpe, rpeTarget: rpe })) }], skippedSlots: [], mode: 'full', week: 2, mesoCount: 0, blockIdx: 0, date, post: { difficulty: 2 } });
  // C1P2-02: the 2.5% cap was applied before rounding, so 2.5% of a max of 50 lb or less rounded back to the max and it could never rise.
  for (const rm of [45, 47.5, 50, 52.5, 60, 97.5, 100, 365]) {
    const want = Math.max(rm + 2.5, Math.floor(rm * 1.025 / 2.5 + 1e-9) * 2.5);
    const st = mkL(rm); E.calibrate(st, sess(rm * 1.2 * E.pctForRTF(7), 8, '2026-03-02'));
    expect(st.lifts.squat.oneRM === want, 'a rise is 2.5% on the grid, or one step for a light max (C1P2-02)', { rm, got: st.lifts.squat.oneRM, want });
    const s2 = mkL(rm), w = rm * 1.2 * E.pctForRTF(8.5); E.calibrate(s2, sess(w, 6, '2026-03-02')); E.calibrate(s2, sess(w, 6, '2026-03-04'));
    expect(s2.lifts.squat.oneRM === want, 'the same through the easy-sets path (C1P2-02)', { rm, got: s2.lifts.squat.oneRM, want });
  }
  // C1P2-01: a missed opener stops the exercise, so no working set is left; the review read the lift from its variation alone.
  { const st = mkL(365), P = st.program; P.blockIdx = 1; P.week = 3; P.macroPos = 2;
    const wk = []; for (let d = 0; d < 4; d++) { P.dayIdx = d; const s = E.buildSession(st, 'full'); Object.assign(s, { ts: 1e12 + d, date: '2026-04-0' + (d + 1), mesoCount: 0, blockIdx: 1, dayIdx: d, skippedSlots: [], post: { difficulty: 2 }, readiness: { score: 60, color: 'green' } });
      for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualReps = x.reps; x.rpe = x.kind === 'warm' ? null : x.rpeTarget; }
      if (d === 0) { const e = s.exercises[0], op = e.sets.find(x => x.kind === 'single'); op.actualReps = 0; op.rpe = 10; const keep = e.sets.filter(x => x.kind !== 'work'); e.cut = e.autoCut = e.sets.length - keep.length; e.autoStopped = true; e.sets = keep; } // as recalcExercise leaves it after the fatigue stop
      wk.push(s); }
    P.dayIdx = 3; const r = E.weeklyReview(st, wk, wk);
    expect(wk[0].exercises[0].sets.some(x => x.kind === 'single') && r.flags.squat === 1 && r.log.some(l => /^Squat: flagged \(missed reps on 1 set/.test(l)), 'a missed opener single is missed reps in the weekly review, even when the stop cut every working set (C1P2-01)', r.log);
    expect(r.flags.bench === 0 && r.flags.deadlift === 0, 'an opener that went up changes nothing (C1P2-01)', r.flags); }
  // C1P2-D02: TUNE.dial.max had no reader; the sanitizer (and the Program tab's handler) now take the dial's range from TUNE.dial.
  { const was = E.TUNE.dial.max; E.TUNE.dial.max = 1; const d = E.sanitizeState({ program: { volumeDial: 2 }, setupDone: true }).program.volumeDial; E.TUNE.dial.max = was;
    expect(d <= 1 && E.sanitizeState({ program: { volumeDial: 2 }, setupDone: true }).program.volumeDial === 2 && E.sanitizeState({ program: { volumeDial: -2 }, setupDone: true }).program.volumeDial === -2, 'the stored dial is held to TUNE.dial.min..max (C1P2-D02)', d); }
}
// ---- Audit 19 (C1P3): the phase ceiling over a whole block; a layoff restart; the calibration-off block end; small guards ----
{
  const mk = (o) => E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true }, o || {}));
  const LIFTS3 = ['squat', 'bench', 'deadlift'];
  const maxSets = (st, k) => { const P = st.program, w0 = P.week; let m = 0; for (let w = w0; w <= E.BLOCKS[P.blockIdx].weeks; w++) { P.week = w; m = Math.max(m, E.weeklySets(st, k)); } P.week = w0; return m; };
  // C1P3-01: an earned set was tested against next week only, and a block started at its remembered count unchecked, so the
  // deadlift reached 11 sets against its Build ceiling of 10 in Build B weeks 3-4 (the written sets step up in week 3).
  { const st = mk({ program: { blockIdx: 0, macroPos: 1, variantSet: 'B', week: 1, dayIdx: 0, setAdj: { squat: 0, bench: 0, deadlift: 2, acc: 0 }, runCeil: { squat: 1, bench: 1, deadlift: 3 } }, learned: { build: { deadlift: 2 } } }), P = st.program, wk = [];
    for (let d = 0; d < 4; d++) { P.dayIdx = d; const s = E.buildSession(st, 'full'); s.mode = 'full'; s.post = { difficulty: 1 }; s.soreness = { legs: 1, push: 1, hinge: 1 }; s.readiness = { score: 70, color: 'green' }; for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualReps = x.reps; x.rpe = x.kind === 'warm' ? null : Math.max(4, x.rpeTarget - 1); } wk.push(s); }
    P.dayIdx = 3; P.week = 2; const r = E.weeklyReview(st, wk, wk); P.setAdj = r.setAdj; // week 2: fresh-week exemptions do not apply
    expect(r.setAdj.deadlift === 2 && r.log.some(l => /^Deadlift: recovering well, holding \(at the weekly set cap\)/.test(l)), 'an earned set that would pass the phase ceiling later in the block is not added (C1P3-01)', r.log);
    expect(LIFTS3.every(k => maxSets(st, k) <= E.capFor(st, k)), 'no week left in the block passes the phase ceiling after a review (C1P3-01)', LIFTS3.map(k => maxSets(st, k)));
    const e = mk({ program: { blockIdx: 0, macroPos: 0, variantSet: 'A', week: 5, dayIdx: 3, setAdj: { squat: 0, bench: 0, deadlift: 3, acc: 0 }, runCeil: { squat: 1, bench: 1, deadlift: 3 } }, learned: { build: { deadlift: 3 } } }); const res = E.advanceDay(e);
    expect(e.program.variantSet === 'B' && e.program.setAdj.deadlift === 2 && e.learned.build.deadlift === 3 && maxSets(e, 'deadlift') === 10 && (res.setLines || []).some(l => /^Deadlift: starts Build at 8 sets a week, not 6/.test(l)), 'a block starts from its remembered count only as far as the phase ceiling allows (C1P3-01)', { adj: e.program.setAdj, lines: res.setLines }); }
  // C1P3-02, C1P3-03: a layoff restart (14+ days) put a lift remembered as starting one set lower back to the written sets,
  // kept an earned load jump (calibration off), and a macro restart kept the abandoned macro's rough-block and stall-break counts.
  for (const days of [14, 21, 42]) { const st = mk({ program: { blockIdx: 0, macroPos: 1, variantSet: 'B', week: 3, dayIdx: 1, setAdj: { squat: -1, bench: 3, deadlift: 1, acc: 1 }, loadAdj: { squat: -0.025, bench: 0.05, deadlift: 0.025 }, macroRough: 1, stallRest: 2 }, learned: { build: { squat: -1, bench: 2 } } });
    E.layoffAdjust(st, days, 0); const P = st.program;
    expect(P.week === 1 && P.setAdj.squat === -1 && P.setAdj.bench === 0 && P.setAdj.deadlift === 0 && P.setAdj.acc === 0 && P.runCeil.squat === 0 && P.runCeil.bench === 3, 'a layoff restart keeps a remembered cut and drops the earned sets (C1P3-02)', { days, adj: P.setAdj });
    expect(LIFTS3.every(k => P.loadAdj[k] === 0), 'a layoff restart clears the load adjustments, as a block start does (C1P3-02)', { days, la: P.loadAdj });
    expect(days < 42 ? (P.macroRough === 1 && P.stallRest === 2) : (P.macroRough === 0 && P.stallRest === 0), 'only a macro restart clears the rough-block and stall-break counts (C1P3-03)', { days, mr: P.macroRough, sr: P.stallRest }); }
  { const st = mk({ program: { blockIdx: 0, week: 3, dayIdx: 1, setAdj: { squat: -1, bench: 3, deadlift: 1, acc: 1 }, loadAdj: { squat: -0.025, bench: 0.05, deadlift: 0.025 } } }); E.layoffAdjust(st, 7, 0); expect(st.program.setAdj.squat === -1 && st.program.setAdj.bench === 0 && st.program.loadAdj.bench === 0.05, '7-13 days: earned sets cleared, the week otherwise as it was', st.program.setAdj); }
  // C1P3-04, C1P3-05, C1P3-06: the calibration-off block end.
  { const block = (st, rate) => { const P = st.program, out = []; for (let w = 1; w <= 4; w++) for (let d = 0; d < 4; d++) { P.week = w; P.dayIdx = d; const s = E.buildSession(st, 'full'); Object.assign(s, { mode: 'full', week: w, dayIdx: d, skippedSlots: [] }); for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualReps = x.reps; if (x.kind !== 'warm' && e.lift) { const v = rate(e, x, w); if (v != null) x.rpe = v; } } out.push(s); } return out; };
    const off = () => { const st = mk(); st.settings.autoCalibrate = false; return st; };
    const easyW4 = (e, x, w) => e.role === 'primary' && e.lift === 'squat' && w === 4 ? x.rpeTarget - 1 : null;
    const a = off(), sa = block(a, easyW4), up = E.mesoReview(a, sa, false); expect(up.oneRM.squat >= 375 && up.oneRM.squat <= 382.5 && /estimated from your logged sets/.test(up.log[0]), 'calibration off: a higher reading raises the max (unflagged)', up.log);
    const b = off(), sb = block(b, easyW4); b.program.flags = { squat: 2, bench: 0, deadlift: 0 }; const dn = E.mesoReview(b, sb, false);
    expect(dn.oneRM.squat === 355 && /flagged twice, easing off/.test(dn.log[0]) && dn.oneRM.bench === 257.5, 'calibration off: a lift flagged twice drops 2.5% even when one of its sets read higher (C1P3-04)', dn.log);
    const c = off(), sc = block(c, () => null).map(s => s.week === 2 && s.dayIdx === 0 ? { skipped: true, week: 2, dayIdx: 0, isDeload: false, isRest: false, exercises: [] } : s), sk = E.mesoReview(c, sc, false);
    expect(sk.oneRM.squat === undefined && /Squat 1RM held at 365/.test(sk.log[0]) && sk.oneRM.bench === 257.5 && sk.oneRM.deadlift === 430, 'calibration off: a skipped main-lift day is not a clean block; the other lifts keep their bump (C1P3-05)', sk.log);
    const d = off(), sd = block(d, () => null); sd[0].exercises[0].ex = 'zercher_squat'; let err = null, mr = null; try { mr = E.mesoReview(d, sd, false); } catch (x) { err = String(x); }
    expect(!err && mr && mr.oneRM.bench === 257.5, 'the block end survives an exercise id it does not know (C1P3-06)', err); }
  // C1P3-07: the dumbbell step without a stored increment.
  { const st = mk(); delete st.settings.dbIncrement; const p = E.accessoryProgress(st, { load: 'db', repRange: [12, 15], prevW: 30, sets: [1, 2].map(() => ({ kind: 'work', done: true, w: 30, reps: 12, actualReps: 19 })) }); expect(p && p.weight === 35 && p.msg === '+5', 'a dumbbell exercise steps by 5 when no increment is stored (C1P3-07)', p); }
  // C1P3-08: the laxDeload preset must switch the readiness signal off (it is the level under readinessAbs / readinessVeryLow).
  { const was = JSON.parse(JSON.stringify(E.TUNE.deload)); E.applyTune('laxDeload'); const st = mk(); st.program.week = 2; const wk = [1, 2, 3, 4].map(i => ({ readiness: { score: 40, color: 'yellow' }, mode: 'trim', exercises: [], week: 2, ts: i })); const r = E.weeklyReview(st, wk, wk); Object.assign(E.TUNE.deload, was);
    const st2 = mk(); st2.program.week = 2; const r2 = E.weeklyReview(st2, wk, wk);
    expect(r.suggestDeload === false && r.reasons.length === 0 && r2.suggestDeload === true, 'the laxDeload preset switches the readiness signal off; the shipped values still fire it (C1P3-08)', { lax: r.reasons, base: r2.reasons }); }
  // C1P3-D01: the block just run, chosen again in Program, takes its other variation set.
  for (const [bi, mp, v, ov, wantV, wantMp] of [[0, 0, 'A', 0, 'B', 1], [0, 1, 'B', 0, 'A', 0], [1, 2, 'A', 1, 'B', 3], [1, 3, 'B', 1, 'A', 2], [0, 0, 'A', 1, 'A', 2], [1, 3, 'B', 2, 'A', 4]]) {
    const st = mk({ program: { blockIdx: bi, macroPos: mp, variantSet: v, week: E.totalWeeks(E.BLOCKS[bi]), dayIdx: 3, nextBlockOverride: ov } }); E.advanceDay(st);
    expect(st.program.blockIdx === ov && st.program.variantSet === wantV && st.program.macroPos === wantMp && st.program.nextBlockOverride == null && !st.program.special, 'a block chosen again runs its other variation set (C1P3-D01)', { bi, v, ov, got: [st.program.variantSet, st.program.macroPos] }); }
}
// ---- Audit 19 (C1P4): checks for the mutants of this audit's rule changes that the checks above let through ----
{
  const mk = (o) => E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true }, o || {}));
  const work = (e) => e.sets.filter(x => x.kind === 'work');
  // A week of the program as it stands, every set done a point under its target and the sessions rated easy.
  const easyWeek = (st) => { const P = st.program, wk = []; for (let d = 0; d < 4; d++) { P.dayIdx = d; const s = E.buildSession(st, 'full'); Object.assign(s, { mode: 'full', post: { difficulty: 1 }, soreness: { legs: 1, push: 1, hinge: 1 }, readiness: { score: 70, color: 'green' } }); for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualReps = x.reps; x.rpe = x.kind === 'warm' ? null : Math.max(4, x.rpeTarget - 1); } wk.push(s); } P.dayIdx = 3; return wk; };
  // C1P1-D01: the cut and its note need the set a full point over its plan. At Training Max 92.5% the plan itself is near RPE 9, so a set rounded to 9.5 keeps the scheme's reps and gets no note.
  { const st = mk({ lifts: { squat: { oneRM: 100 }, bench: { oneRM: 100 }, deadlift: { oneRM: 100 } }, settings: { barWeight: 35, tmPct: 0.925 } }); Object.assign(st.program, { blockIdx: 0, week: 4, dayIdx: 0 });
    const susKeep = Object.assign({}, E.TUNE.sustain); Object.assign(E.TUNE.sustain, { cap: 99, capDeficit: 99, capByWeek: {} }); /* the plate rule alone: the sustainable-sets rule (SUS, below) is switched off here */ const e = E.buildSession(st, 'full').exercises.find(q => q.slotKey === 'squat_primary'), x = work(e)[0], sch = ((E.BLOCKS[0].primaryByLift || {}).squat || E.BLOCKS[0].primary)[3].reps; Object.assign(E.TUNE.sustain, susKeep);
    expect(st.settings.tmPct === 0.925 && x.w === 80 && x.reps === sch && x.rpeTarget === 9.5 && !e.note, 'a set rounded to RPE 9.5 that is under a full point over its plan keeps its reps and gets no note (C1P1-D01)', { w: x.w, reps: x.reps, sch, rpe: x.rpeTarget, note: e.note || null }); }
  // C1P2-01: only an opener that was done can be a miss.
  { const st = mk(), P = st.program, wk = []; Object.assign(P, { blockIdx: 1, week: 3, macroPos: 2 });
    for (let d = 0; d < 4; d++) { P.dayIdx = d; const s = E.buildSession(st, 'full'); Object.assign(s, { ts: 1e12 + d, date: '2026-04-0' + (d + 1), mesoCount: 0, blockIdx: 1, dayIdx: d, skippedSlots: [], post: { difficulty: 2 }, readiness: { score: 60, color: 'green' } });
      for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualReps = x.reps; x.rpe = x.kind === 'warm' ? null : x.rpeTarget; }
      if (d === 0) { const op = s.exercises[0].sets.find(x => x.kind === 'single'); op.done = false; op.actualReps = 0; op.rpe = 10; }
      wk.push(s); }
    P.dayIdx = 3; const r = E.weeklyReview(st, wk, wk);
    expect(wk[0].exercises[0].sets.some(x => x.kind === 'single' && !x.done) && r.flags.squat === 0 && !r.log.some(l => /^Squat: .*missed reps/.test(l)), 'an opener left un-ticked is not read, like any set not done (C1P2-01)', r.log); }
  // C1P3-01: "every week left in the block" starts at next week (Strength steps down in week 3: 9 sets there fit the ceiling of 9 though this week ran 9 already) and includes the block's last week.
  { const st = mk({ settings: { autoCalibrate: false, restPrimary: 120, restSecondary: 120, restAccessory: 90 }, program: { blockIdx: 1, macroPos: 2, variantSet: 'A', week: 2, dayIdx: 0, setAdj: { squat: 1, bench: -1, deadlift: 2, acc: 0 }, runCeil: { squat: 3, bench: 3, deadlift: 3 } } }), P = st.program;
    const wk = easyWeek(st), r = E.weeklyReview(st, wk, wk); P.setAdj = r.setAdj; P.week = 3;
    expect(r.setAdj.deadlift === 3 && E.weeklySets(st, 'deadlift') === E.capFor(st, 'deadlift'), 'a set is earned when the weeks still to come fit the ceiling, whatever this week ran (C1P3-01)', { adj: r.setAdj, log: r.log }); }
  { const st = mk({ program: { blockIdx: 0, macroPos: 1, variantSet: 'B', week: 3, dayIdx: 0, setAdj: { squat: 0, bench: 0, deadlift: 2, acc: 0 }, runCeil: { squat: 3, bench: 3, deadlift: 3 } } });
    const wk = easyWeek(st), r = E.weeklyReview(st, wk, wk);
    expect(r.setAdj.deadlift === 2 && r.log.some(l => /^Deadlift: recovering well, holding \(at the weekly set cap\)/.test(l)), 'the review before a block\'s last week tests that last week (C1P3-01)', r.log); }
  // C1P3-01: a block start takes back remembered sets only. With the dial turned up by hand the written sets can sit over the ceiling, and they stay.
  { const st = mk({ program: { blockIdx: 0, macroPos: 0, variantSet: 'A', week: E.totalWeeks(E.BLOCKS[0]), dayIdx: 3, volumeDial: 2, runCeil: { squat: 3, bench: 3, deadlift: 3 } } }); E.advanceDay(st);
    expect(st.program.variantSet === 'B' && st.program.volumeDial === 2 && st.program.setAdj.deadlift === 0, 'a block start never cuts under the written sets to reach the ceiling (C1P3-01)', { adj: st.program.setAdj, dial: st.program.volumeDial }); }
  // C1P3-05: only a skipped training day costs the clean block; a skipped deload or easy-week day does not.
  { const st = mk(), P = st.program, ss = []; st.settings.autoCalibrate = false;
    for (let w = 1; w <= 4; w++) for (let d = 0; d < 4; d++) { P.week = w; P.dayIdx = d; const s = E.buildSession(st, 'full'); Object.assign(s, { mode: 'full', week: w, dayIdx: d, skippedSlots: [] }); for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualReps = x.reps; } ss.push(s); }
    ss.push({ skipped: true, week: 5, dayIdx: 0, isDeload: true, isRest: false, exercises: [] }, { skipped: true, week: 2, dayIdx: 0, isDeload: false, isRest: true, exercises: [] });
    const mr = E.mesoReview(st, ss, false);
    expect(mr.oneRM.squat === 370 && /clean block/.test(mr.log[0]), 'calibration off: a skipped deload or easy-week day does not cost the clean block (C1P3-05)', mr.log); }
  // C1P3-D01: the Peak has one variation set, so chosen again it stays set A at its own macro position.
  { const st = mk({ settings: { includePeak: true }, program: { blockIdx: 2, macroPos: 4, variantSet: 'A', week: E.totalWeeks(E.BLOCKS[2]), dayIdx: 3, nextBlockOverride: 2 } }); E.advanceDay(st);
    expect(st.program.blockIdx === 2 && st.program.variantSet === 'A' && st.program.macroPos === 4 && st.program.week === 1, 'the Peak chosen again stays set A (C1P3-D01)', [st.program.blockIdx, st.program.variantSet, st.program.macroPos, st.program.week]); }
  // C1P3-08: laxDeload also switches off the two-weeks-under-readinessAbs signal (49 is under 50, not under 48).
  { const was = JSON.parse(JSON.stringify(E.TUNE.deload)), wk = [1, 2, 3, 4].map(i => ({ readiness: { score: 49, color: 'yellow' }, mode: 'trim', exercises: [], week: 3, ts: i })), second = () => { const st = mk(); st.program.week = 3; st.program.readinessLowWeeks = 1; return E.weeklyReview(st, wk, wk); };
    E.applyTune('laxDeload'); const lax = second(); Object.assign(E.TUNE.deload, was); const base = second();
    expect(lax.suggestDeload === false && base.suggestDeload === true, 'laxDeload switches off the second low-readiness week too; the shipped values fire on it (C1P3-08)', { lax: lax.reasons, base: base.reasons }); }
  // C1P2-D02: the lower end of the dial's range is read from TUNE.dial.min too.
  { const was = E.TUNE.dial.min; E.TUNE.dial.min = -1; const d = E.sanitizeState({ program: { volumeDial: -2 }, setupDone: true }).program.volumeDial; E.TUNE.dial.min = was;
    expect(d >= -1, 'the stored dial is held to TUNE.dial.min (C1P2-D02)', d); }
  // C1P4-02: the guide's numbers for a dial turned up to +2 by hand (the ceilings hold what the reviews add, not the dial).
  { const top = (bi, mp, v) => { const st = mk({ program: { blockIdx: bi, macroPos: mp, variantSet: v, week: 1, dayIdx: 0, volumeDial: 2 } }); let m = 0; for (let w = 1; w <= E.BLOCKS[bi].weeks; w++) { st.program.week = w; m = Math.max(m, E.weeklySets(st, 'deadlift')); } return [m, E.capFor(st, 'deadlift')]; };
    expect(String(top(0, 1, 'B')) === '12,10' && String(top(1, 2, 'A')) === '11,9', 'dial +2: the deadlift runs up to 12 sets in Build B and 11 in Strength, as the guide says (C1P4-02)', [top(0, 1, 'B'), top(1, 2, 'A')]); }
  // C1P4-03: each simulator run with no engine path prints its usage line and exits 2 (they died with a stack trace).
  { const cp = require('child_process');
    for (const f of ['sim2.js', 'sim3.js', 'sim4.js']) { const r = cp.spawnSync(process.execPath, [path.join(__dirname, '..', 'dev', 'sim', f)], { encoding: 'utf8' });
      expect(r.status === 2 && /^Usage: node sim\d\.js <engine\.js>/.test(r.stdout) && !r.stderr, 'a simulator run without its engine path prints a usage line and exits 2 (C1P4-03)', { f, status: r.status, err: String(r.stderr).slice(0, 80) }); } }
}
// ---- Audit 20: minutesLeft, what is left of an open session (a display figure; estimateMinutes itself is unchanged, pinned above) ----
{
  const warm = (n, done) => Array.from({ length: n }, (x, i) => ({ kind: 'warm', done: i < (done || 0) })), work = (n, done) => Array.from({ length: n }, (x, i) => ({ kind: 'work', done: i < (done || 0) }));
  const sess = (wd, kd, skip) => ({ skippedSlots: skip || [], exercises: [{ slotKey: 'a', role: 'primary', rest: 180, sets: warm(4, wd).concat(work(3, kd)) }, { slotKey: 'b', role: 'accessory', rest: 90, optional: true, sets: work(2) }] });
  const L = (s) => { const r = E.minutesLeft(s); return r.req + '/' + r.opt; };
  expect(L(sess(0, 0)) === '16/6', 'minutes left, nothing ticked: 3 sets with their rests, 4 warm-ups and the changeover; the optional slot apart (11.25 + 4.4 + 0.5; 4.5 + 1)', L(sess(0, 0)));
  expect(L(sess(1, 0)) === '15/6', 'one warm-up ticked: the exercise has had its changeover, the other warm-ups are still to do (11.25 + 3.3)', L(sess(1, 0)));
  expect(L(sess(0, 1)) === '8/6', 'a work set ticked over unticked warm-ups: the warm-ups are over, two sets left (7.5)', L(sess(0, 1)));
  expect(L(sess(4, 3)) === '0/6' && L(sess(0, 3)) === '0/6', 'every work set ticked: nothing required is left, warm-ups ticked or not', [L(sess(4, 3)), L(sess(0, 3))]);
  expect(L(sess(0, 0, ['a'])) === '0/6' && L(sess(0, 0, ['a', 'b'])) === '0/0', 'a skipped exercise is not left to do', [L(sess(0, 0, ['a'])), L(sess(0, 0, ['a', 'b']))]);
  expect(L({ exercises: [] }) === '0/0' && L({}) === '0/0', 'an empty session has nothing left');
  // On every plan the engine builds: a fresh session has its whole estimate left, less the 8 minutes the estimate allows for getting started.
  let bad = null;
  for (let b = 0; b < E.BLOCKS.length && !bad; b++) for (let wk = 1; wk <= E.totalWeeks(E.BLOCKS[b]) && !bad; wk++) for (let d = 0; d < 4 && !bad; d++) for (const mode of ['full', 'trim', 'light']) {
    const st = E.defaultState(); for (const l of ['squat', 'bench', 'deadlift']) E.applyTM(st, l, { squat: 365, bench: 255, deadlift: 425 }[l]);
    st.settings.includePeak = true; st.program.blockIdx = b; st.program.week = wk; st.program.dayIdx = d;
    const plan = E.buildSession(st, mode), left = E.minutesLeft(plan);
    if (left.req !== E.estimateMinutes(plan, true) - 8 || Math.abs(left.req + left.opt - (plan.estMinutes - 8)) > 1) bad = { b, wk, d, mode, left, req: E.estimateMinutes(plan, true), all: plan.estMinutes };
  }
  expect(!bad, 'a fresh plan has its required estimate left, less the 8 min of getting started, and the optional slots make up the rest', bad);
}
// ---- Audit 20: an accessory's weight follows the rep range (the stored weight was earned at acc.reps; a block with another range converts it) ----
{
  const mk = (acc, program, settings) => E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, settings: Object.assign({ includePeak: true }, settings || {}), acc, program: Object.assign({ blockIdx: 0, week: 1, dayIdx: 0 }, program || {}) });
  const pd = (w, reps, program, mode) => { const st = mk({ lat_pulldown: reps ? { weight: w, updated: '2026-12-01', reps } : { weight: w, updated: '2026-12-01' } }, program), e = E.buildSession(st, mode || 'full').exercises.find(x => x.ex === 'lat_pulldown'); return e ? { w: e.sets[0].w, lo: e.repRange[0], note: e.note || '' } : null; };
  const S1 = { blockIdx: 1, week: 1 }, S3 = { blockIdx: 1, week: 3 }, B1 = { blockIdx: 0, week: 1 };
  const t = (w, r, p) => { const x = pd(w, r, p); return x.w + '@' + x.lo; };
  expect(t(100, 12, S1) === '105@10' && t(95, 12, S1) === '100@10' && t(60, 12, S1) === '65@10' && t(105, 10, S3) === '110@8', 'fewer reps, heavier: Build\'s 12-15 into Strength\'s 10-13, then 8-11, each to the nearest step', [t(100, 12, S1), t(95, 12, S1), t(60, 12, S1), t(105, 10, S3)]);
  expect(t(110, 8, B1) === '100@12' && t(100, 10, B1) === '95@12' && t(30, 8, B1) === '25@12', 'more reps, lighter: back into Build the weight comes down instead of the first session falling short of the range', [t(110, 8, B1), t(100, 10, B1), t(30, 8, B1)]);
  expect(t(50, 12, S1) === '50@10' && t(2.5, 8, B1) === '2.5@12' && t(42.5, 12, S1) === '45@10', 'a tie goes down (52.5 stays 50), a weight under one step stays, an off-grid weight lands on the grid without moving against the change', [t(50, 12, S1), t(2.5, 8, B1), t(42.5, 12, S1)]);
  expect(t(100, 12, B1) === '100@12' && t(100, null, S1) === '100@10', 'the same range, or a weight with no range on record (set by hand, or stored before this rule): as stored', [t(100, 12, B1), t(100, null, S1)]);
  expect(/^10\u201313 reps now, 12\u201315 last time: 105 lb keeps the effort 100 lb had\.$/.test(pd(100, 12, S1).note) && pd(100, 12, B1).note === '' && pd(50, 12, S1).note === '', 'a converted weight says why; an unchanged one says nothing', pd(100, 12, S1).note);
  // deload, test and easy weeks cut the stored weight by their own factor: no conversion under it
  const dl = pd(100, 8, { blockIdx: 1, week: 4 }), old = pd(100, null, { blockIdx: 1, week: 4 });
  expect(dl && old && dl.w === old.w && dl.note === '', 'a deload week reads the stored weight as before', [dl, old]);
  const rs = pd(100, 8, { blockIdx: 0, week: 1, special: { type: 'rest', weeksLeft: 1 } }), rs0 = pd(100, null, { blockIdx: 0, week: 1, special: { type: 'rest', weeksLeft: 1 } });
  expect(!rs || (rs0 && rs.w === rs0.w && rs.note === ''), 'an easy week reads the stored weight as before', [rs, rs0]);
  // a light day converts first, then takes its own cut
  const li = pd(100, 12, S1, 'light'), fu = pd(100, 12, S1, 'full');
  expect(li.w < fu.w && li.w === E.floorTo(105 * Math.max(0.7, E.BLOCKS[1].light.int), 5), 'a light session cuts the converted weight', [li, fu]);
  // every stored weight and range: on the step grid (or as stored), never against the change, within a step of the rule
  let bad = null, n = 0;
  for (let i = 0; i < 4000 && !bad; i++) {
    const w0 = [2.5, 5, 7.5, 10, 12.5, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 120, 150, 200, 300][Math.floor(rnd() * 22)], r0 = 5 + Math.floor(rnd() * 12);
    const p = [B1, { blockIdx: 0, week: 3 }, S1, S3, { blockIdx: 2, week: 1 }][Math.floor(rnd() * 5)], x = pd(w0, r0, p);
    if (!x) continue; n++;
    const f = (1 + r0 / 30) / (1 + x.lo / 30), exact = w0 * f;
    const ok = Number.isFinite(x.w) && x.w > 0 && (x.w === w0 || Math.abs(x.w / 5 - Math.round(x.w / 5)) < 1e-9) && (f >= 1 ? x.w >= w0 : x.w <= w0) && (x.w === w0 || Math.abs(x.w - exact) <= 2.5 + 1e-9 || x.w === Math.min(w0, 5));
    if (!ok) bad = { w0, r0, lo: x.lo, got: x.w, exact };
  }
  expect(!bad && n > 3000, 'converted weights: finite, on the 5 lb grid or as stored, never against the change, within half a step of the rule', bad || n);
  // the sanitizer keeps the range a weight belongs to, and only a sane one
  const sa = E.sanitizeState({ setupDone: true, acc: { lat_pulldown: { weight: 100, updated: '2026-12-01', reps: 12 }, low_row: { weight: 80, reps: 'x' }, leg_curl: { weight: 90, reps: 10.4, suspect: 40 } } }).acc;
  expect(sa.lat_pulldown.reps === 12 && !('reps' in sa.low_row) && sa.leg_curl.reps === 10 && sa.leg_curl.suspect === 40 && JSON.stringify(Object.keys(sa.leg_curl)) === '["weight","updated","suspect","reps"]', 'sanitizer: acc.reps kept as a whole number, dropped when not a number, after the fields it had', sa);
  expect(JSON.stringify(E.sanitizeState(JSON.parse(JSON.stringify({ setupDone: true, acc: sa }))).acc) === JSON.stringify(sa), 'and it round-trips unchanged', sa);
}
// ---- Energy balance (2026-12-15): eating under, at or over maintenance (settings.energy; tests named EB) ----
{
  const LIFTS3 = ['squat', 'bench', 'deadlift'];
  const mk = (energy, prog, o) => { const st = E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, settings: { includePeak: true, energy } }, o || {})); Object.assign(st.program, prog || {}); return st; };
  const plain = (s) => { const c = JSON.parse(JSON.stringify(s)); delete c.energy; return JSON.stringify(c); };
  const work = (e) => e.sets.filter(x => x.kind === 'work');
  // EB1: maintenance is the plan as written, whatever is stored for it; a surplus changes no written session either.
  // EB2: a deficit takes one work set off every barbell exercise of a training week (never under two), keeps every
  // load, rep count and accessory set, runs no bonus rep, and leaves deload, easy and test weeks alone.
  let same = 0, cutOk = 0, bad = null;
  for (let b = 0; b < E.BLOCKS.length; b++) for (let w = 1; w <= E.totalWeeks(E.BLOCKS[b]); w++) for (let d = 0; d < 4; d++) for (const v of ['A', 'B']) for (const dial of [-2, -1, 0, 1, 2]) for (const special of [null, 'rest', 'deload']) for (const mode of ['full', 'trim', 'light']) {
    if (special && (dial || mode !== 'full' || v === 'B')) continue;
    const prog = { blockIdx: b, week: w, dayIdx: d, variantSet: v, volumeDial: dial, special: special ? { type: special, weeksLeft: 1, resumeDayIdx: 0 } : null };
    const base = E.buildSession(mk('', prog), mode), sur = E.buildSession(mk('surplus', prog), mode), def = E.buildSession(mk('deficit', prog), mode);
    if (plain(E.buildSession(mk('maintain', prog), mode)) !== plain(base) || plain(E.buildSession(mk(7, prog), mode)) !== plain(base) || plain(sur) !== plain(base)) bad = bad || { what: 'maintenance or surplus session differs', prog, mode };
    if (base.energy !== undefined || sur.energy !== 'surplus' || def.energy !== 'deficit') bad = bad || { what: 'energy stamp', prog };
    same++;
    const training = !base.isDeload && !base.isTest && !base.isRest;
    // A deload keeps its sets and loads; where the deficit's training day is at two sets already, so none comes off, its reps are that day's at most.
    if (base.isDeload) { base.exercises.forEach((e, i) => { const f = def.exercises[i]; if (f.ex !== e.ex || f.sets.length !== e.sets.length || f.sets.some((x, j) => x.w !== e.sets[j].w || x.reps > e.sets[j].reps || (x.reps < e.sets[j].reps && !(dial < 0 && e.lift && x.kind === 'work')))) bad = bad || { what: 'a deficit changed a deload', prog, ex: e.ex }; }); continue; }
    if (!training) { if (plain(def) !== plain(base)) bad = bad || { what: 'a deficit changed a deload, easy or test week', prog }; continue; }
    base.exercises.forEach((e, i) => {
      const f = def.exercises[i], n = work(e).length, m = work(f).length;
      if (f.ex !== e.ex) { bad = bad || { what: 'exercise differs', prog }; return; }
      if (e.lift) {
        // no earned set is in play here (setAdj 0): the only difference is the deficit's set. A light day's volume
        // factor is applied after it, so there the count is at most one under the written light day's.
        if (mode !== 'light' && m !== Math.max(2, n - 1)) bad = bad || { what: 'barbell sets in a deficit', prog, mode, ex: e.ex, n, m };
        if (mode === 'light' && !(m >= 1 && m <= n && n - m <= 1)) bad = bad || { what: 'light day in a deficit', prog, ex: e.ex, n, m };
        // The sustainable-sets rule judges each plan by its own last set: one set fewer with a cap half a point lower lands on
        // the same reps or one either side, never on more reps in all, and never on a load over the written one.
        if (Math.abs(work(f)[0].reps - work(e)[0].reps) > 1 || m * work(f)[0].reps > n * work(e)[0].reps || work(f)[0].w > work(e)[0].w * 1.06 || work(f)[0].w < work(e)[0].w * 0.94 || (work(f)[0].w === work(e)[0].w && work(f)[0].reps === work(e)[0].reps && f.rpeTarget !== e.rpeTarget)) bad = bad || { what: 'a deficit moved the reps by more than one, added reps in all, or moved the load', prog, mode, ex: e.ex, base: [n, work(e)[0].reps, work(e)[0].w], def: [m, work(f)[0].reps, work(f)[0].w] };
        if (f.sets.some(x => x.plus > 0 || x.ind)) bad = bad || { what: 'bonus reps in a deficit', prog, ex: e.ex };
        if (work(f)[0].w === work(e)[0].w && JSON.stringify(f.sets.filter(x => x.kind !== 'work')) !== JSON.stringify(e.sets.filter(x => x.kind !== 'work'))) bad = bad || { what: 'a deficit changed the warm-ups or the opener', prog, ex: e.ex };
        cutOk++;
      } else if (JSON.stringify(f.sets) !== JSON.stringify(e.sets)) bad = bad || { what: 'a deficit changed an accessory', prog, ex: e.ex };
    });
  }
  expect(!bad && same > 500 && cutOk > 1500, 'EB1-2 maintenance and surplus sessions are the plan as written; a deficit takes one work set off each barbell exercise (never under two), with the reps within one of maintenance\'s and never more reps in all', bad || { same, cutOk });
  { const full = E.buildSession(mk('', { week: 2 }), 'full'), def = E.buildSession(mk('deficit', { week: 2 }), 'full');
    expect(work(full.exercises[0]).length === 4 && work(def.exercises[0]).length === 3 && work(full.exercises[1]).length === 3 && work(def.exercises[1]).length === 2 && E.buildSession(mk('', { week: 1 }), 'full').exercises[0].sets.some(x => x.plus > 0) && !E.buildSession(mk('deficit', { week: 1 }), 'full').exercises[0].sets.some(x => x.plus > 0) && !def.exercises[0].sets.some(x => x.plus > 0), 'EB2 Build week 2 squat day: 4 and 3 sets as written, 3 and 2 in a deficit, and week 1\'s bonus reps gone', [work(full.exercises[0]).length, work(def.exercises[0]).length]);
    expect(LIFTS3.map(l => E.weeklySets(mk('', { week: 3 }), l)).join() === '8,12,4' && LIFTS3.map(l => E.weeklySets(mk('deficit', { week: 3 }), l)).join() === '6,9,3', 'EB2 Build week 3 runs 8 / 12 / 4 weekly sets as written and 6 / 9 / 3 in a deficit', LIFTS3.map(l => E.weeklySets(mk('deficit', { week: 3 }), l))); }
  // EB3: earned sets wait out a deficit (kept, not run); a cut still applies; an earned accessory set waits too.
  { const sq = (energy, adj) => work(E.buildSession(mk(energy, { week: 2, setAdj: { squat: adj, bench: 0, deadlift: 0, acc: 0 } }), 'full').exercises[0]).length;
    expect(sq('', 2) === 6 && sq('deficit', 2) === 3 && sq('deficit', 0) === 3 && sq('deficit', -1) === 2 && sq('', -1) === 3, 'EB3 an earned set is not run in a deficit; a cut set stays cut', [sq('', 2), sq('deficit', 2), sq('deficit', -1)]);
    const acc = (energy) => E.buildSession(mk(energy, { week: 2, setAdj: { squat: 0, bench: 0, deadlift: 0, acc: 1 } }), 'full').exercises[2].sets.length;
    expect(acc('') === 4 && acc('deficit') === 3 && acc('surplus') === 4, 'EB3 the earned accessory set is not run in a deficit', [acc(''), acc('deficit')]); }
  // A week of real sessions, every work set ticked at its target RPE plus delta.
  const weekOf = (st, o) => [0, 1, 2, 3].map(d => { st.program.dayIdx = d; const s = E.buildSession(st, 'full'); for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (x.kind !== 'warm' && x.rpeTarget != null) x.rpe = Math.min(10, x.rpeTarget + (o.delta || 0)); } st.program.dayIdx = 0; return Object.assign(s, { id: 'w' + d, ts: 1000 + d, date: '2026-12-0' + (d + 1), mesoCount: st.program.mesoCount, blockIdx: st.program.blockIdx, dayIdx: d, skippedSlots: [], readiness: { score: 70, color: 'green' }, post: { difficulty: o.difficulty || 2 }, soreness: { legs: o.sore || 1, push: o.sore || 1, hinge: o.sore || 1 } }); });
  const review = (energy, prog, o) => { const st = mk(energy, prog); const wk = weekOf(st, o || {}); const r = E.weeklyReview(st, wk, wk); return { r, st }; };
  // EB4: a week that earns a set at maintenance holds in a deficit, lifts and accessories both, and marks the block and macro.
  { const m = review('', { week: 3 }, { difficulty: 1 }), d = review('deficit', { week: 3 }, { difficulty: 1 });
    expect(m.r.setAdj.squat === 1 && m.r.setAdj.acc === 1 && d.r.setAdj.squat === 0 && d.r.setAdj.bench === 0 && d.r.setAdj.deadlift === 0 && d.r.setAdj.acc === 0, 'EB4 no set is added in a deficit, to a lift or to the accessories', [m.r.setAdj, d.r.setAdj]);
    expect(d.r.log.filter(l => /no sets are added in a deficit\.$/.test(l)).length === 3 && !d.r.log.some(l => /\+1 set/.test(l)), 'EB4 the review says why it holds', d.r.log);
    expect(d.st.program.blockDeficit === true && d.st.program.macroDeficit === true && !m.st.program.blockDeficit && !m.st.program.macroDeficit, 'EB4 a week reviewed in a deficit marks its block and macro', [d.st.program.blockDeficit, m.st.program.blockDeficit]);
    const cut = review('deficit', { week: 2, setAdj: { squat: 2, bench: 0, deadlift: 0, acc: 0 } }, { delta: 2, difficulty: 3 });
    expect(cut.r.setAdj.squat === -1 && /^Squat: 6 -> 4 sets next week/.test(cut.r.log.find(l => l.startsWith('Squat')) || ''), 'EB4 a cut in a deficit starts from the sets that were run, not from an earned count that was waiting', [cut.r.setAdj, cut.r.log]);
    const cutM = review('', { week: 2, setAdj: { squat: 2, bench: 0, deadlift: 0, acc: 0 } }, { delta: 2, difficulty: 3 });
    expect(cutM.r.setAdj.squat === 1, 'EB4 at maintenance the same cut takes one of the earned sets', cutM.r.setAdj); }
  // EB5 (review.stagger, every condition): an earned set waits a week when the written plan itself gives that lift more
  // sets next week. Build week 2 into week 3 is the one place: squat and bench always, the deadlift in Build B.
  { const perfect = { difficulty: 1 };
    const a = review('', { week: 2 }, perfect), wait = (r, l) => r.log.some(x => x === `${l}: recovering well, holding (the plan adds a set of its own next week, so none goes on top; next week's review can add one).`);
    expect(a.r.setAdj.squat === 0 && a.r.setAdj.bench === 0 && a.r.setAdj.deadlift === 1 && wait(a.r, 'Squat') && wait(a.r, 'Bench'), 'EB5 Build A week 2, a perfect week: squat and bench wait for the plan\'s own step; the deadlift, which gets none, adds', a.r.log);
    const b = review('', { week: 2, variantSet: 'B' }, perfect);
    expect(b.r.setAdj.squat === 0 && b.r.setAdj.bench === 0 && b.r.setAdj.deadlift === 0 && wait(b.r, 'Deadlift'), 'EB5 Build B week 2: the deficit deadlift counts, so the deadlift steps and waits too', b.r.log);
    const c = review('', { week: 3 }, perfect), d = review('', { blockIdx: 1, week: 2 }, perfect);
    expect(c.r.setAdj.squat === 1 && c.r.setAdj.bench === 1 && c.r.setAdj.deadlift === 1 && d.r.setAdj.squat === 1 && d.r.setAdj.bench === 1, 'EB5 where the plan adds nothing next week (Build week 3, Strength week 2) the set is added at once', [c.r.setAdj, d.r.setAdj]);
    const off = mk('', { week: 2 }); off.settings.autoCalibrate = false; const wkO = weekOf(off, perfect), rO = E.weeklyReview(off, wkO, wkO);
    expect(rO.setAdj.squat === 0 && rO.loadAdj.squat === 0 && wait(rO, 'Squat'), 'EB5 with calibration off the wait is a wait: no bigger load jump in its place', [rO.setAdj, rO.loadAdj]);
    // Every week as good as a week can be, two macros: inside a block the barbell sets never rise more than a fifth
    // from one training week to the next, at maintenance or in a surplus (IUSCA 2021: about 20% per cycle).
    for (const energy of ['', 'surplus']) {
      const st = mk(energy, {}, { settings: { includePeak: false, energy } }); let worst = 0, at = null, prev = null, n = 0;
      for (let guard = 0; guard < 60 && n < 2; guard++) {
        const P = st.program, pos = E.position(st), train = !pos.rest && !pos.isDeload && !pos.isTest, wk = weekOf(st, perfect);
        wk.forEach((x, i) => { x.id = 'p' + guard + '_' + i; x.ts = guard * 1e6 + i; });
        const sets = LIFTS3.reduce((t, l) => t + E.weeklySets(st, l), 0);
        if (train && prev && prev.block === P.blockIdx && prev.meso === P.mesoCount) { const rise = sets / prev.sets - 1; if (rise > worst) { worst = rise; at = { block: pos.block.id, week: P.week, from: prev.sets, to: sets }; } }
        prev = train ? { sets, block: P.blockIdx, meso: P.mesoCount } : null;
        if (train) { const r = E.weeklyReview(st, wk, wk); P.setAdj = r.setAdj; P.loadAdj = r.loadAdj; P.flags = r.flags; }
        const was = P.special; for (let d = 0; d < 4; d++) { st.program.dayIdx = d; E.advanceDay(st); if (st.program.dayIdx === 0) break; }
        if (was && !st.program.special) n++;
      }
      expect(n === 2 && worst <= 0.2 + 1e-9 && worst > 0.15, `EB5 ${energy || 'maintenance'}: with every week perfect, barbell sets rise at most 20% week to week inside a block`, { worst, at, n });
    } }
  // EB5b: a surplus keeps that pace. After a clean week (no red check-in, no session rated very hard or crushed, readiness
  // in the green, no lift flagged) a set that waited only for the plan's step may land with it while next week's barbell
  // sets stay within 20% of this week's; and the accessories may earn their set in Strength too.
  { const one = { week: 2, runCeil: { squat: 1, bench: 1, deadlift: 0 } }; // the deadlift is at its ceiling: 21 sets this week, 24 written next
    const m = review('', one, { difficulty: 1 }), s = review('surplus', one, { difficulty: 1 });
    expect(m.r.setAdj.squat === 0 && m.r.setAdj.bench === 0 && s.r.setAdj.squat === 1 && s.r.setAdj.bench === 0 && s.r.log.some(l => /^Squat: \+1 set next week \(.*in a surplus, after a clean week, it need not wait for the plan's own step\)\.$/.test(l)) && s.r.log.some(l => /^Bench: recovering well, holding \(the plan adds a set of its own next week/.test(l)), 'EB5b surplus, clean week: one waiting set lands with the plan\'s step (21 -> 25 sets, 19%); a second would be 24%, so the bench waits', s.r.log);
    expect(s.st.program.lastAddWeek.squat === 2, 'EB5b and the add is dated like any other', s.st.program.lastAddWeek);
    const all = review('surplus', { week: 2 }, { difficulty: 1 }), allM = review('', { week: 2 }, { difficulty: 1 });
    expect(JSON.stringify(all.r.setAdj) === JSON.stringify(allM.r.setAdj) && all.r.setAdj.deadlift === 1 && all.r.setAdj.squat === 0, 'EB5b when the deadlift earns its set too (21 -> 25 already), a surplus adds nothing more than maintenance does', [all.r.setAdj, allM.r.setAdj]);
    const withWeek = (tweak, prog) => { const st = mk('surplus', prog || one); const wk = weekOf(st, { difficulty: 1 }); tweak(wk); return E.weeklyReview(st, wk, wk).setAdj.squat; };
    expect(withWeek(() => {}) === 1, 'EB5b the clean week itself adds (the control for the five below)');
    expect(withWeek((wk) => { wk[2].readiness = { score: 30, color: 'red' }; }) === 0, 'EB5b one red check-in in the week: the set waits');
    expect(withWeek((wk) => { wk[2].post = { difficulty: 3 }; }) === 0, 'EB5b one session rated very hard: the set waits');
    expect(withWeek((wk) => { wk.forEach(x => { x.readiness = { score: 45, color: 'yellow' }; }); }) === 0 && withWeek((wk) => { wk.forEach(x => { x.readiness = { score: 50, color: 'green' }; }); }) === 1, 'EB5b readiness averaging under the green line: the set waits; at the line, it lands');
    expect(withWeek(() => {}, Object.assign({}, one, { flags: { squat: 0, bench: 1, deadlift: 0 } })) === 0, 'EB5b a lift carrying a flag from an earlier week: the set waits');
    expect(withWeek((wk) => { delete wk[1].energy; }) === 0, 'EB5b a week with a session run at maintenance is not a surplus week: the set waits');
    const hard = review('surplus', { week: 2 }, { delta: 2, difficulty: 3 });
    expect(hard.r.setAdj.squat === -1 && hard.r.setAdj.bench === -1, 'EB5b a surplus does not soften a cut', hard.r.setAdj);
    const hold = review('surplus', { week: 3 }, { sore: 2 });
    expect(hold.r.setAdj.squat === 0 && hold.r.setAdj.bench === 0, 'EB5b a set still has to be earned in a surplus (on target alone holds)', hold.r.setAdj);
    const top = review('surplus', { week: 3, setAdj: { squat: 1, bench: 0, deadlift: 0, acc: 0 }, runCeil: { squat: 1, bench: 0, deadlift: 0 } }, { difficulty: 1 });
    expect(top.r.setAdj.squat === 1 && top.r.log.some(l => /^Squat: recovering well, holding \(at this block's set ceiling\)/.test(l)), 'EB5b no second step in a run: at its ceiling a lift holds in a surplus as at maintenance', top.r.log);
    // accessories: from week 2's review on (week 1 follows a deload), in Build at any setting but a deficit; in Strength only in a surplus after a clean week
    const acc = (energy, prog, o, tweak) => { const st = mk(energy, prog); const wk = weekOf(st, o || { difficulty: 1 }); if (tweak) tweak(wk); return E.weeklyReview(st, wk, wk).setAdj.acc; };
    expect(acc('', { week: 1 }) === 0 && acc('surplus', { week: 1 }) === 0 && acc('', { week: 2 }) === 1 && acc('surplus', { week: 2 }) === 1 && acc('deficit', { week: 2 }) === 0, 'EB5b accessories earn their set in Build from week 2\'s review on, never from week 1\'s, never in a deficit', [acc('', { week: 1 }), acc('', { week: 2 })]);
    expect(acc('', { blockIdx: 1, week: 2 }) === 0 && acc('surplus', { blockIdx: 1, week: 2 }) === 1 && acc('surplus', { blockIdx: 1, week: 1 }) === 0 && acc('surplus', { blockIdx: 1, week: 2 }, null, (wk) => { wk[0].readiness = { score: 30, color: 'red' }; }) === 0 && acc('surplus', { blockIdx: 2, week: 1 }) === 0, 'EB5b in Strength they earn it only in a surplus, after a clean week; never in Peak', [acc('', { blockIdx: 1, week: 2 }), acc('surplus', { blockIdx: 1, week: 2 })]); }
  // EB6: a block with a week reviewed in a deficit teaches the next run nothing; a fed one does. A macro with such
  // a week is not judged a stall.
  { const end = (deficit) => { const st = mk('', { blockIdx: 0, week: 5, dayIdx: 3, setAdj: { squat: 1, bench: 0, deadlift: 0, acc: 0 }, runCeil: { squat: 1, bench: 1, deadlift: 1 }, flags: { squat: 0, bench: 2, deadlift: 0 }, blockDeficit: deficit }); st.learned = { build: { squat: 0, bench: 1, deadlift: 0 } }; E.advanceDay(st); return st; };
    const fed = end(false), cut = end(true);
    expect(fed.learned.build.squat === 1 && fed.learned.build.bench === -1 && cut.learned.build.squat === 0 && cut.learned.build.bench === 1 && cut.program.blockDeficit === false, 'EB6 a block run in a deficit leaves the remembered set counts as they were', [fed.learned.build, cut.learned.build]);
    const stall = (deficit) => { const st = mk('', { macroDeficit: deficit }); for (const k of LIFTS3) Object.assign(st.lifts[k], { est: st.lifts[k].oneRM, macroEst: st.lifts[k].oneRM, rated: 20, macroRated: 0, stallRun: 1 }); return { out: E.stallCheck(st), st }; };
    const a = stall(false), b = stall(true);
    expect(a.out && a.out.lines.length === 3 && b.out === null && LIFTS3.every(k => b.st.lifts[k].stallRun === 0) && b.st.program.macroDeficit === false, 'EB6 holding a max through a macro with deficit weeks is not a stall', [a.out && a.out.lines.length, b.out]); }
  // EB7: the sanitizer keeps the setting, its date and a session's stamp, and nothing else in their place.
  { const s = (v, since) => E.sanitizeState({ setupDone: true, settings: { energy: v, energySince: since } }).settings;
    expect(s('deficit', '2026-12-15').energy === 'deficit' && s('deficit', '2026-12-15').energySince === '2026-12-15' && s('surplus').energy === 'surplus' && s('surplus', 'x').energySince === null && s('maintain', '2026-12-15').energy === '' && s('maintain', '2026-12-15').energySince === null && s(undefined).energy === '' && s('<b>').energy === '', 'EB7 sanitizer: energy is deficit, surplus or blank, with a date only beside one', [s('deficit', '2026-12-15'), s('maintain', '2026-12-15')]);
    const ss = (v) => E.sanitizeSession({ id: 'a1', energy: v, exercises: [] }, E.defaultState());
    expect(ss('deficit').energy === 'deficit' && ss('surplus').energy === 'surplus' && !('energy' in ss('maintain')) && !('energy' in ss('<i>')) && !('energy' in ss(undefined)), 'EB7 sanitizer: a session keeps its energy stamp only when it is one', [ss('deficit').energy, Object.keys(ss('x'))]);
    expect(E.energyOf({ settings: { energy: 'deficit' } }) === 'deficit' && E.energyOf({ settings: { energy: 'surplus' } }) === 'surplus' && E.energyOf({ settings: {} }) === 'maintain' && E.energyOf(null) === 'maintain' && E.energyOf({ settings: { energy: 'x' } }) === 'maintain', 'EB7 energyOf reads anything else as maintenance');
    const P = E.sanitizeState({ setupDone: true, program: { blockDeficit: true, macroDeficit: 1 } }).program;
    expect(P.blockDeficit === true && P.macroDeficit === false, 'EB7 sanitizer: the deficit marks are booleans', [P.blockDeficit, P.macroDeficit]); }
  // EB8: the time budget and the weekly caps read the sessions a deficit builds, and a whole deficit block stays under both.
  { let worst = 0, over = null;
    for (let b = 0; b < 2; b++) for (let w = 1; w <= E.BLOCKS[b].weeks; w++) { const st = mk('deficit', { blockIdx: b, week: w }); for (const l of LIFTS3) if (E.weeklySets(st, l) > E.capFor(st, l)) over = { b, w, l }; for (let d = 0; d < 4; d++) { st.program.dayIdx = d; const m = E.estimateMinutes(E.buildSession(st, 'full'), true), f = E.estimateMinutes(E.buildSession(mk('', { blockIdx: b, week: w, dayIdx: d }), 'full'), true); worst = Math.max(worst, m); if (m > f) over = { b, w, d, m, f }; } }
    expect(!over && worst <= E.TUNE.sessionCapMin, 'EB8 a deficit session is never longer than the written one, and stays inside the time budget and the caps', over || worst); }
  // EB9 (independent review of 2026-12-15): what must hold when the setting changes around a block or a week.
  { // a block that starts in a deficit trims its remembered sets to the caps and the time budget as a fed week runs them
    const start = (energy) => { const st = mk(energy, { blockIdx: 0, week: 5, dayIdx: 3, macroPos: 1, variantSet: 'B' }); st.learned = { strength: { squat: 3, bench: 3, deadlift: 3 } }; E.advanceDay(st); return st; };
    const fed = start(''), cut = start('deficit');
    expect(E.BLOCKS[cut.program.blockIdx].id === 'strength' && JSON.stringify(cut.program.setAdj) === JSON.stringify(fed.program.setAdj) && fed.program.setAdj.squat < 3, 'EB9 Strength started in a deficit keeps the same starting counts as at maintenance (not the untrimmed 3 / 3 / 3)', [fed.program.setAdj, cut.program.setAdj]);
    cut.settings.energy = ''; let worst = 0; for (let w = 1; w <= 3; w++) for (let d = 0; d < 4; d++) { cut.program.week = w; cut.program.dayIdx = d; worst = Math.max(worst, E.estimateMinutes(E.buildSession(cut, 'full'), true)); }
    expect(worst <= E.TUNE.sessionCapMin && LIFTS3.every(l => [1, 2, 3].every(w => E.weeklySetsWith(cut, l, { week: w }) <= E.capFor(cut, l))), 'EB9 and the deficit ending mid-block runs nothing past the time budget or a weekly cap', worst);
    // a block restarted after a layoff is unmarked
    const lay = mk('', { week: 2, blockDeficit: true }); E.layoffAdjust(lay, 16); const short = mk('', { week: 2, blockDeficit: true }); E.layoffAdjust(short, 8);
    expect(lay.program.blockDeficit === false && short.program.blockDeficit === true, 'EB9 a block restarted after 14+ days starts unmarked; a week repeated after 8 days keeps the mark', [lay.program.blockDeficit, short.program.blockDeficit]);
    // the dial and the Training Max earn nothing back from a block run in a deficit
    const end = (deficit, o) => { const st = mk('', Object.assign({ blockIdx: 0, week: 5, dayIdx: 3, blockDeficit: deficit }, o.prog || {})); if (o.tm) { st.settings.tmPctChosen = 0.9; st.settings.tmPct = 0.875; } const r = E.advanceDay(st); return { r, st }; };
    const d1 = end(true, { prog: { volumeDial: -1 } }), d0 = end(false, { prog: { volumeDial: -1 } }), t1 = end(true, { tm: true }), t0 = end(false, { tm: true });
    expect(d0.st.program.volumeDial === 0 && d0.r.dialUp && d1.st.program.volumeDial === -1 && !d1.r.dialUp, 'EB9 a clean Build block gives the dial a step back only when it was run fed', [d0.st.program.volumeDial, d1.st.program.volumeDial]);
    expect(t0.st.settings.tmPct === 0.9 && t1.st.settings.tmPct === 0.875 && !t1.r.tmUp, 'EB9 and a lowered Training Max comes back only after a fed block', [t0.st.settings.tmPct, t1.st.settings.tmPct]);
    // the week is judged by what its sessions ran under, the next week by the setting as it stands
    const st = mk('deficit', { week: 3 }); const wk = weekOf(st, { difficulty: 1 }); st.settings.energy = ''; const r = E.weeklyReview(st, wk, wk);
    expect(r.setAdj.squat === 0 && r.setAdj.acc === 0 && r.log.filter(l => /no sets are added in a deficit\.$/.test(l)).length === 3 && st.program.blockDeficit === true, 'EB9 a week run in a deficit adds nothing and marks its block even if the setting was changed before its last review', r.log);
    const st2 = mk('', { week: 3 }); const wk2 = weekOf(st2, { difficulty: 1 }); wk2[0].energy = 'deficit'; const r2 = E.weeklyReview(st2, wk2, wk2);
    expect(r2.setAdj.squat === 0 && st2.program.macroDeficit === true, 'EB9 one session of the week in a deficit is enough', r2.setAdj);
    // an earned accessory set that is not being run is not "freed up" in a deficit
    const fl = (energy) => { const s3 = mk(energy, { week: 2, setAdj: { squat: 0, bench: 0, deadlift: 0, acc: 1 } }); const w3 = weekOf(s3, { delta: 2, difficulty: 3 }); return E.weeklyReview(s3, w3, w3); };
    expect(fl('').setAdj.acc === 0 && fl('').log.includes('Accessories: -1 set each to free up recovery.') && fl('deficit').setAdj.acc === 1 && !fl('deficit').log.some(l => /free up recovery/.test(l)), 'EB9 a flagged week takes the accessory set back at maintenance; in a deficit, where it is not run, the count is kept and nothing is said', [fl('').setAdj.acc, fl('deficit').setAdj.acc]);
    // the macro's mark ends with the macro, stall check or not
    const mac = mk('', { blockIdx: 1, week: 4, dayIdx: 3, macroPos: 3, variantSet: 'B', mesoCount: 5, stallMeso: 4, macroDeficit: true }, { settings: { includePeak: false, energy: '' } }); E.advanceDay(mac);
    expect(mac.program.macroDeficit === false && !!mac.program.special && mac.program.special.macroEnd === true, 'EB9 the macro\'s deficit mark is cleared at the macro\'s end even when the stall check does not run', [mac.program.macroDeficit, mac.program.special]);
    const mid = mk('', { blockIdx: 0, week: 5, dayIdx: 3, macroPos: 0, macroDeficit: true }); E.advanceDay(mid);
    expect(mid.program.macroDeficit === true, 'EB9 and it stays through a block change inside the macro', mid.program.macroDeficit); }
  // R2 (two independent reviews of the adjustment logic, 2026-12-15): what a set far from failure, a light day, a
  // stopped-short set, an unfinished exercise and the way out of a deficit may and may not do.
  { const tick = (sess, f) => { for (const e of sess.exercises) for (const x of e.sets) { x.done = true; x.actualW = x.w != null ? x.w : 50; x.actualReps = x.reps; if (x.kind !== 'warm' && e.lift) x.rpe = f(x, e); } return sess; };
    const day = (st, mode, f, extra) => tick(Object.assign(E.buildSession(st, mode), { id: 'r' + Math.round(st.program.week * 10 + st.program.dayIdx), ts: 5000 + st.program.week * 10 + st.program.dayIdx, date: '2026-12-1' + st.program.dayIdx, mesoCount: st.program.mesoCount, blockIdx: st.program.blockIdx, dayIdx: st.program.dayIdx, skippedSlots: [], post: { difficulty: 2 } }, extra || {}), f);
    const withEst = (st) => { for (const k of LIFTS3) st.lifts[k].est = st.lifts[k].oneRM; return st; };
    // a light day's sets, rated "6.5" or even 7.5, lower no max; missed reps on it still do
    const light = (rpe, miss) => { const st = withEst(mk('', { blockIdx: 1, week: 2, dayIdx: 0 })); const sx = day(st, 'light', () => rpe); if (miss) { const x = sx.exercises[0].sets.find(y => y.kind === 'work'); x.actualReps = x.reps - 2; x.rpe = 10; } const lines = E.calibrate(st, sx); return { sq: st.lifts.squat.oneRM, be: st.lifts.bench.oneRM, lines, drops: st.program.calibDrops }; };
    const l65 = light(6.5), l8 = light(8), lm = light(6.5, true);
    expect(l65.sq === 365 && l65.be === 255 && !l65.drops.squat && l65.lines.some(l => /^Squat: sets planned well short of failure, too easy to read; 1RM stays 365\.$/.test(l)), 'R2 a light Strength day rated 6.5 lowers no max (it read 257 on a 365 squat) and says the sets were planned well short of failure', l65);
    expect(l8.sq === 365 && l8.be === 255, 'R2 a light day lowers no max even when its sets are rated 8', l8);
    expect(lm.sq < 365, 'R2 missed reps on a light day still lower the max', lm);
    // a full day: a second lift planned under RPE 6.5 is read only when rated 7.5 or more
    const second = (rpe) => { const st = withEst(mk('', { blockIdx: 1, week: 1, dayIdx: 0 })); const sx = day(st, 'full', (x, e) => e.role === 'secondary' ? rpe : x.rpeTarget); E.calibrate(st, sx); return { be: st.lifts.bench.oneRM, target: sx.exercises[1].rpeTarget }; };
    expect(second(7).target < 6.5 && second(7).be === 255 && second(6.5).be === 255 && second(8.5).be < 255, 'R2 second-lift bench planned under RPE 6.5: rated 6.5 or 7 it is left out, rated 8.5 it lowers the max', [second(7), second(8.5)]);
    const main = (rpe) => { const st = withEst(mk('', { blockIdx: 0, week: 3, dayIdx: 0 })); const sx = day(st, 'full', (x, e) => e.role === 'primary' ? rpe : x.rpeTarget); E.calibrate(st, sx); return { sq: st.lifts.squat.oneRM, target: sx.exercises[0].rpeTarget }; };
    expect(main(10).target >= 6.5 && main(10).sq < 365, 'R2 a main lift planned at RPE 6.5 or more is read, and lowers the max when every set is a 10', main(10));
    // drops are counted once a week per lift for the "lowered twice" signal; the max itself follows each one
    { const st = withEst(mk('', { blockIdx: 0, week: 3, dayIdx: 0 })); const hard = (x, e) => e.lift === 'bench' ? Math.min(10, x.rpeTarget + 2) : x.rpeTarget;
      E.calibrate(st, day(st, 'full', hard)); const after1 = st.lifts.bench.oneRM; st.program.dayIdx = 1; E.calibrate(st, day(st, 'full', hard)); const after2 = st.lifts.bench.oneRM;
      expect(after1 < 255 && after2 < after1 && st.program.calibDrops.bench === 1, 'R2 two bad bench days in one week lower the max twice and count as one drop', [after1, after2, st.program.calibDrops]);
      st.program.week = 4; st.program.dayIdx = 0; E.calibrate(st, Object.assign(day(st, 'full', hard), { week: 4 }));
      expect(st.program.calibDrops.bench === 2, 'R2 a drop in the next week counts again', st.program.calibDrops);
      E.markReplayBase(st); expect(st.lifts.bench.dropKey === null, 'R2 a replay base clears the week it was counted in'); }
    // in-session: a first set stopped short counts in full; the stop reads the set logged last
    { const half = E.liftCorrection([{ w: 270, reps: 8, rpe: 9, first: true, planned: 8 }], 270, 8, 8), full = E.liftCorrection([{ w: 270, reps: 4, rpe: 8.5, first: true, planned: 8 }], 270, 8, 8);
      expect(half.conf === 0.5 && full.conf === 1 && Math.abs(full.w - Math.max(270 * E.TUNE.correction.floor, full.ideal)) < 1e-9 && full.w < 240, 'R2 a first set stopped at 4 of 8 at RPE 8.5 is clearly hard: it counts in full (235, not 250)', [half.conf, full.conf, Math.round(full.w)]);
      const rows = (t) => [{ w: 270, reps: 8, rpe: 8, first: true, planned: 8, at: t[0] }, { w: 260, reps: 8, rpe: 10, planned: 8, at: t[1] }, { w: 270, reps: 8, rpe: 10, planned: 8, at: t[2] }];
      expect(E.liftCorrection(rows([1, 3, 2]), 270, 8, 8).stop === true && E.liftCorrection(rows([1, 3, 2]), 270, 8, 8).why === 'over' && E.liftCorrection(rows([0, 0, 0]), 270, 8, 8).stop === false, 'R2 sets ticked out of order: the stop reads the one logged last (260 at RPE 10), not the last in the list', E.liftCorrection(rows([1, 3, 2]), 270, 8, 8)); }
    // weekly review: a set is earned on the lift's own day, done in full
    { const run = (tweak, prog) => { const st = mk('', Object.assign({ week: 3 }, prog || {})); const wk = weekOf(st, { difficulty: 1 }); tweak(wk); return E.weeklyReview(st, wk, wk); };
      const sqLine = (r) => r.log.find(l => l.startsWith('Squat'));
      expect(run(() => {}).setAdj.squat === 1, 'R2 the control: a perfect week 3 adds the squat set');
      const undone = run((wk) => { const x = wk[0].exercises[0].sets.filter(y => y.kind === 'work').pop(); x.done = false; x.rpe = null; });
      expect(undone.setAdj.squat === 0 && sqLine(undone) === 'Squat: recovering well, holding (sets were cut or left undone this week).' && undone.setAdj.bench === 1, 'R2 a squat set left undone: no squat set is added (the bench still earns its own)', undone.log);
      expect(run((wk) => { wk[2].exercises[1].autoStopped = true; wk[2].exercises[1].cut = 2; wk[2].exercises[1].sets.splice(-2, 2); }).setAdj.squat === 0 && run((wk) => { wk[2].exercises[1].del = 1; }).setAdj.squat === 0 && run((wk) => { wk[2].skippedSlots = ['squat_variation']; }).setAdj.squat === 0, 'R2 a fatigue stop, a removed set or a skip on the squat variation blocks the squat add as well');
      const lightMain = run((wk) => { wk[0].mode = 'light'; });
      expect(lightMain.setAdj.squat === 0 && sqLine(lightMain) === 'Squat: recovering well, holding (the main-lift day was light or skipped).', 'R2 the main day run light: the variation day alone earns no set', lightMain.log);
      // a review that asks for a deload adds nothing
      const reds = run((wk) => { for (const i of [1, 2, 3]) wk[i].readiness = { score: 30, color: 'red' }; }, { blockIdx: 1, week: 2 });
      expect(reds.suggestDeload && reds.setAdj.squat === 0 && reds.setAdj.bench === 0 && reds.setAdj.deadlift === 0 && reds.setAdj.acc === 0 && !reds.log.some(l => /\+1 set/.test(l)) && reds.log.filter(l => /no set is added in a week that shows this much fatigue\)\.$/.test(l)).length === 3, 'R2 a review that asks for a deload adds no set and says why', reds.log);
      const st0 = mk('', { blockIdx: 1, week: 2, lastAddWeek: { squat: 1 } }); const wk0 = weekOf(st0, { difficulty: 1 }); for (const i of [1, 2, 3]) wk0[i].readiness = { score: 30, color: 'red' }; E.weeklyReview(st0, wk0, wk0);
      expect(st0.program.lastAddWeek.squat === 1 && !('bench' in st0.program.lastAddWeek), 'R2 and the week of the last real add is left as it was', st0.program.lastAddWeek);
      // the add line says what next week holds
      const back = run(() => {}, { blockIdx: 1, week: 2, setAdj: { squat: 0, bench: -1, deadlift: 0, acc: 0 } });
      expect(back.setAdj.bench === 0 && /^Bench: \d+ -> \d+ sets next week \(.*the set that was cut comes back on each bench exercise\)\.$/.test(back.log.find(l => l.startsWith('Bench'))) && (() => { const m = /(\d+) -> (\d+)/.exec(back.log.find(l => l.startsWith('Bench'))); return m[2] - m[1] > 1; })(), 'R2 one step back from a cut is said as the sets it returns (more than one)', back.log);
      const floor = run(() => {}, { blockIdx: 1, week: 2, volumeDial: -2, setAdj: { squat: -1, bench: 0, deadlift: 0, acc: 0 } });
      expect(/^Squat: recovering well; sets stay at \d+ a week for now \(each exercise is at its floor of two\)\.$/.test(floor.log.find(l => l.startsWith('Squat'))), 'R2 at the dial\'s floor the step back adds no set yet, and the line says so', floor.log); }
    // the dial's line when a deficit already holds the barbell sets at two
    { const st = mk('deficit', { blockIdx: 0, week: 2, volumeDial: -1 }); const wk = weekOf(st, {}); wk.forEach(x => { x.readiness = { score: 40, color: 'yellow' }; }); const r = E.weeklyReview(st, wk, wk);
      expect(r.volumeDial === -2 && r.log.some(l => /^Volume dial -2: the barbell sets are already at two per exercise, so a set comes off each accessory/.test(l)) && !r.log.some(l => /(\d+) -> \1 barbell sets/.test(l)), 'R2 a dial step that changes no barbell set says what it does change', r.log); }
    // a deload taken early answers the flags and is not a clean block
    { const st = mk('', { blockIdx: 0, week: 3, dayIdx: 0, flags: { squat: 2, bench: 2, deadlift: 0 } }); E.startDeloadNow(st);
      expect(st.program.flags.squat === 1 && st.program.flags.bench === 1 && st.program.blockClean === false && st.program.special && st.program.special.type === 'deload', 'R2 an early deload leaves each flagged lift one flag and marks the block not clean', [st.program.flags, st.program.blockClean]);
      const last = mk('', { blockIdx: 0, week: 4, dayIdx: 1, setAdj: { squat: 1, bench: 0, deadlift: 0, acc: 0 }, runCeil: { squat: 1, bench: 1, deadlift: 1 } }); E.startDeloadNow(last); last.program.dayIdx = 3; E.advanceDay(last);
      expect(!(last.learned.build && last.learned.build.squat > 0), 'R2 a block ended by "Deload now" teaches the next run no extra set', last.learned); }
    // a block with no RPE on any set says so
    { const st = mk(''); const r = E.mesoReview(st, [], false); st.lifts.squat.rated = 3; const r2 = E.mesoReview(st, [], false);
      expect(/^No set had an RPE this block, so the maxes were not read and stay: squat 365, bench 255, deadlift 425\.$/.test(r.log[0]) && /^Maxes calibrate every session, so no reset: /.test(r2.log[0]), 'R2 the block-end line tells an unread block from a calibrated one', [r.log[0], r2.log[0]]); }
    // a removed accessory set holds the weight
    { const item = (del) => ({ load: 'machine', repRange: [12, 15], prevW: 90, del, sets: [1, 2].map(() => ({ kind: 'work', done: true, w: 90, reps: 12, actualReps: 15 })) });
      expect(E.accessoryProgress(mk(''), item(0)).weight === 95 && E.accessoryProgress(mk(''), item(1)).weight === 90, 'R2 two sets at the top with a third removed hold the accessory weight', E.accessoryProgress(mk(''), item(1))); }
    // leaving a deficit: earned sets are not brought back mid-block, and the deficit's set returns in two steps
    { const sets = (st) => LIFTS3.reduce((n, l) => n + E.weeklySets(st, l), 0);
      const st = mk('deficit', { blockIdx: 0, week: 3, dayIdx: 0, setAdj: { squat: 2, bench: 1, deadlift: 0, acc: 1 } }); st.sessions = [{ id: 'd1', ts: 1, date: '2026-12-01', energy: 'deficit', mesoCount: 0, blockIdx: 0, week: 2, dayIdx: 3, exercises: [] }];
      const inDeficit = sets(st), res = E.setEnergy(st, '', '2026-12-15');
      expect(inDeficit === 18 && res && res.eased && res.cleared && st.settings.energy === '' && st.settings.energySince === null && st.program.easeBack === 4 && st.program.setAdj.squat === 0 && st.program.setAdj.bench === 0 && st.program.setAdj.acc === 0, 'R2 leaving a deficit trained in: earned sets cleared, the easing pass set', [res, st.program.setAdj, st.program.easeBack]);
      const s0 = E.buildSession(st, 'full');
      expect(sets(st) === 21 && work(s0.exercises[0]).length === 4 && work(s0.exercises[1]).length === 3 && s0.notes.some(n => /^Easing back from the deficit/.test(n)), 'R2 the first pass back: 21 barbell sets (18 in the deficit, 24 written), main lifts whole, second lifts one short', [sets(st), s0.notes]);
      expect(E.weeklySetsWith(st, 'squat', { week: 4 }) === 8 && E.weeklySetsWith(st, 'squat', { week: 3 }) === 7, 'R2 a look at next week never carries this week\'s easing', [E.weeklySetsWith(st, 'squat', { week: 4 }), E.weeklySetsWith(st, 'squat', { week: 3 })]);
      for (let d = 0; d < 3; d++) E.advanceDay(st);
      expect(st.program.easeBack === 1 && st.program.dayIdx === 3, 'R2 each day done or skipped takes one off the pass', st.program.easeBack);
      E.advanceDay(st);
      expect(st.program.easeBack === 0 && sets(st) === 24 && !E.buildSession(st, 'full').notes.some(n => /Easing back/.test(n)), 'R2 after the pass the written week is whole: 18 -> 21 -> 24, no step over a fifth', sets(st));
      const none = mk('deficit', { blockIdx: 0, week: 3, setAdj: { squat: 2, bench: 0, deadlift: 0, acc: 0 } }), r2 = E.setEnergy(none, 'surplus', '2026-12-15');
      expect(r2 && !r2.eased && !r2.cleared && none.program.setAdj.squat === 2 && !none.program.easeBack && none.settings.energy === 'surplus' && none.settings.energySince === '2026-12-15', 'R2 a deficit switched off with nothing trained in it this block eases nothing and clears nothing', [r2, none.program.setAdj]);
      const dl = mk('deficit', { blockIdx: 0, week: 5, dayIdx: 0 }); dl.sessions = [{ id: 'd2', ts: 1, date: '2026-12-01', energy: 'deficit', mesoCount: 0, blockIdx: 0, week: 4, dayIdx: 3, exercises: [] }]; const r3 = E.setEnergy(dl, '', '2026-12-15');
      expect(r3 && !r3.eased && !dl.program.easeBack, 'R2 in a deload week there is nothing to ease', r3);
      expect(E.setEnergy(mk('deficit'), 'deficit', '2026-12-15') === null && E.setEnergy(mk(''), 'maintain', '2026-12-15') === null && E.setEnergy(mk(''), '<x>', '2026-12-15') === null, 'R2 the same setting again, or anything unknown from maintenance, changes nothing');
      const back = mk('', { easeBack: 3 }); E.setEnergy(back, 'deficit', '2026-12-15'); expect(back.program.easeBack === 3 && !E.buildSession(back, 'full').notes.some(n => /Easing back/.test(n)), 'R2 a deficit started again keeps the easing pass, unused, in case it was a mis-tap', back.program.easeBack); }
    // the sanitizer keeps the three new fields in range
    { const z = E.sanitizeState({ setupDone: true, lifts: { squat: { oneRM: 365, dropKey: '2-3' }, bench: { oneRM: 255, dropKey: 7 }, deadlift: { oneRM: 425 } }, program: { easeBack: 9 }, current: { id: 'c1', phase: 'lift', exercises: [{ ex: 'comp_squat', slotKey: 'squat_primary', lift: 'squat', role: 'primary', del: 2, sets: [{ kind: 'work', w: 300, reps: 5 }] }, { ex: 'comp_bench', slotKey: 'bench_secondary', lift: 'bench', role: 'secondary', del: 'x', sets: [{ kind: 'work', w: 200, reps: 5 }] }] } }, { trusted: true });
      expect(z.lifts.squat.dropKey === '2-3' && z.lifts.bench.dropKey === null && z.program.easeBack === 9 && z.current.exercises[0].del === 2 && z.current.exercises[1].del === 0, 'R2 sanitizer: dropKey a short string or null, easeBack a count of days, del a count', [z.lifts.squat.dropKey, z.lifts.bench.dropKey, z.program.easeBack, z.current.exercises.map(e => e.del)]);
      expect(!/"del"/.test(AC.pack(E.sanitizeState({ setupDone: true, lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, current: { id: 'c2', phase: 'lift', exercises: [{ ex: 'comp_squat', slotKey: 'squat_primary', lift: 'squat', role: 'primary', sets: [{ kind: 'work', w: 300, reps: 5 }] }] } }, { trusted: true }))), 'R2 a count of no removed sets is not stored'); }
  }
}
// ---- 2026-12-21: sustainable sets (SUS) and each variation's own ratio (RAT) ----
{
  const mk = (o, prog) => { const st = E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, ratio: {} }, o || {})); Object.assign(st.program, prog || {}); return st; };
  const work = (e) => e.sets.filter(x => x.kind === 'work');
  const half = (v) => Math.round(v * 2 + 1e-9) / 2;
  const U = E.TUNE.sustain;
  const LIFTS3 = ['squat', 'bench', 'deadlift'];
  // SUS1: in every training week outside the Peak, the last set of every barbell exercise is expected at the cap or under
  // (9, or 8.5 in a deficit, to the half point), unless the rule has already taken its two reps and 5% of load; reps
  // never rise over the scheme and never fall by more than two; a set's target is the chart's for the first plus the
  // expected rise, and never falls from one set to the next.
  { let n = 0, eased = 0, atLimit = 0, bad = null;
    for (const rm of [185, 250, 300, 337.5, 365, 450, 520]) for (const energy of ['', 'deficit', 'surplus']) for (const dial of [-1, 0, 1, 2]) for (const adj of [0, 1, 3]) for (const rs of [90, 120, 180, 240]) for (let b = 0; b < 2; b++) for (let wk = 1; wk <= E.BLOCKS[b].weeks; wk++) for (let d = 0; d < 4; d++) for (const mode of ['full', 'trim']) {
      const st = mk({ lifts: { squat: { oneRM: rm }, bench: { oneRM: rm * 0.72 }, deadlift: { oneRM: rm * 1.15 } }, settings: { energy, restPrimary: rs, restSecondary: rs } }, { blockIdx: b, week: wk, dayIdx: d, volumeDial: dial, setAdj: { squat: adj, bench: adj, deadlift: adj, acc: 0 } });
      const B = E.BLOCKS[b], cap = Math.min(energy === 'deficit' ? U.capDeficit : U.cap, (U.capByWeek[B.id] || [])[wk - 1] || 10);
      for (const e of E.buildSession(st, mode).exercises) { if (!e.lift || e.pctTM == null) continue; n++;
        const ws = work(e), k = ws.length, x = ws[0], one = st.lifts[e.lift].oneRM * E.EX[e.ex].mult, role = e.role === 'accessory' ? 'secondary' : e.role;
        const sch = (role === 'primary' && B.primaryByLift && B.primaryByLift[e.lift]) ? B.primaryByLift[e.lift][wk - 1] : (role === 'secondary' && B.secondaryByEx && B.secondaryByEx[e.ex]) ? B.secondaryByEx[e.ex][wk - 1] : B[role][wk - 1];
        const rise = E.setRise(x.reps, e.rest), first = 10 - E.expectedRIR(x.w / one, x.reps), last = first + rise * (k - 1);
        if (!ws.every(y => y.w === x.w && y.reps === x.reps)) bad = bad || { what: 'sets differ', ex: e.ex };
        if (x.reps > sch.reps || x.reps < Math.max(3, sch.reps - U.repsOff) && x.reps < sch.reps) bad = bad || { what: 'reps outside the scheme and two under it', rm, b, wk, d, ex: e.ex, reps: x.reps, sch: sch.reps };
        if (x.reps < sch.reps || /effort climbs set by set/.test(e.note || '')) eased++;
        if (half(last) > cap) { atLimit++; const intended = st.lifts[e.lift].tm * E.EX[e.ex].mult * (sch.pct * (mode === 'trim' ? E.TUNE.trim.load : 1));
          if (!(x.reps === Math.max(3, sch.reps - U.repsOff) || x.reps <= 3) || x.w > intended * 1.0001) bad = bad || { what: 'last set over the cap with reps or load still to give', rm, energy, dial, adj, rs, b, wk, d, mode, ex: e.ex, k, reps: x.reps, w: x.w, last }; }
        const t0 = Math.min(10, Math.max(5, half(first))); ws.forEach((y, i) => { const want = Math.min(10, Math.max(5, half(first + rise * i))), r = want - t0; // the rise on record is the step between the targets as shown
          if (y.rpeTarget !== want || (y.rise || 0) !== r || (i && y.rpeTarget < ws[i - 1].rpeTarget)) bad = bad || { what: 'a set target is not the first plus the rise', ex: e.ex, i, got: [y.rpeTarget, y.rise], want: [want, r] }; });
        if (e.rpeTarget !== x.rpeTarget) bad = bad || { what: 'the exercise target is not its first set\'s', ex: e.ex };
        if (ws.some((y, i) => (y.plus > 0 || y.ind) && (i !== k - 1 || e.role !== 'primary' || energy === 'deficit' || mode !== 'full'))) bad = bad || { what: 'bonus reps off the last set of a main lift on a full day', ex: e.ex };
        const lastPlus = ws[k - 1].plus || 0; if (lastPlus > 0 && half(last + lastPlus) > 9.5) bad = bad || { what: 'bonus reps past RPE 9', ex: e.ex, last, lastPlus };
      } }
    expect(!bad && n > 20000 && eased > 2000 && atLimit < n * 0.02, 'SUS1 every barbell exercise is planned by its last set: at the cap or under unless two reps and the load floor are spent, targets rise by the expected step, bonus reps only on a main lift\'s last set', bad || { n, eased, atLimit }); }
  // SUS2: the written Build block for a 337.5 / 287.5 / 377.5 lifter: 8s in week 1, a rep off the squat in weeks 2 and 3 and two in
  // week 4, as the last set reaches that week's cap, which climbs 8, 8.5, 9 (capByWeek, 2026-12-23); the deadlift's sixes and the
  // Strength block stand as written. No week's last set is planned easier than the week before's.
  { const st = mk({ lifts: { squat: { oneRM: 337.5 }, bench: { oneRM: 287.5 }, deadlift: { oneRM: 377.5 } } });
    const plan = (b, wk, d, i) => { Object.assign(st.program, { blockIdx: b, week: wk, dayIdx: d }); const e = E.buildSession(st, 'full').exercises[i], ws = work(e); return `${ws.length}x${ws[0].reps}@${ws[0].w} ${ws[0].rpeTarget}-${ws[ws.length - 1].rpeTarget}`; };
    const sq = [1, 2, 3, 4].map(w => plan(0, w, 0, 0)), dl = [1, 2, 3, 4].map(w => plan(0, w, 2, 0)), str = [1, 2, 3].map(w => plan(1, w, 0, 0));
    expect(/^3x8@/.test(sq[0]) && /^4x7@245 /.test(sq[1]) && /^4x7@250 /.test(sq[2]) && /^4x6@260 /.test(sq[3]) && sq.map(p => Number(p.split('-')[1])).join() === '7,8,8.5,9', 'SUS2 Build squat for a 337.5 max: 3x8, 4x7 at 245, 4x7 at 250, 4x6 at 260, the last set at RPE 7, 8, 8.5, then 9', sq);
    let dip = null; for (const rm of [185, 250, 300, 337.5, 365, 450, 520]) for (const adj of [0, 1]) { const s2 = mk({ lifts: { squat: { oneRM: rm }, bench: { oneRM: rm * 0.85 }, deadlift: { oneRM: rm * 1.12 } } }, { setAdj: { squat: adj, bench: adj, deadlift: adj, acc: 0 } }); for (const d of [0, 1, 2]) { let was = 0; for (let w = 1; w <= 4; w++) { Object.assign(s2.program, { week: w, dayIdx: d }); const t = work(E.buildSession(s2, 'full').exercises[0]).slice(-1)[0].rpeTarget; if (t < was - 0.5 || t > [9, 8, 8.5, 9][w - 1]) dip = dip || { rm, adj, d, w, t, was }; was = t; } } }
    expect(!dip, 'SUS2 the main lifts\' last set climbs through Build under the week\'s cap (never more than half a point back, where a rep or a plate step has to give)', dip);
    expect(/^3x6@270 5-6$/.test(dl[0]) && /^4x6@280 6-7.5$/.test(dl[1]) && /^4x5@290 6.5-7.5$/.test(dl[2]) && /^4x5@300 7.5-8.5$/.test(dl[3]) && /^4x5@/.test(str[0]) && /^4x4@/.test(str[1]) && /^3x3@/.test(str[2]), 'SUS2 the deadlift: sixes, then fives from week 3 (six at 290 would end at 9, over that week\'s 8.5); the Strength block stands as written', [dl, str]); }
  // SUS3: deload, easy, test and Peak weeks carry no rise: flat targets, the reps as written.
  { let bad = null;
    for (const prog of [{ blockIdx: 0, week: 5 }, { blockIdx: 1, week: 4 }, { blockIdx: 2, week: 1 }, { blockIdx: 2, week: 2 }, { blockIdx: 2, week: 3 }, { blockIdx: 0, week: 2, special: { type: 'rest', weeksLeft: 1, resumeDayIdx: 0 } }, { blockIdx: 0, week: 3, special: { type: 'deload', weeksLeft: 1, resumeDayIdx: 0 } }]) for (let d = 0; d < 4; d++) {
      const st = mk({ settings: { includePeak: true } }, Object.assign({ dayIdx: d }, prog));
      for (const e of E.buildSession(st, 'full').exercises) { if (!e.lift) continue; const ws = work(e); if (ws.some(y => y.rise > 0 || y.rpeTarget !== ws[0].rpeTarget) || /effort climbs/.test(e.note || '')) bad = bad || { prog, d, ex: e.ex }; } }
    expect(!bad, 'SUS3 deload, easy, test and Peak weeks are left as written: no rise, flat targets', bad); }
  // SUS4: reading. A set rated on its own (higher) target reads the same max as the first; the same ratings without the
  // rise on record read lower; missed reps are read as they are, with no allowance.
  { const st = mk(null, { blockIdx: 0, week: 3, dayIdx: 0 }); for (const k of LIFTS3) st.lifts[k].est = st.lifts[k].oneRM;
    const day = (f, strip) => { const s = E.buildSession(st, 'full'); Object.assign(s, { id: 'sus4', ts: 9000, date: '2026-12-20', mesoCount: 0, blockIdx: 0, dayIdx: 0, skippedSlots: [], post: { difficulty: 2 } }); for (const e of s.exercises) e.sets.forEach((x, i) => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (x.kind !== 'warm' && e.lift) f(x, e); if (strip) delete x.rise; }); return s; };
    const on = day((x) => { x.rpe = x.rpeTarget; }), flat = day((x) => { x.rpe = x.rpeTarget; }, true);
    const rOn = E.sessionEstimate(on, 'squat', 365, { detail: true }), rFlat = E.sessionEstimate(flat, 'squat', 365);
    const imp = rOn.sets.map(x => x.implied), wsq = work(on.exercises[0]);
    expect(wsq[wsq.length - 1].rpeTarget > wsq[0].rpeTarget && Math.max(...imp) / Math.min(...imp) < 1.012 && rFlat.est < rOn.est * 0.985, 'SUS4 sets rated on their rising targets all read the same max (to the half-point the targets are rounded to); without the rise the later sets read low', { imp, flat: rFlat.est });
    const miss = day((x, e) => { x.rpe = x.rpeTarget; if (e.role === 'primary' && x === work(e)[work(e).length - 1]) { x.actualReps = x.reps - 2; x.rpe = 10; } });
    const dm = E.sessionEstimate(miss, 'squat', 365, { detail: true }).sets.filter(x => x.missed)[0], xm = work(miss.exercises[0]).slice(-1)[0];
    expect(dm && Math.abs(dm.implied - E.e1rm(xm.w, xm.reps - 2, 10)) < 1e-6, 'SUS4 a set with missed reps is read as it is: no rise is taken out of a failure', dm);
    // in-session: the same rule. On-target ratings leave the weight alone; the rise on record is what makes them on target.
    const ev = (s2, withRise) => work(s2.exercises[0]).map((x, i) => ({ w: x.w, reps: x.reps, rpe: x.rpe, first: i === 0, missed: false, target: x.rpeTarget, rise: withRise ? (x.rise || 0) : 0, planned: x.reps }));
    const e0 = on.exercises[0], c1 = E.liftCorrection(ev(on, true), work(e0)[0].w, work(e0)[0].reps, e0.rpeTarget), c0 = E.liftCorrection(ev(on, false), work(e0)[0].w, work(e0)[0].reps, e0.rpeTarget);
    expect(Math.abs(c1.delta) < 0.012 && !c1.stop && c0.delta < c1.delta - 0.01, 'SUS4 in a session, sets on their own targets keep the weight; read without the rise they would have lowered it', [c1.delta, c0.delta]);
    const before = JSON.stringify(st.lifts); E.calibrate(st, on); expect(st.lifts.squat.oneRM === 365 && st.lifts.bench.oneRM === 255, 'SUS4 a session rated on target moves no max', [before, st.lifts.squat.oneRM, st.lifts.bench.oneRM]); }
  // SUS5: the rise itself: half a point a set, 0.6 on a rest under 150 s, three quarters of either for sets of five or fewer.
  expect(E.setRise(8, 180) === 0.5 && E.setRise(8, 120) === 0.6 && Math.abs(E.setRise(5, 240) - 0.375) < 1e-9 && Math.abs(E.setRise(4, 120) - 0.45) < 1e-9 && E.setRise(6, 150) === 0.5, 'SUS5 the expected rise per set by reps and rest', [E.setRise(8, 180), E.setRise(8, 120), E.setRise(5, 240), E.setRise(4, 120)]);

  // RAT: a variation's own ratio. A session of one exercise, every set done as given.
  const sess = (st, mode, f, extra) => { const s = E.buildSession(st, mode || 'full'); Object.assign(s, { id: 'rat' + Math.round(rnd() * 1e9), ts: 7000 + st.program.week * 10 + st.program.dayIdx, date: '2026-12-1' + st.program.dayIdx, mesoCount: st.program.mesoCount, blockIdx: st.program.blockIdx, dayIdx: st.program.dayIdx, week: st.program.week, skippedSlots: [], post: { difficulty: 2 } }, extra || {}); for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (x.kind !== 'warm' && e.lift) { x.rpe = x.rpeTarget; f && f(x, e, work(e).indexOf(x)); } } return s; };
  const ohpOf = (s) => s.exercises.find(e => e.ex === 'ohp'), day4 = { blockIdx: 0, week: 3, dayIdx: 3 };
  // RAT1: the owner's case. Bench 287.5; the overhead press planned from 62% of it fails its second set week after week.
  { const st = mk({ lifts: { squat: { oneRM: 337.5 }, bench: { oneRM: 287.5 }, deadlift: { oneRM: 377.5 } } }, day4);
    const w0 = work(ohpOf(E.buildSession(st, 'full')))[0].w;
    const s1 = sess(st, 'full', (x, e, i) => { if (e.ex === 'ohp' && i === 1) { x.actualReps = x.reps - 1; x.rpe = 10; } if (e.ex === 'ohp' && i > 1) x.done = false; });
    const before = JSON.stringify(s1), lines = E.calibrate(st, s1), f1 = E.ratioOf(st, 'ohp');
    expect(f1 < 1 && f1 >= 0.95 - 1e-9 && st.lifts.bench.oneRM === 287.5 && JSON.stringify(s1) === before, 'RAT1 a missed overhead press lowers its own ratio (5% a session at most), not the bench max, and nothing is written to the session', { f1, bench: st.lifts.bench.oneRM });
    expect(lines.some(l => /^Overhead Press: now loaded as \d+% of your bench, was 62% \(your sets read about \d+\)\.$/.test(l)), 'RAT1 the log says what the overhead press is now loaded as', lines);
    const w1 = work(ohpOf(E.buildSession(st, 'full')))[0].w;
    expect(w1 < w0 && Math.abs(E.multOf(st, 'ohp') - 0.62 * f1) < 1e-9 && E.multOf(st, 'comp_bench') === 1 && ohpOf(E.buildSession(st, 'full')).mult === Math.round(0.62 * f1 * 10000) / 10000, 'RAT1 the next overhead press is planned from the lifter\'s own ratio, lighter, and says which multiplier it used', { w0, w1 });
    // it keeps following while the sets keep failing, and stops at the bound
    for (let i = 0; i < 12; i++) E.calibrate(st, sess(st, 'full', (x, e) => { if (e.ex === 'ohp') { x.actualReps = Math.max(1, x.reps - 3); x.rpe = 10; } }));
    expect(E.ratioOf(st, 'ohp') === E.TUNE.ratio.min, 'RAT1 the ratio stops at its lower bound (80% of the catalog\'s)', E.ratioOf(st, 'ohp')); }
  // RAT2: a rise is slow (half way, 2.5% at most), needs two sets with one near failure and no miss; on-target sets move nothing;
  // a light session teaches nothing; a competition lift has no ratio.
  { const st = mk(null, day4); E.calibrate(st, sess(st)); expect(!Object.keys(st.ratio).length, 'RAT2 sets on target leave every ratio alone', st.ratio);
    const up = mk(null, day4); E.calibrate(up, sess(up, 'full', (x, e) => { if (e.ex === 'ohp') x.actualW = E.loadRound(up, x.w * 1.08); }));
    expect(E.ratioOf(up, 'ohp') > 1 && E.ratioOf(up, 'ohp') <= 1.025 + 1e-9, 'RAT2 an overhead press lifted 8% over its plan at the planned effort raises its ratio by 2.5% at most', E.ratioOf(up, 'ohp'));
    const lt = mk(null, day4); E.calibrate(lt, sess(lt, 'light', (x, e) => { if (e.ex === 'ohp') x.rpe = 9.5; })); expect(E.ratioOf(lt, 'ohp') === 1, 'RAT2 a light session teaches no ratio', lt.ratio);
    const cp = mk(null, { blockIdx: 0, week: 3, dayIdx: 1 }); E.calibrate(cp, sess(cp, 'full', (x, e) => { if (e.role === 'primary') x.rpe = 10; })); expect(!cp.ratio.comp_bench && Object.keys(cp.ratio).every(k => !k.startsWith('comp_')), 'RAT2 the competition lift itself never gets a ratio', cp.ratio); }
  // RAT3: a close variation (it also reads the lift's max): a low day moves the ratio half way and the max sees the rest, so the
  // max falls less than it did when the catalog's multiplier took all the blame.
  { const run = (learn) => { const st = mk(null, { blockIdx: 0, week: 3, dayIdx: 3 }); for (const k of LIFTS3) st.lifts[k].est = st.lifts[k].oneRM; const s = sess(st, 'full', (x, e) => { if (e.ex === 'close_grip') x.rpe = Math.min(10, x.rpeTarget + 2); }); if (!learn) { const keep = E.TUNE.ratio.downAt; E.TUNE.ratio.downAt = 0; E.calibrate(st, s); E.TUNE.ratio.downAt = keep; } else E.calibrate(st, s); return { f: E.ratioOf(st, 'close_grip'), bench: st.lifts.bench.oneRM }; };
    const a = run(true), b = run(false);
    expect(a.f < 1 && a.f >= 0.95 - 1e-9 && b.f === 1 && a.bench >= b.bench && b.bench < 255, 'RAT3 a hard close-grip day: the ratio takes half, the bench max falls less than without it', [a, b]); }
  // RAT4: a log from before ratios existed is read once, oldest first; the sanitizer keeps what is stored, seeds what is not,
  // and bounds what it is given; a block replay starts from the ratios the block began with.
  { const st = mk({ lifts: { squat: { oneRM: 337.5 }, bench: { oneRM: 287.5 }, deadlift: { oneRM: 377.5 } } }, day4); const log = [];
    for (let i = 0; i < 3; i++) { const s = sess(st, 'full', (x, e, j) => { if (e.ex === 'ohp' && j === 1) { x.actualReps = x.reps - 1; x.rpe = 10; } }); s.id = 'old' + i; s.ts = 100 + i; s.calib = { squat: [337.5, 337.5], bench: [287.5, 287.5], deadlift: [377.5, 377.5] }; log.push(JSON.parse(JSON.stringify(s))); }
    const raw = JSON.parse(JSON.stringify(st)); delete raw.ratio; raw.sessions = log;
    const seeded = E.sanitizeState(JSON.parse(JSON.stringify(raw)));
    expect(seeded.ratio.ohp && seeded.ratio.ohp.f < 0.97 && seeded.ratio.ohp.f >= 0.9 && seeded.ratio.ohp.base === undefined && JSON.stringify(seeded.sessions.map(s => s.exercises.map(e => e.mult))) === JSON.stringify(log.map(s => s.exercises.map(() => undefined))), 'RAT4 a state saved before ratios existed has them read from its log (one learned inside the current block has no block-start value), and the log is left as written', seeded.ratio);
    const again = E.sanitizeState(JSON.parse(AC.pack(seeded)));
    expect(JSON.stringify(again.ratio) === JSON.stringify(seeded.ratio), 'RAT4 stored ratios survive a save and load unchanged (never seeded twice)', [again.ratio, seeded.ratio]);
    const wild = E.sanitizeState(Object.assign(JSON.parse(JSON.stringify(raw)), { ratio: { ohp: { f: 0.2, n: -3, base: 9 }, comp_bench: { f: 0.9 }, bogus: { f: 0.9 }, rdl: { f: 'x' }, close_grip: { f: 1.5 }, lat_pulldown: { f: 0.9 } } }));
    expect(wild.ratio.ohp.f === E.TUNE.ratio.min && wild.ratio.ohp.base === E.TUNE.ratio.max && wild.ratio.ohp.n === 0 && wild.ratio.close_grip.f === E.TUNE.ratio.max && !wild.ratio.comp_bench && !wild.ratio.bogus && !wild.ratio.rdl && !wild.ratio.lat_pulldown, 'RAT4 the sanitizer bounds a ratio and drops what cannot have one', wild.ratio);
    const rp = mk(null, day4); rp.ratio = { ohp: { f: 0.9, n: 2, base: 0.94 }, rdl: { f: 1.05, n: 1 } }; E.resetRatiosToBase(rp);
    expect(rp.ratio.ohp.f === 0.94 && !rp.ratio.rdl, 'RAT4 a block replay starts from the ratios the block began with (one learned inside the block starts over)', rp.ratio);
    E.markReplayBase(seeded); expect(seeded.ratio.ohp.base === seeded.ratio.ohp.f, 'RAT4 a block start records each ratio as the replay\'s starting point', seeded.ratio);
    const cur = E.sanitizeState({ setupDone: true, lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, ratio: {}, current: { id: 'c9', phase: 'lift', exercises: [{ ex: 'ohp', slotKey: 'press_secondary', lift: 'bench', role: 'secondary', mult: 0.57, pctTM: 0.8, sets: [{ kind: 'work', w: 100, reps: 8, rise: 0.6 }, { kind: 'warm', w: 45, reps: 8, rise: 0.6 }, { kind: 'work', w: 100, reps: 8, rise: 99 }] }, { ex: 'comp_bench', slotKey: 'bench_primary', lift: 'bench', role: 'primary', mult: 0.9, sets: [{ kind: 'work', w: 100, reps: 8 }] }] } });
    const cs = cur.current.exercises;
    expect(cs[0].mult === 0.57 && cs[0].sets[0].rise === 0.6 && cs[0].sets[1].rise === undefined && cs[0].sets[2].rise === 5 && cs[1].mult === undefined, 'RAT4 the sanitizer keeps a set\'s rise (work sets, 0-5) and a variation\'s multiplier, never a competition lift\'s', [cs[0].mult, cs[0].sets.map(x => x.rise), cs[1].mult]); }
}
// ---- 2026-12-21, from the independent review of the change (REV) ----
{
  const LIFTS3 = ['squat', 'bench', 'deadlift'];
  const mk = (o, prog) => { const st = E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, ratio: {} }, o || {})); Object.assign(st.program, prog || {}); for (const k of LIFTS3) st.lifts[k].est = st.lifts[k].oneRM; return st; };
  const work = (e) => e.sets.filter(x => x.kind === 'work');
  const day = (st, f, strip) => { const s = E.buildSession(st, 'full'); Object.assign(s, { id: 'rev' + Math.round(rnd() * 1e9), ts: 9500 + st.program.week * 10 + st.program.dayIdx, date: '2026-12-2' + st.program.dayIdx, mesoCount: 0, blockIdx: st.program.blockIdx, dayIdx: st.program.dayIdx, week: st.program.week, skippedSlots: [], post: { difficulty: 2 }, soreness: { legs: 2, push: 2, hinge: 2 }, readiness: { score: 70, color: 'green' } }); for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (x.kind !== 'warm' && e.lift) { x.rpe = x.rpeTarget; f && f(x, e, work(e).indexOf(x)); } if (strip) delete x.rise; } return s; };
  // REV1: the rise is an allowance, never a credit. A lifter who rates every set like the first is read exactly as if no rise
  // were on record: the same estimate, no weight added in the session, "on target" in the weekly review, no max moved.
  { const st = mk(null, { blockIdx: 0, week: 3, dayIdx: 0 });
    const flatF = (x, e) => { x.rpe = e.rpeTarget; }, flat = day(st, flatF), bare = day(st, flatF, true);
    const a = E.sessionEstimate(flat, 'squat', 365), b = E.sessionEstimate(bare, 'squat', 365);
    expect(work(flat.exercises[0]).some(x => x.rise > 0) && Math.abs(a.est - b.est) < 1e-9, 'REV1 sets all rated like the first read the same max with the rise on record as without it', [a.est, b.est]);
    const e0 = flat.exercises[0], ev = work(e0).map((x, i) => ({ w: x.w, reps: x.reps, rpe: x.rpe, first: i === 0, missed: false, target: x.rpeTarget, rise: x.rise || 0, planned: x.reps }));
    const c = E.liftCorrection(ev, work(e0)[0].w, work(e0)[0].reps, e0.rpeTarget);
    expect(Math.abs(c.delta) < 1e-9 && !c.stop, 'REV1 in the session they leave the weight where it is (they used to add a plate step)', c.delta);
    st.program.dayIdx = 3; const wk = [0, 1, 2, 3].map(d => { st.program.dayIdx = d; return day(st, flatF); }); st.program.dayIdx = 3;
    const rv = E.weeklyReview(st, wk, wk);
    expect(rv.log.filter(l => /^(Squat|Bench|Deadlift):/.test(l)).every(l => /main sets on target/.test(l) && !/felt easier/.test(l)), 'REV1 the weekly review reads them as on target, not as easier than planned', rv.log);
    const m0 = JSON.stringify(LIFTS3.map(k => st.lifts[k].oneRM)); for (const s of wk) E.calibrate(st, s);
    expect(JSON.stringify(LIFTS3.map(k => st.lifts[k].oneRM)) === m0 && !Object.keys(st.ratio).length, 'REV1 and a week of them moves no max and no ratio', [m0, LIFTS3.map(k => st.lifts[k].oneRM), st.ratio]);
    expect(E.freshRpe(8.5, 1.5, 7) === 7 && E.freshRpe(7, 1.5, 7) === 7 && E.freshRpe(9.5, 1, 7) === 8.5 && E.freshRpe(6.5, 1, 8) === 6.5 && E.freshRpe(8, 0, 7) === 8 && E.freshRpe(8, 1, undefined) === 8, 'REV1 freshRpe: on target reads as the first set, flat reads flat, over target reads over, never under the rating given'); }
  // REV2: the fatigue stop still fires on a later set. Against its own higher target "two over" could not be rated, so a
  // 9.5 after the weight has already come down always counts.
  { const rows = [{ w: 260, reps: 8, rpe: 7, first: true, target: 7, rise: 0, planned: 8 }, { w: 260, reps: 8, rpe: 8.5, first: false, target: 7.5, rise: 0.5, planned: 8 }, { w: 250, reps: 8, rpe: 9.5, first: false, target: 8, rise: 1, planned: 8 }];
    const c = E.liftCorrection(rows, 260, 8, 7), ok = E.liftCorrection(rows.slice(0, 2).concat([Object.assign({}, rows[2], { rpe: 9 })]), 260, 8, 7);
    expect(c.stop && c.why === 'over' && !ok.stop, 'REV2 a third set rated 9.5 after a correction down stops the exercise; 9 against a target of 8 does not', [c.why, ok.stop]); }
  // REV3: one bad day is counted once. Where the lift's max fell in the same session, a ratio learned from it gives back what
  // the max already took: max x ratio lands on what the variation read, no lower.
  { const st = mk(); st.ratio = { ohp: { f: 0.95, n: 1 }, rdl: { f: 0.96, n: 3, base: 1 } }; st.lifts.bench.oneRM = 242.5;
    const lines = E.settleRatios(st, [{ ex: 'ohp', lift: 'bench', was: 1, had: {}, obs: 0.94, cur: 255, est: 240 }]);
    expect(Math.abs(st.ratio.ohp.f - Math.round(0.94 * 255 / 242.5 * 1000) / 1000) < 1e-9 && st.ratio.ohp.f > 0.95 && lines.length === 1, 'REV3 the bench max fell 5% in the same session: the overhead press ratio keeps only what is left to explain', [st.ratio.ohp, lines]);
    st.ratio.ohp = { f: 0.95, n: 1 }; E.settleRatios(st, [{ ex: 'ohp', lift: 'bench', was: 1, had: {}, obs: 0.951, cur: 255, est: 242 }]);
    expect(!st.ratio.ohp, 'REV3 when the max took all of it the ratio is back where it was (none on record)', st.ratio);
    st.lifts.bench.oneRM = 255; st.ratio.ohp = { f: 0.95, n: 1 }; E.settleRatios(st, [{ ex: 'ohp', lift: 'bench', was: 1, had: {}, obs: 0.94, cur: 255, est: 240 }]);
    expect(st.ratio.ohp.f === 0.95, 'REV3 with the max unmoved the ratio stands as learned', st.ratio.ohp);
    // whole path: a lifter 5% under the book on the bench-variation day ends with max x ratio no lower than the sets read
    const t = mk(null, { blockIdx: 0, week: 3, dayIdx: 3 }), s = day(t, (x, e) => { if (e.lift === 'bench') x.rpe = Math.min(10, x.rpeTarget + 1.5); });
    const before = t.lifts.bench.oneRM, obs = {}; for (const e of s.exercises) if (e.lift === 'bench') obs[e.ex] = E.sessionEstimate(s, 'bench', before, { only: e }).est / before;
    E.calibrate(t, s);
    expect(Object.keys(obs).every(k => t.lifts.bench.oneRM * E.ratioOf(t, k) >= obs[k] * before * 0.994) && Object.keys(obs).length >= 2 && Object.keys(t.ratio).length >= 1, 'REV3 after a hard bench-variation day no variation is assumed weaker than its own sets read (to the rounding of the max)', { bench: t.lifts.bench.oneRM, ratio: t.ratio, obs }); }
  // REV4: with calibration off nothing is read from the sets, the ratios included: a log is not turned into ratios on load.
  { const st = mk(null, { blockIdx: 0, week: 3, dayIdx: 3 }), log = [];
    for (let i = 0; i < 3; i++) { const s = day(st, (x, e, j) => { if (e.ex === 'ohp' && j === 1) { x.actualReps = x.reps - 2; x.rpe = 10; } }); s.id = 'off' + i; s.ts = 200 + i; log.push(JSON.parse(JSON.stringify(s))); }
    const raw = JSON.parse(JSON.stringify(st)); delete raw.ratio; raw.sessions = log;
    const on = E.sanitizeState(JSON.parse(JSON.stringify(raw))), off = E.sanitizeState(Object.assign(JSON.parse(JSON.stringify(raw)), { settings: Object.assign({}, raw.settings, { autoCalibrate: false }) }));
    expect(on.ratio.ohp && on.ratio.ohp.f < 1 && !Object.keys(off.ratio).length, 'REV4 calibration off: no ratio is seeded from the log (on: it is)', [on.ratio, off.ratio]); }
  // REV5: easing the load stops at the first plate step that holds the cap, and the opener's note keeps the easing note.
  { let n = 0, bad = null; const U = E.TUNE.sustain, half = (v) => Math.round(v * 2 + 1e-9) / 2;
    for (const rm of [225, 300, 365, 450]) for (const dial of [1, 2]) for (const adj of [2, 3]) for (let b = 0; b < 2; b++) for (let wk = 1; wk <= E.BLOCKS[b].weeks; wk++) for (let d = 0; d < 4; d++) {
      const st = mk({ lifts: { squat: { oneRM: rm }, bench: { oneRM: rm * 0.7 }, deadlift: { oneRM: rm * 1.15 } } }, { blockIdx: b, week: wk, dayIdx: d, volumeDial: dial, setAdj: { squat: adj, bench: adj, deadlift: adj, acc: 0 } });
      for (const e of E.buildSession(st, 'full').exercises) { if (!e.lift || e.pctTM == null || !/lb, not/.test(e.note || '')) continue; n++;
        const ws = work(e), x = ws[0], one = st.lifts[e.lift].oneRM * E.EX[e.ex].mult, up = E.loadRound(st, x.w + st.settings.increment);
        const lastAt = (w) => 10 - E.expectedRIR(w / one, x.reps) + E.setRise(x.reps, e.rest) * (ws.length - 1);
        if (half(lastAt(up)) <= Math.min(U.cap, (U.capByWeek[E.BLOCKS[b].id] || [])[wk - 1] || Infinity)) bad = bad || { what: 'eased a plate step more than the cap needs', rm, dial, adj, b, wk, d, ex: e.ex, w: x.w, up };
        if (Math.abs(E.loadRound(st, st.lifts[e.lift].tm * E.EX[e.ex].mult * x.pct) - x.w) > 1e-9) bad = bad || { what: 'pct does not give back the eased weight', ex: e.ex, w: x.w, pct: x.pct };
        if (ws.length && e.sets.some(y => y.kind === 'single') && !/^Opener: .* lb, not \d/.test(e.note)) bad = bad || { what: 'the opener note lost the easing note', note: e.note }; } }
    expect(!bad && n > 20, 'REV5 an eased load is the heaviest plate step that holds the cap, its pct gives the same weight back, and an opener keeps both notes', bad || n); }
}
// ---- 2026-12-22: the accessory rep goal (ACC), half the late-block allowance in a deficit (ALW), the easing step on coarse plates (PLT) ----
{
  const mk = (acc, program, settings) => { const st = E.sanitizeState({ lifts: { squat: { oneRM: 337.5 }, bench: { oneRM: 287.5 }, deadlift: { oneRM: 377.5 } }, setupDone: true, settings: Object.assign({}, settings || {}), acc: acc || {}, program: program || {} }); return st; };
  const item = (reps, w, o) => { o = o || {}; const low = o.low || 12, plan = o.plan || low, top = E.accTop(w, 5, low); return { load: 'machine', repRange: [low, o.top || top], cut: o.cut || 0, sets: reps.map((r, i) => ({ kind: 'work', done: r != null, w: Array.isArray(o.ws) ? o.ws[i] : w, reps: plan, actualReps: r, rpe: o.rpe ? o.rpe[i] : 8 })) }; };
  const next = (reps, w, o) => { const p = E.accessoryProgress(mk(), item(reps, w, o)); return p && [p.weight, p.goal]; };
  const is = (got, want, what) => expect(JSON.stringify(got) === JSON.stringify(want), 'ACC ' + what, { got, want });
  is(next([12, 12, 12], 80), [80, 13], 'every set done as planned: one more rep next time');
  is(next([14, 13, 13], 80), [80, 14], 'the weakest set sets the goal');
  is(next([14, 14, 14], 80, { plan: 14 }), [80, 15], 'the goal climbs to the top of the range');
  is(next([15, 15, 15], 80, { plan: 15 }), [85, 12], 'all at the top: more weight, from the bottom of the range');
  is(next([13, 13, 13], 80, { plan: 13, rpe: [8, 8, 9] }), [80, 13], 'a set rated 9 keeps the goal');
  is(next([13, 13, 13], 80, { plan: 13, rpe: [8, 9, 9.5] }), [80, 12], 'a set rated 9.5 takes a rep off');
  is(next([14, 14, 13], 80, { plan: 14 }), [80, 12], 'a set short of its goal takes a rep off what it made');
  is(next([13, 13, null], 80, { plan: 13 }), [80, 13], 'a set left undone keeps the goal');
  is(next([13, 13], 80, { plan: 13, cut: 1 }), [80, 13], 'a set cut keeps the goal');
  is(next([12, 12, 12], 80, { rpe: [null, null, null] }), [80, 13], 'no RPE: the reps alone move it');
  is(next([12, 12, 12], 80, { ws: [80, 80, 70] }), [80, 12], 'a set lifted lighter keeps the goal: not every set was done at the weight');
  is(next([12, 11, 10], 80), [75, 12], 'under the range: one step lighter, at reps no harder than these were');
  { const p = next([11, 11, 11], 50); expect(p[0] === 45 && p[1] === 13, 'ACC where a step is a big one the lighter weight starts higher up the range (50 x 11 is as hard as 45 x 15.6; two reps are left)', p); }
  // The top of the range is wider where a step is a big jump, and never puts the next weight out of reach.
  is([25, 45, 60, 80, 140].map(w => E.accTop(w, 5, 12)), [20, 17, 16, 15, 15], 'the reps that earn weight: 15, more under 70 lb, 20 at most');
  { let bad = null; for (let w = 5; w <= 300; w += 5) for (const low of [8, 10, 12]) for (const st of [2.5, 5]) { const t = E.accTop(w, st, low); if (t < low + 3 || t > low + 8 || (t < low + 8 && w * (1 + t / 30) < (w + st) * (1 + low / 30) - 1e-6)) bad = bad || [w, low, st, t]; } expect(!bad, 'ACC at the top of the range the next weight is reachable at the bottom of it (or the range is at its widest)', bad); }
  is([E.accTop(null, 5, 12), E.accTop(0, 5, 12)], [15, 15], 'no weight yet: three over the bottom');
  // The plan writes the goal.
  const curl = (acc, program, mode, settings) => { const st = mk(acc, Object.assign({ dayIdx: 0 }, program || {}), settings); return E.buildSession(st, mode || 'full').exercises.find(e => e.ex === 'leg_curl'); };
  const A = (o) => ({ leg_curl: Object.assign({ weight: 80, updated: '2026-12-14', reps: 12 }, o || {}) });
  const rp = (e) => [e.sets[0].w, e.sets.map(x => x.reps).join(), e.repRange.join('-')];
  is(rp(curl(A({ goal: 14 }), { week: 2 })), [80, '14,14,14', '12-15'], 'the session plans the goal on every set');
  is(rp(curl({ leg_curl: { weight: 45, updated: null, reps: 12 } }, { week: 2 })), [45, '12,12,12', '12-17'], 'a light weight is planned on its wider range');
  is(E.buildSession(mk({}, { week: 2, dayIdx: 0 }), 'full').exercises.find(e => e.load === 'bw').repRange, [12, 15], 'bodyweight work keeps the plain range');
  is(rp(curl(A(), { week: 2 })), [80, '12,12,12', '12-15'], 'no goal on record (a log from before): the bottom of the range, as before');
  is(rp(curl(A({ goal: 14 }), { week: 2 }, 'trim')), [80, '14,14,14', '12-15'], 'a trimmed day keeps it');
  is(curl(A({ goal: 14 }), { week: 2 }, 'light').sets[0].reps, 12, 'a light day does not climb');
  is(curl(A({ goal: 14 }), { week: 5 }).sets[0].reps, 12, 'nor does a deload');
  is(rp(curl(A({ goal: 14 }), { blockIdx: 1, week: 1 })), [85, '12,12', '10-13'], 'another block starts as far up its own range, at the converted weight');
  is(curl(A({ goal: 40 }), { week: 2 }).sets[0].reps, 15, 'a goal never passes the top');
  is(E.accessoryProgress(mk(), { load: 'bw', repRange: [12, 15], sets: [{ done: true, w: null, reps: 12, actualReps: 12 }] }), null, 'bodyweight work is left alone');
  // Storage and the layoff.
  is(mk(A({ goal: 14 })).acc.leg_curl, { weight: 80, updated: '2026-12-14', reps: 12, goal: 14 }, 'the goal survives a reload');
  is(['x', -3, 12, 9, null].map(g => 'goal' in mk(A({ goal: g })).acc.leg_curl), [false, false, false, false, false], 'a goal that is not above the range is dropped');
  { const st = mk(A({ goal: 14 })); E.layoffAdjust(st, 8); is(st.acc.leg_curl, { weight: 80, updated: '2026-12-14', reps: 12 }, 'a week off starts the range again at the same weight'); }
  // A lifter who does exactly what is written now moves: the old plan wrote 12s for ever.
  { const st = mk(A(), { week: 2 }); const seen = []; for (let i = 0; i < 6; i++) { const e = E.buildSession(st, 'full').exercises.find(x => x.ex === 'leg_curl'); seen.push(e.sets[0].w + 'x' + e.sets[0].reps); const p = E.accessoryProgress(st, { load: e.load, repRange: e.repRange, sets: e.sets.map(x => ({ kind: 'work', done: true, w: x.w, reps: x.reps, actualReps: x.reps, rpe: 8 })) }); st.acc.leg_curl = { weight: p.weight, updated: null, reps: 12, goal: p.goal }; }
    is(seen, ['80x12', '80x13', '80x14', '80x15', '85x12', '85x13'], 'the plan itself climbs the range, then the weight'); }

  // ALW: a deficit keeps half of the late-block allowance; ratings on target no longer raise a max there, honest easy ones do.
  is([1, 2, 3, 4].map(w => Math.round(E.fatigueAllowance({ blockIdx: 0, week: w, energy: 'deficit' }) * 1e4)), [0, 50, 100, 150], 'ALW half the allowance in a deficit');
  is([1, 4].map(w => E.fatigueAllowance({ blockIdx: 0, week: w, energy: 'surplus' })), [0, 0.03], 'ALW the whole of it in a surplus');
  { const go = (energy, off) => { const st = mk({}, { blockIdx: 0, week: 4, dayIdx: 1 }, { energy }); st.lifts.bench.est = 290.7;
      const s = E.buildSession(st, 'full'); Object.assign(s, { blockIdx: 0, mesoCount: 1, dayIdx: 1, date: '2026-12-22', ts: 9, skippedSlots: [], post: { difficulty: 2 } }); for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (x.kind !== 'warm') x.rpe = (x.rpeTarget || 8) + off; }
      E.calibrate(st, s); return st.lifts.bench.oneRM; };
    is([go('deficit', 0), go('', 0)], [287.5, 292.5], 'ALW the last Build week rated on target: held in a deficit, a step up when fed');
    expect(go('deficit', -1) > 287.5, 'ALW sets rated easier than planned still raise the max in a deficit', go('deficit', -1)); }
  // PLT: with only 45s and 35s the next total under 295 is 275: one step down rounded straight back to 295, and the last set stayed over its cap.
  { const st = E.sanitizeState({ lifts: { squat: { oneRM: 335 }, bench: { oneRM: 235 }, deadlift: { oneRM: 400 } }, setupDone: true, settings: { plates: [45, 35], increment: 10 } }); Object.assign(st.program, { blockIdx: 1, week: 3, dayIdx: 0 });
    const e = E.buildSession(st, 'full').exercises[0], ws = e.sets.filter(x => x.kind === 'work');
    expect(ws[0].w === 275 && ws[ws.length - 1].rpeTarget <= 9 && /275 lb, not 295/.test(e.note), 'PLT the load eases across a gap in the plates (295 to 275), so the last triple holds its cap (it was planned at RPE 9.5)', [ws[0].w, ws.map(x => x.rpeTarget), e.note]); }
  // The goal across blocks keeps the effort, not only the place in the range.
  { const reps = (acc, program) => curl(acc, program).sets[0]; const L = (o) => ({ leg_curl: Object.assign({ weight: 25, updated: null, reps: 8, goal: 14 }, o || {}) });
    const x = reps(L(), { week: 2 }); is([x.w, x.reps], [25, 14], '25 x 14 in Strength opens Build as 25 x 14, not 25 x 18');
    let bad = null; for (let w = 10; w <= 200; w += 5) for (const from of [8, 10, 12]) for (let g = from + 1; g <= E.accTop(w, 5, from); g++) for (const [b, wk, low] of [[0, 2, 12], [1, 1, 10], [1, 3, 8]]) { if (low === from) continue; const y = reps(L({ weight: w, reps: from, goal: g }), { blockIdx: b, week: wk }); if (y.reps > low && y.w * (1 + (y.reps - 1) / 30) > w * (1 + g / 30) + 1e-6) bad = bad || [w, from, g, '->', y.w, y.reps]; }
    expect(!bad, 'ACC across every block change the goal is within a rep of the effort it had', bad); }
}
// ---- 2026-12-22: the second lifts' set after a deficit never lands in the week the plan itself gives them one (EASE) ----
{
  const go = (block, week, day) => { const st = E.defaultState(); st.settings.energy = 'deficit'; for (const [l, w] of [['squat', 337.5], ['bench', 287.5], ['deadlift', 377.5]]) E.applyTM(st, l, w);
    Object.assign(st.program, { blockIdx: block, week: 1, dayIdx: 0 }); const weeks = [], second = []; let n = 0, left = false;
    for (let i = 0; i < E.BLOCKS[block].weeks * 4; i++) { const P = st.program; if (!left && P.week === week && P.dayIdx === day) { left = true; st.sessions.push({ energy: 'deficit', mesoCount: P.mesoCount, blockIdx: P.blockIdx }); E.setEnergy(st, '', '2026-12-22'); }
      const s = E.buildSession(st, 'full'), bars = s.exercises.filter(e => e.lift).map(e => e.sets.filter(x => x.kind === 'work').length); n += bars.reduce((a, b) => a + b, 0); second.push(s.exercises.filter(e => e.lift && e.role === 'secondary').map(e => e.sets.filter(x => x.kind === 'work').length)[0]);
      const ahead = E.weeklySetsWith(st, 'bench', { week: P.week + 1 }); if (P.dayIdx === 3) st.ahead = (st.ahead || []).concat(ahead);
      E.advanceDay(st); if ((i + 1) % 4 === 0) { weeks.push(n); n = 0; } }
    return { weeks, ahead: st.ahead }; };
  const w = (b, wk, d) => go(b, wk, d).weeks.join(' ');
  expect(w(0, 2, 0) === '16 22 27 32' && w(0, 2, 3) === '16 19 27 32' && w(0, 1, 1) === '18 22 27 32', 'EASE leaving a deficit before Build week 3: the second lifts wait until week 3 is over', [w(0, 2, 0), w(0, 2, 3), w(0, 1, 1)]);
  expect(w(0, 3, 0) === '16 19 27 32' && w(1, 2, 0) === '19 22 24', 'EASE leaving in week 3, or in Strength: one pass, as before', [w(0, 3, 0), w(1, 2, 0)]);
  expect(w(0, 4, 0) === '16 19 24 27', 'EASE leaving in the last week: the main lifts get their set back, the second lifts not yet', w(0, 4, 0));
  // Deficit tapped by mistake and put back, with a deficit trained in earlier in the block: nothing was trained in this one.
  { const st = E.defaultState(); for (const l of ['squat', 'bench', 'deadlift']) E.applyTM(st, l, 300); Object.assign(st.program, { week: 3, dayIdx: 1, setAdj: { squat: 0, bench: 0, deadlift: 1, acc: 1 }, easeBack: 2 }); st.sessions = [{ energy: 'deficit', date: '2026-12-01', mesoCount: 0, blockIdx: 0 }];
    E.setEnergy(st, 'deficit', '2026-12-20'); const r = E.setEnergy(st, '', '2026-12-20'); expect(!r.eased && !r.cleared && st.program.setAdj.deadlift === 1 && st.program.setAdj.acc === 1 && st.program.easeBack === 2, 'EASE a mis-tap on Eating takes no earned set and restarts no wait', [r, st.program]);
    E.setEnergy(st, 'deficit', '2026-12-20'); st.sessions.push({ energy: 'deficit', date: '2026-12-21', mesoCount: 0, blockIdx: 0 }); expect(E.setEnergy(st, '', '2026-12-22').cleared && st.program.setAdj.deadlift === 0, 'EASE a deficit trained in still clears them', st.program.setAdj); }
  // The review does not promise a set next week's review cannot give.
  { const st = E.defaultState(); for (const l of ['squat', 'bench', 'deadlift']) E.applyTM(st, l, 300); const line = (wk, ease) => { Object.assign(st.program, { week: wk, dayIdx: 3, easeBack: ease, setAdj: { squat: 0, bench: 0, deadlift: 0, acc: 0 }, lastAddWeek: {} }); const wkS = [0, 1, 2, 3].map(d => { st.program.dayIdx = d; const s = E.buildSession(st, 'full'); st.program.dayIdx = 3; for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (x.kind !== 'warm') x.rpe = x.rpeTarget; } return Object.assign(s, { ts: d + 1, mesoCount: 0, blockIdx: 0, dayIdx: d, skippedSlots: [], readiness: { score: 75, color: 'green' }, post: { difficulty: 2 }, soreness: { legs: 1, push: 1, hinge: 1 } }); }); return E.weeklyReview(st, wkS, wkS).log.find(l => /^Squat/.test(l)); };
    const a = line(3, 1), b = line(2, 0); expect(/the second lifts get a set back next week, so none goes on top\)\.$/.test(a) && /the plan adds a set of its own next week, so none goes on top; next week's review can add one\)\.$/.test(b), 'EASE the week 3 review says why it holds, and promises nothing', [a, b]); }
  // The count a dial step quotes is the one next week then runs, while the second lifts are still waiting too.
  { let bad = null; for (const ease of [0, 6]) for (const wk of [2, 3]) { const st = E.defaultState(); for (const l of ['squat', 'bench', 'deadlift']) E.applyTM(st, l, 300); Object.assign(st.program, { week: wk, dayIdx: 3, easeBack: ease });
      const red = [0, 1, 2, 3].map(d => ({ id: 'r' + d, ts: d + 1, week: wk, dayIdx: d, mesoCount: 0, blockIdx: 0, mode: 'light', readiness: { score: 20, color: 'red' }, exercises: [] })), rv = E.weeklyReview(st, red, red), m = /^Volume dial -1: (\d+) -> (\d+) barbell sets in next week's plan/.exec(rv.log.find(x => /^Volume dial/.test(x)) || '');
      const run = (dial) => { const z = JSON.parse(JSON.stringify(st)); z.program.volumeDial = dial; z.program.setAdj = rv.setAdj; let n = 0; E.advanceDay(z); for (let d = 0; d < 4; d++) { for (const e of E.buildSession(z, 'full').exercises) if (e.lift) n += e.sets.filter(x => x.kind === 'work').length; E.advanceDay(z); } return n; };
      if (!m || +m[1] !== run(0) || +m[2] !== run(-1)) bad = bad || [ease, wk, m && m[0], run(0), run(-1)]; }
    expect(!bad, 'EASE a dial step quotes the barbell sets next week will hold', bad); }
  { let bad = null; for (let wk = 1; wk <= 4; wk++) for (let d = 0; d < 4; d++) { if (wk === 1 && d === 0) continue; const W = go(0, wk, d).weeks; for (let i = 2; i < 4; i++) if (W[i] / W[i - 1] > 27 / 19 + 1e-9) bad = bad || [wk, d, W]; } expect(!bad, 'EASE whatever the day, no week after the first rises past 19 to 27', bad); }
  { const st = E.defaultState(); st.settings.energy = 'deficit'; for (const l of ['squat', 'bench', 'deadlift']) E.applyTM(st, l, 300); Object.assign(st.program, { week: 2, dayIdx: 3 }); st.sessions = [{ energy: 'deficit', mesoCount: 0, blockIdx: 0 }]; E.setEnergy(st, '', '2026-12-22');
    const said = E.weeklySetsWith(st, 'bench', { week: 3 }); const note = E.buildSession(st, 'full').notes.join(' '); E.advanceDay(st); const run = E.weeklySets(st, 'bench');
    expect(said === run && /from week 4\./.test(note), 'EASE the review counts next week as it will run, and the session says when the second lifts follow', [said, run, note]);
    const left = st.program.easeBack; E.startDeloadNow(st); for (let i = 0; i < 4; i++) E.advanceDay(st); expect(st.program.easeBack === left && st.program.week === 3, 'EASE an early deload does not use the wait up', [left, st.program.easeBack]);
    st.program.dayIdx = 0; st.program.week = 2; st.program.easeBack = 5; E.layoffAdjust(st, 9); expect(st.program.easeBack === 8 && st.program.dayIdx === 0, 'EASE a week off starts the week and the wait again, so the wait still ends after week 3', st.program.easeBack);
    E.layoffAdjust(st, 15); expect(st.program.easeBack === 0, 'EASE a layoff restart begins the block as written', st.program.easeBack); }
}
// ---- 2026-12-23: a so-so day is never more work, ratings after the weight came down, the max's floor, low maxes, restarts, the skippable deload ----
{
  const L3 = ['squat', 'bench', 'deadlift'], half = (v) => Math.round(v * 2 + 1e-9) / 2;
  const mk = (o, prog) => { const st = E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 337.5 }, bench: { oneRM: 287.5 }, deadlift: { oneRM: 375 } }, setupDone: true, ratio: {} }, o || {})); Object.assign(st.program, prog || {}); for (const k of L3) st.lifts[k].est = st.lifts[k].oneRM; return st; };
  const work = (e) => e.sets.filter(x => x.kind === 'work'), reps = (e) => work(e).reduce((n, x) => n + x.reps, 0);
  // SOSO1: a day whose load is taken down for recovery (so-so, pushing on, the week back after time off) never asks for more
  // reps a set than the full load leaves, on any barbell exercise, and a whole week of it is less work. Build week 4 used to be
  // 8% more barbell work on a so-so day, and 13% more in the "5% lighter" week back.
  { let bad = null, n = 0, week = null;
    for (const rm of [185, 250, 300, 337.5, 365, 450, 520]) for (const energy of ['', 'deficit']) for (const variantSet of ['A', 'B']) for (let b = 0; b < 2; b++) for (let wk = 1; wk <= E.BLOCKS[b].weeks; wk++) {
      const st = mk({ lifts: { squat: { oneRM: rm }, bench: { oneRM: rm * 0.72 }, deadlift: { oneRM: rm * 1.15 } }, settings: { energy } }, { blockIdx: b, week: wk, variantSet }); const T = { full: 0, trim: 0, back: 0 };
      for (let d = 0; d < 4; d++) { st.program.dayIdx = d; st.program.layoffPct = 0; const full = E.buildSession(st, 'full'), trim = E.buildSession(st, 'trim'); st.program.layoffPct = -0.05; const back = E.buildSession(st, 'full'); st.program.layoffPct = 0;
        full.exercises.forEach((e, i) => { if (!e.lift || e.pctTM == null) return; n++;
          for (const [k, s2] of [['trim', trim], ['back', back]]) { const o = s2.exercises[i]; T[k] += reps(o) * work(o)[0].w; if (work(o)[0].reps > work(e)[0].reps && work(o)[0].w >= work(e)[0].w * 0.94) bad = bad || { rm, energy, b, wk, d, k, ex: e.ex, full: [work(e)[0].w, work(e)[0].reps], got: [work(o)[0].w, work(o)[0].reps] };
            if (work(o).some(x => x.plus > 0)) bad = bad || { what: 'bonus reps on a lighter day', k, ex: e.ex }; }
          T.full += reps(e) * work(e)[0].w; }); }
      if (T.trim > T.full * 1.001 || T.back > T.full * 0.99) week = week || { rm, energy, b, wk, T }; }
    expect(!bad && n > 1000, 'SOSO1 a so-so, pushed-on or week-back day keeps the reps the full load leaves, with no bonus reps', bad || n);
    expect(!week, 'SOSO1 a week of so-so days, and the week back after time off, are less barbell work than the week as planned', week);
    const st = mk(null, { blockIdx: 0, week: 4, dayIdx: 0 }), t = E.buildSession(st, 'trim').exercises[0]; expect(work(t)[0].w === 255 && work(t)[0].reps === 6 && /6 reps a set, not 7/.test(t.note || ''), 'SOSO1 a so-so Build week 4 squat is 4 x 6 at 255 (the good day: 4 x 6 at 260), and the note says what came off', [work(t)[0].w, work(t)[0].reps, t.note]); }
  { let bad = null; for (const rm of [185, 250, 300, 337.5, 365, 450, 520]) for (const adj of [1, 2]) for (const jump of [0, 0.025]) for (let b = 0; b < 2; b++) for (let wk = 1; wk <= E.BLOCKS[b].weeks; wk++) { const st = mk({ lifts: { squat: { oneRM: rm }, bench: { oneRM: rm * 0.72 }, deadlift: { oneRM: rm * 1.15 } } }, { blockIdx: b, week: wk, setAdj: { squat: adj, bench: adj, deadlift: adj, acc: 0 }, loadAdj: { squat: jump, bench: jump, deadlift: jump } });
      for (let d = 0; d < 4; d++) { st.program.dayIdx = d; const f = E.buildSession(st, 'full'), t = E.buildSession(st, 'trim'); f.exercises.forEach((e, i) => { if (!e.lift || e.pctTM == null) return; const o = t.exercises[i]; if (reps(o) * work(o)[0].w > reps(e) * work(e)[0].w * 1.001 || work(o)[0].reps > Math.max(work(e)[0].reps, work(o)[0].w < work(e)[0].w * 0.94 ? 99 : 0)) bad = bad || { rm, adj, jump, b, wk, d, ex: e.ex, full: [work(e).length, work(e)[0].reps, work(e)[0].w], soso: [work(o).length, work(o)[0].reps, work(o)[0].w] }; }); } }
    expect(!bad, 'SOSO2 with sets earned (or a load jump, calibration off) no exercise asks for more reps a set or more work than on the good day', bad); }
  { let bad = null, n = 0; for (const rm of [250, 337.5, 450]) for (let wk = 1; wk <= 4; wk++) for (let d = 0; d < 4; d++) { const st = mk({ lifts: { squat: { oneRM: rm }, bench: { oneRM: rm * 0.72 }, deadlift: { oneRM: rm * 1.15 } } }, { week: wk, dayIdx: d }); for (const e of E.buildSession(st, 'trim').exercises) if (/reps a set, not/.test(e.note || '')) { n++; if (/near RPE/.test(e.note) || !/Today is lighter, not longer\./.test(e.note)) bad = e.note; } } expect(!bad && n > 3, 'SOSO3 the note on a lighter day says why the reps stay, and names no RPE the day does not reach', bad || n); }
  // PLUS: bonus reps keep the week's own cap too, so the climb through Build is not undone by the rep on top.
  { let bad = null, any = 0; for (const rm of [185, 250, 300, 337.5, 365, 450, 520]) for (let wk = 1; wk <= 4; wk++) for (const d of [0, 1, 2]) { const st = mk({ lifts: { squat: { oneRM: rm }, bench: { oneRM: rm * 0.85 }, deadlift: { oneRM: rm * 1.12 } } }, { week: wk, dayIdx: d }), e = E.buildSession(st, 'full').exercises[0], ws = work(e), x = ws[ws.length - 1]; if (x.plus > 0) { any++; const last = 10 - E.expectedRIR(x.w / st.lifts[e.lift].oneRM, x.reps) + E.setRise(x.reps, e.rest) * (ws.length - 1) + x.plus; if (last > [9, 8, 8.5, 9][wk - 1] + 1e-6) bad = bad || { rm, wk, d, last, plus: x.plus }; } } expect(!bad && any > 5, 'PLUS bonus reps never take a last set past the week\'s cap', bad || any); }
  // CLAMP: a later set is never read as easier than the first set was rated, at the first set's weight. Once the weight has come
  // down, a set on its own target says the weight is right: it does not fall again, the max does not follow, and the review reads it so.
  { expect(E.firstAt(8.5, 200, 8, 200) === 8.5 && E.firstAt(8.5, 200, 8, 210) === 8.5 && E.firstAt(8.5, 210, 8, 200) < 8 && E.firstAt(8.5, 210, 8, 200) > 6 && E.firstAt(undefined, 200, 8, 190) === undefined, 'CLAMP firstAt: the first rating at the same or a heavier weight is itself, at a lighter one it is what that weight would have been', [E.firstAt(8.5, 210, 8, 200)]);
    expect(Math.abs(E.firstAt(8.5, 210, 8, 200, 6) - (E.firstAt(8.5, 210, 8, 200, 8) - 2)) < 1e-9 && E.firstAt(10, 250, 4, 215, 7) > 7.5, 'CLAMP firstAt answers for the later set\'s own reps', [E.firstAt(8.5, 210, 8, 200, 6), E.firstAt(8.5, 210, 8, 200, 8), E.firstAt(10, 250, 4, 215, 7)]);
    // A first set a point over its aim takes 215 to 210; the next one, at 210 and exactly on its own target, must leave 210.
    const set = (w, rpe, target, rise, first) => ({ w, reps: 7, rpe, first: !!first, missed: false, target, rise, planned: 7 }), near5 = (w) => Math.round(w / 5) * 5;
    const c1 = E.liftCorrection([set(215, 7.5, 6.5, 0, true)], 215, 7, 6.5), c2 = E.liftCorrection([set(215, 7.5, 6.5, 0, true), set(210, 7.5, 7.5, 1)], 215, 7, 6.5), un = E.liftCorrection([set(215, null, 6.5, 0, true), set(205, 7, 7.5, 1)], 215, 7, 6.5), unSame = E.liftCorrection([set(215, null, 6.5, 0, true), set(215, 7, 7.5, 1)], 215, 7, 6.5);
    expect(near5(c1.w) === 210 && near5(c2.w) === 210 && c2.w > 208, 'CLAMP in the session: a hard first set lowers the weight; the next set on its own target there does not lower it again', [c1.w, c2.w]);
    expect(Math.abs(un.est - 205 / E.pctForRTF(7 + 4)) < 0.5 && Math.abs(unSame.est - 215 / E.pctForRTF(7 + 3.5)) < 0.5, 'CLAMP with the first set unrated its target stands in, carried the same way', [un.est, unSame.est]);
    const st = mk(null, { blockIdx: 0, week: 3, dayIdx: 0 }), s = E.buildSession(st, 'full'); Object.assign(s, { id: 'cl', ts: 1, date: '2026-12-23', mesoCount: 0, blockIdx: 0, dayIdx: 0, skippedSlots: [], post: { difficulty: 2 }, soreness: null, readiness: null });
    for (const e of s.exercises) { const ws = work(e); e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind === 'work') { const i = ws.indexOf(x); x.rpe = i ? x.rpeTarget : x.rpeTarget + 1; if (i) x.actualW = x.w - 5; } }); }
    const r = E.sessionEstimate(s, 'squat', 337.5, { detail: true }), later = r.sets.filter(x => /Competition/.test(x.name) && !x.first), own = E.e1rm(245, work(s.exercises[0])[1].reps, 10 - (10 - work(s.exercises[0])[1].rpeTarget) - work(s.exercises[0])[1].rise);
    expect(later.length === 3 && later.every(x => x.implied > 326) && Math.abs(later[0].implied - own) < 6, 'CLAMP calibration reads later sets at the lowered weight by their own ratings, not by the heavier first set\'s', later.map(x => x.implied));
const rv = E.weeklyReview(JSON.parse(JSON.stringify(st)), [s], [s]); expect(/Squat: holding \(felt harder than planned/.test(rv.log.join('|')) && rv.setAdj.squat <= 0, 'CLAMP the weekly review still reads the week by the plan it was given: sets on target only because the weight came down earn no set', rv.log); }
  // FLOOR: without a missed rep, calibration cannot take a max more than 10% under the best of the last five block starts.
  { const day = (st, rpe, miss) => { const s = E.buildSession(st, 'full'); Object.assign(s, { id: 'fl' + checks, ts: checks, date: '2026-12-23', mesoCount: st.program.mesoCount, blockIdx: st.program.blockIdx, dayIdx: st.program.dayIdx, skippedSlots: [], post: { difficulty: 2 } }); for (const e of s.exercises) e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind !== 'warm') { x.rpe = rpe; if (miss && x.kind === 'work') { x.actualReps = Math.max(1, x.reps - 2); x.rpe = 10; } } }); return s; };
    const walk = (weeks, miss) => { const st = mk(); for (let i = 0; i < weeks * 4; i++) { const pos = E.position(st); if (!pos.isDeload && !pos.rest) E.calibrate(st, day(st, 8, miss)); E.advanceDay(st); } return st; };
    const a = walk(19), m = walk(19, true);
    expect(L3.every(k => a.lifts[k].oneRM >= { squat: 337.5, bench: 287.5, deadlift: 375 }[k] * 0.8 && a.lifts[k].oneRM < { squat: 337.5, bench: 287.5, deadlift: 375 }[k]) && a.lifts.squat.starts.length === 4, 'FLOOR a macro of sets all rated 8, every rep made, takes 10% off the typed number and 10% off the best block start after it, not 40%', L3.map(k => [a.lifts[k].oneRM, a.lifts[k].starts]));
    expect(m.lifts.squat.oneRM < 337.5 * 0.85, 'FLOOR missed reps still take a max as far down as they say, block after block', m.lifts.squat.oneRM);
    const b = mk(); b.lifts.squat.starts = [337.5]; b.lifts.squat.oneRM = 305; b.lifts.squat.floorRM = 305; b.lifts.squat.est = 305; E.applyTM(b, 'squat', 305); const log = E.calibrate(b, day(b, 9.5)); expect(b.lifts.squat.oneRM === 305 && log.some(l => /^Squat: rated hard, but no reps were missed; the 1RM holds at 305, 10% under its best recent block\. Too heavy\? Lower it in Settings\./.test(l)) && !log.some(l => /^Bench: rated hard/.test(l)), 'FLOOR the hold is said, and only where that floor held', log);
    // A held max is fatigue all the same: it counts as a drop, once a week, so two such weeks ask for the deload.
    expect(b.program.calibDrops.squat === undefined && b.program.fatigueBase.squat === 305, 'FLOOR in the program\'s first week the hold is a correction, as a drop is', [b.program.calibDrops, b.program.fatigueBase]);
    { const h = mk(null, { mesoCount: 6, week: 2, dayIdx: 0 }); h.lifts.squat.starts = [337.5]; h.lifts.squat.oneRM = 305; h.lifts.squat.floorRM = 305; h.lifts.squat.est = 305; E.applyTM(h, 'squat', 305); E.calibrate(h, day(h, 9.5)); E.calibrate(h, day(h, 9.5)); const one = h.program.calibDrops.squat; h.program.week = 3; E.calibrate(h, day(h, 9.5)); expect(one === 1 && h.program.calibDrops.squat === 2 && h.lifts.squat.oneRM === 305, 'FLOOR a held max counts as a drop, once a week', [one, h.program.calibDrops]);
      const rv = E.weeklyReview(h, [day(h, 9.5)], [day(h, 9.5)]); expect(rv.suggestDeload && rv.reasons.includes('squat read well under its max in two weeks of this block'), 'FLOOR and two weeks of it ask for the deload', rv.reasons); }
    // Past the line the floor holds nothing: a max missed reps took lower goes on following the sets.
    { const q = mk(null, { mesoCount: 6, week: 2 }); q.lifts.squat.starts = [400]; const was = q.lifts.squat.oneRM; E.calibrate(q, day(q, 9.5)); expect(q.lifts.squat.oneRM < was, 'FLOOR a max already more than 10% under its best start is not pinned there', [was, q.lifts.squat.oneRM]); }
    // The number typed at setup is a guess: 20% too high, rated honestly, it is right again within two blocks.
    { const T = { squat: 281, bench: 240, deadlift: 312.5 }, hi = mk(); for (let i = 0; i < 40; i++) { const pos = E.position(hi), q = E.buildSession(hi, 'full'); Object.assign(q, { id: 'hi' + i, ts: i + 1, date: new Date(864e5 * (20000 + i * 2)).toISOString().slice(0, 10), mesoCount: hi.program.mesoCount, blockIdx: hi.program.blockIdx, dayIdx: hi.program.dayIdx, skippedSlots: [], post: { difficulty: 2 } });
        for (const e of q.exercises) { let n = 0; e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind !== 'warm') { const c = T[e.lift] * E.EX[e.ex].mult, tr = 10 - (E.rtfForPct(Math.min(1, x.w / c)) - x.reps) + (x.kind === 'work' ? E.setRise(x.reps, e.rest) * n++ : 0); if (tr > 10.5) x.actualReps = Math.max(1, x.reps - Math.round(tr - 10)); x.rpe = Math.max(4, Math.min(10, half(tr))); } }); }
        if (!pos.isDeload && !pos.rest) E.calibrate(hi, q); E.advanceDay(hi); }
      expect(L3.every(k => hi.lifts[k].oneRM < T[k] * 1.04 && hi.lifts[k].oneRM > T[k] * 0.95), 'FLOOR maxes typed 20% too high are right within two blocks: the floor does not protect a guess', L3.map(k => [hi.lifts[k].oneRM, T[k]])); }
    const z = E.sanitizeState({ lifts: { squat: { oneRM: 300, starts: [310, 'x', 320, -5, 1e9, 300, 305, 300, null] }, bench: { oneRM: 200, starts: 'no' }, deadlift: { oneRM: 400 } }, setupDone: true }); expect(z.lifts.squat.starts.length === 5 && z.lifts.squat.starts.every(finite) && z.lifts.bench.starts.length === 0 && Array.isArray(z.lifts.deadlift.starts), 'FLOOR the sanitizer keeps five numbers and nothing else', z.lifts.squat.starts);
    const lay = walk(10); E.layoffAdjust(lay, 30); expect(L3.every(k => lay.lifts[k].starts.length === 0), 'FLOOR a layoff cut starts the record again', lay.lifts.squat.starts); }
  // LOW: a max set too low climbs back. Easy sets are read one rep harder than rated, and a lighter day that proves nothing leaves the count.
  { const st = mk(null, { blockIdx: 1, week: 3, dayIdx: 1 }); st.lifts.bench.lbHits = 1; st.lifts.bench.lbKey = '2026-12-20'; st.program.dayIdx = 3; const s = E.buildSession(st, 'full'); Object.assign(s, { id: 'lo', ts: 5, date: '2026-12-22', mesoCount: 0, blockIdx: 1, dayIdx: 3, skippedSlots: [], post: { difficulty: 2 } }); for (const e of s.exercises) e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind !== 'warm') x.rpe = 5; }); E.calibrate(st, s); expect(st.lifts.bench.lbHits === 1 && st.lifts.bench.lbKey === '2026-12-20', 'LOW an easy variation day that does not clear the max leaves the count of days that did', [st.lifts.bench.lbHits, st.lifts.bench.lbKey]);
    const lo = mk({ lifts: { squat: { oneRM: 292.5 }, bench: { oneRM: 250 }, deadlift: { oneRM: 325 } } }), T = { squat: 337.5, bench: 287.5, deadlift: 375 }; // 13% under a true 337.5 / 287.5 / 375, rated honestly
    for (let i = 0; i < 38 * 4; i++) { const pos = E.position(lo), q = E.buildSession(lo, 'full'); Object.assign(q, { id: 'lw' + i, ts: i + 1, date: new Date(864e5 * (20000 + i * 2)).toISOString().slice(0, 10), mesoCount: lo.program.mesoCount, blockIdx: lo.program.blockIdx, dayIdx: lo.program.dayIdx, skippedSlots: [], post: { difficulty: 2 } });
      for (const e of q.exercises) { let n = 0; e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind !== 'warm') { const c = T[e.lift] * E.EX[e.ex].mult, rise = x.kind === 'work' ? E.setRise(x.reps, e.rest) * n++ : 0; x.rpe = Math.max(4, Math.min(10, half(10 - (E.rtfForPct(Math.min(1, x.w / c)) - x.reps) + rise))); } }); }
      if (!pos.isDeload && !pos.rest) E.calibrate(lo, q); E.advanceDay(lo); }
    expect(L3.every(k => lo.lifts[k].oneRM > T[k] * 0.97 && lo.lifts[k].oneRM < T[k] * 1.05), 'LOW maxes entered 13% low, sets rated honestly: back within two macros, and not past the truth', L3.map(k => lo.lifts[k].oneRM)); }
  // RESTART: the first week after two weeks or more off corrects the guess at what the break took: its drops are not fatigue.
  { const back = (days) => { const st = mk(null, { blockIdx: 1, week: 2, mesoCount: 7, macroPos: 2 }); E.layoffAdjust(st, days); const s = E.buildSession(st, 'full'); Object.assign(s, { id: 'rs', ts: Date.now() + 1, date: '2026-12-23', mesoCount: 7, blockIdx: st.program.blockIdx, dayIdx: 0, skippedSlots: [], post: { difficulty: 2 } }); for (const e of s.exercises) e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind !== 'warm') x.rpe = 9.5; }); const was = st.lifts.squat.oneRM; E.calibrate(st, s); return { st, fell: st.lifts.squat.oneRM < was, drops: st.program.calibDrops.squat || 0, base: st.program.fatigueBase.squat }; };
    const a = back(30), z = E.sanitizeState(JSON.parse(JSON.stringify(a.st))); expect(a.fell && a.drops === 0 && a.base === a.st.lifts.squat.oneRM && a.st.program.restarted === true && z.program.restarted === true, 'RESTART week 1 after a month off: the max follows, no drop is charged, the 6% test starts over, and a reload keeps it', [a.drops, a.base]);
    const c = mk(null, { blockIdx: 1, week: 1, mesoCount: 7, macroPos: 2 }); const s = back(8); expect(s.st.program.restarted !== true && c.program.restarted === false, 'RESTART a short gap restarts nothing', s.st.program.restarted);
    { const w2 = E.sanitizeState(JSON.parse(JSON.stringify(a.st))); w2.program.week = 2; const s2 = E.buildSession(w2, 'full'); Object.assign(s2, { id: 'rs2', ts: Date.now() + 9, date: '2026-12-30', mesoCount: 7, blockIdx: w2.program.blockIdx, dayIdx: 0, skippedSlots: [], post: { difficulty: 2 } }); for (const e of s2.exercises) e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind !== 'warm') x.rpe = 10; }); E.calibrate(w2, s2); expect(w2.program.calibDrops.squat === 1, 'RESTART from week 2 a drop counts again', w2.program.calibDrops); }
    for (let i = 0; i < 16; i++) E.advanceDay(a.st); expect(a.st.program.restarted === false, 'RESTART the next block counts its drops again', a.st.program); }
  // DELOAD: the first half of a deload keeps the load near the overload week's and halves the sets, in both blocks; the second half is light.
  { const at = (b, d, energy) => { const st = mk({ settings: { energy: energy || '' } }, { blockIdx: b, week: E.BLOCKS[b].weeks + 1, dayIdx: d }); return E.buildSession(st, 'full').exercises.filter(e => e.lift).map(e => ({ n: work(e).length, p: work(e)[0].w / (st.lifts[e.lift].oneRM * E.EX[e.ex].mult), rir: E.expectedRIR(work(e)[0].w / (st.lifts[e.lift].oneRM * E.EX[e.ex].mult), work(e)[0].reps) })); };
    const S = [0, 1].flatMap(d => at(1, d)), B = [0, 1].flatMap(d => at(0, d)), late = [0, 1].flatMap(b => [2, 3].flatMap(d => at(b, d)));
    expect(S.every(x => x.n === 2 && x.p > 0.62 && x.p < 0.76 && x.rir >= 5) && B.every(x => x.n === 2 && x.p > 0.64 && x.p < 0.72) && late.every(x => x.n === 2 && x.p < 0.45), 'DELOAD two sets an exercise: about 65-75% of the max with five or more reps left in the first half, under 45% in the second', { S, B, late }); }
  // SKIP: the deload a recovered lifter may skip (TUNE.fresh): offered once, on every gate, and taking it ends the block as the deload's last day would.
  { const block = (o) => { o = o || {}; const st = mk({ settings: Object.assign({ includePeak: false }, o.settings || {}) }, Object.assign({ blockIdx: 0, macroPos: 0, variantSet: 'A', mesoCount: 5, cleanRun: 3, week: 4, dayIdx: 3 }, o.prog || {}));
      const B = E.BLOCKS[st.program.blockIdx]; st.program.week = B.weeks; for (const k of L3) st.lifts[k].beganRM = st.lifts[k].oneRM;
      for (let w = 1; w <= B.weeks; w++) for (let d = 0; d < 4; d++) st.sessions.push(Object.assign({ id: `k${w}${d}`, ts: 1000 + w * 10 + d, date: '2026-12-01', mesoCount: 5, blockIdx: st.program.blockIdx, week: w, dayIdx: d, mode: 'full', readiness: { score: 64, color: 'green' }, post: { difficulty: 2 }, exercises: [] }, (o.each && o.each(w, d)) || {}));
      if (o.after) o.after(st); E.advanceDay(st); return st; };
    const ok = block(); expect(ok.program.deloadOffer && ok.program.deloadOffer.to === 'next' && ok.program.deloadOffer.ready === 64 && ok.program.week === 5 && ok.program.dayIdx === 0, 'SKIP a recovered lifter is offered to skip the deload between the two runs of a block', ok.program.deloadOffer);
    const sb = block({ prog: { blockIdx: 1, macroPos: 3, variantSet: 'B' } }); expect(sb.program.deloadOffer && sb.program.deloadOffer.to === 'easy', 'SKIP and the one right before the easy week that ends the macro', sb.program.deloadOffer);
    const no = { 'after the second run of a block (never two in a row)': { prog: { macroPos: 1, variantSet: 'B' } }, 'before the Peak': { settings: { includePeak: true }, prog: { blockIdx: 1, macroPos: 3, variantSet: 'B' } }, 'with fewer than three clean blocks behind': { prog: { cleanRun: 2 } }, 'in a deficit': { settings: { energy: 'deficit' } }, 'after a deficit week in the block': { prog: { blockDeficit: true } }, 'after a review that read fatigue': { prog: { blockClean: false } }, 'with the dial down': { prog: { volumeDial: -1 } }, 'with a lift flagged': { prog: { flags: { squat: 1, bench: 0, deadlift: 0 } } }, 'with calibration off': { settings: { autoCalibrate: false } }, 'with the next block chosen by hand': { prog: { nextBlockOverride: 1 } },
      'when readiness averaged 59': { each: (w) => (w > 2 ? { readiness: { score: 59, color: 'green' } } : null) }, 'after a red check-in in the block': { each: (w, d) => (w === 1 && d === 1 ? { readiness: { score: 30, color: 'red' } } : null) }, 'after a light session in the block': { each: (w, d) => (w === 2 && d === 1 ? { mode: 'light' } : null) }, 'after a very hard session in the last two weeks': { each: (w, d) => (w === 3 && d === 2 ? { post: { difficulty: 3 } } : null) }, 'with five check-ins in the last two weeks': { each: (w, d) => (w === 4 && d > 0 ? { readiness: null } : null) },
      'with one lift 5% down': { after: (st) => { st.lifts.bench.beganRM = st.lifts.bench.oneRM / 0.95; st.lifts.squat.beganRM = st.lifts.squat.oneRM / 1.03; } }, 'with the maxes 1.5% down': { after: (st) => { for (const k of L3) st.lifts[k].beganRM = st.lifts[k].oneRM / 0.985; } } };
    for (const k of Object.keys(no)) expect(block(no[k]).program.deloadOffer === null, 'SKIP no offer ' + k, block(no[k]).program.deloadOffer);
    // Taken: the same state as running the deload and finishing it, a week sooner.
    const ran = E.sanitizeState(JSON.parse(JSON.stringify(ok))), took = E.sanitizeState(JSON.parse(JSON.stringify(ok))); expect(took.program.deloadOffer && took.program.deloadOffer.to === 'next', 'SKIP the offer survives a reload', took.program.deloadOffer);
    for (let i = 0; i < 4; i++) E.advanceDay(ran); const res = E.skipDeload(took); expect(took.program.straight === true && ran.program.straight === false, 'SKIP the block after a skipped deload knows it follows training', [took.program.straight, ran.program.straight]); took.program.straight = false; expect(res && res.mesoDone && JSON.stringify(took.program) === JSON.stringify(ran.program) && JSON.stringify(took.lifts) === JSON.stringify(ran.lifts) && JSON.stringify(took.learned) === JSON.stringify(ran.learned) && took.program.variantSet === 'B' && took.program.week === 1 && took.program.cleanRun === 4, 'SKIP taking it lands exactly where the deload\'s last day would', [took.program, ran.program]);
    expect(E.skipDeload(took) === null, 'SKIP there is nothing to skip twice'); const e2 = E.sanitizeState(JSON.parse(JSON.stringify(sb))); E.skipDeload(e2); expect(e2.program.special && e2.program.special.type === 'rest' && e2.program.special.macroEnd && e2.program.week === 1 && e2.program.blockIdx === 0, 'SKIP at the macro\'s end the easy week comes next', e2.program);
    const day1 = E.sanitizeState(JSON.parse(JSON.stringify(ok))); E.advanceDay(day1); expect(day1.program.deloadOffer === null && E.skipDeload(day1) === null, 'SKIP a deload begun is the answer: the offer is gone', day1.program.deloadOffer);
    const eased = E.sanitizeState(JSON.parse(JSON.stringify(ok))); E.layoffAdjust(eased, 16); expect(eased.program.deloadOffer === null, 'SKIP a layoff restart takes the offer away');
    for (const [k, f] of [['the next block is then chosen by hand', (x) => { x.program.nextBlockOverride = 2; }], ['the Eating setting is then a deficit', (x) => { x.settings.energy = 'deficit'; }], ['a max is then 10% under the block\'s start', (x) => { x.lifts.squat.oneRM *= 0.9; }]]) { const x = E.sanitizeState(JSON.parse(JSON.stringify(ok))); f(x); const p0 = JSON.stringify(x.program); expect(x.program.deloadOffer && E.skipDeload(x) === null && JSON.stringify(x.program) === p0, 'SKIP asked again when taken: nothing is skipped if ' + k, x.program); }
    { const x = E.sanitizeState(JSON.parse(JSON.stringify(sb))); x.settings.includePeak = true; expect(E.skipDeload(x) === null, 'SKIP nor straight into a Peak switched on since'); }
    { const x = E.sanitizeState(JSON.parse(JSON.stringify(ok))); E.startActiveRest(x, 1); expect(x.program.deloadOffer === null, 'SKIP an easy week put in by hand takes the offer away'); const y = E.sanitizeState(JSON.parse(JSON.stringify(ok))); y.program.dayIdx = 1; expect(E.skipDeload(y) === null && E.sanitizeState(JSON.parse(JSON.stringify(y))).program.deloadOffer === null, 'SKIP only on the deload\'s first day, in the engine and on load', y.program.deloadOffer); }
    { const since = block({ after: (st) => { st.program.blockSince = 1000 + 25; } }); expect(since.program.deloadOffer !== null, 'SKIP sessions from before a layoff restart are not read'); const cut = block({ each: (w, d) => (w === 1 ? { readiness: { score: 20, color: 'red' } } : null), after: (st) => { st.program.blockSince = 1000 + 14; } }); expect(cut.program.deloadOffer !== null, 'SKIP nor is a red day before it', cut.program.deloadOffer); }
    // Week 1 after a skipped deload is the fifth straight week: hard sets count there, easy ones still prove nothing.
    { const wk = (straight, over) => { const st = mk(null, { blockIdx: 0, week: 1, mesoCount: 6, straight }); const ss = [0, 1, 2, 3].map(d => { st.program.dayIdx = d; const q = E.buildSession(st, 'full'); Object.assign(q, { id: 'st' + d, ts: d + 1, date: '2026-12-2' + d, mesoCount: 6, blockIdx: 0, dayIdx: d, skippedSlots: [], post: { difficulty: over < 0 ? 1 : 2 }, soreness: { legs: 1, push: 1, hinge: 1 }, readiness: { score: 70, color: 'green' } }); for (const e of q.exercises) e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind !== 'warm') x.rpe = Math.max(4, Math.min(10, x.rpeTarget + over)); }); return q; }); return E.weeklyReview(st, ss, ss); };
      const a = wk(true, 2), b2 = wk(false, 2), c = wk(true, -1); expect(a.setAdj.squat === -1 && a.flags.squat === 1 && b2.setAdj.squat === 0 && b2.flags.squat === 0 && c.setAdj.squat === 0, 'SKIP week 1 with no deload before it: sets far over plan cut a set and flag the lift; after a deload they do not; easy sets earn nothing either way', [a.log, b2.log, c.log]); }
    const junk = E.sanitizeState(Object.assign(JSON.parse(JSON.stringify(ok)), { program: Object.assign({}, ok.program, { week: 3, deloadOffer: { to: 'next', ready: 90 }, cleanRun: 99 }) })); expect(junk.program.deloadOffer === null && junk.program.cleanRun === 9, 'SKIP the sanitizer keeps an offer only on the deload\'s first day', junk.program.deloadOffer);
    // cleanRun: a clean fed block adds one, a fatigue signal clears it, a deficit block or a Peak leaves it.
    const run = (prog, inc) => { const st = mk({ settings: { includePeak: inc !== false } }, Object.assign({ blockIdx: 0, week: 5, dayIdx: 3, cleanRun: 2, mesoCount: 4 }, prog)); E.advanceDay(st); return st.program.cleanRun; };
    expect(run({}) === 3 && run({ blockClean: false }) === 0 && run({ blockDeficit: true }) === 2 && run({ blockIdx: 2, week: 3, macroPos: 4 }) === 2, 'SKIP clean fed blocks are counted in a row', [run({}), run({ blockClean: false }), run({ blockDeficit: true }), run({ blockIdx: 2, week: 3, macroPos: 4 })]); }
}

// ---- 2026-12-23, week and block logic (WB) ----
{
  const L3 = ['squat', 'bench', 'deadlift'], half = (v) => Math.round(v * 2 + 1e-9) / 2, work = (e) => e.sets.filter(x => x.kind === 'work');
  const mk = (o, prog) => { const st = E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, ratio: {} }, o || {})); Object.assign(st.program, prog || {}); for (const k of L3) st.lifts[k].est = st.lifts[k].oneRM; return st; };
  const day = (st, d, f, o) => { const was = st.program.dayIdx; st.program.dayIdx = d; const q = E.buildSession(st, 'full'); st.program.dayIdx = was; Object.assign(q, { id: `wb${st.program.week}${d}`, ts: 100 + st.program.week * 10 + d, date: '2026-12-2' + d, mesoCount: st.program.mesoCount, blockIdx: st.program.blockIdx, dayIdx: d, skippedSlots: [], post: { difficulty: 2 }, soreness: { legs: 2, push: 2, hinge: 2 }, readiness: { score: 70, color: 'green' } }, o || {}); for (const e of q.exercises) e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind !== 'warm') x.rpe = Math.max(4, Math.min(10, f(x, e))); }); return q; };
  // WB1: calibration off. The block-end estimate is the mean of its sessions, not the best of dozens of readings, and a clean block's
  // bump does not go against what its own sets read.
  { const st = mk({ settings: { autoCalibrate: false } }, { mesoCount: 3 }), ses = [1, 2, 3, 4].flatMap(w => { st.program.week = w; return [day(st, 0, (x, e) => x.rpeTarget + (work(e).indexOf(x) === 1 && w === 3 ? -1.5 : 0))]; }), one = E.mesoReview(st, ses, false);
    const hard = [1, 2, 3, 4].map(w => { st.program.week = w; return day(st, 0, (x) => x.rpeTarget + 1); }), h = E.mesoReview(st, hard, false), none = [1, 2, 3, 4].map(w => { st.program.week = w; return day(st, 0, () => 5); }), n = E.mesoReview(st, none, false), easy = [1, 2, 3, 4].map(w => { st.program.week = w; return day(st, 0, (x) => Math.max(7, x.rpeTarget - 1)); }), ez = E.mesoReview(st, easy, false);
    expect((one.oneRM.squat || 365) <= 370, 'WB1 one set read low by a point and a half does not raise a max on its own', one.log);
    expect(!h.oneRM.squat, 'WB1 a clean block whose sets all read a point hard gets no bump', h.log); expect(n.oneRM.squat === 370, 'WB1 a clean block with nothing readable keeps the small bump', n.log); expect(ez.oneRM.squat === undefined || ez.oneRM.squat >= 365, 'WB1 sets easier than planned never lower it', ez.log); }
  // WB2: week 1. Sets easier than planned are worth what on-target ones are: the same soreness must not cut a set for the lifter who found them easy.
  { const wk = (over) => { const st = mk(null, { week: 1, mesoCount: 3 }), ss = [0, 1, 2, 3].map(d => day(st, d, (x) => x.rpeTarget + over, { soreness: { legs: 4, push: 4, hinge: 4 } })); return E.weeklyReview(st, ss, ss); }, on = wk(0), easy = wk(-1);
    expect(on.setAdj.squat === 0 && easy.setAdj.squat === 0 && easy.flags.squat === 0 && easy.setAdj.bench >= on.setAdj.bench, 'WB2 very sore after easy week 1 sets: no cut and no flag, as after on-target ones', [on.log, easy.log]); }
  // WB3: a block mostly skipped is not proof of anything: no dial step, no Training Max step, no clean block toward a skipped deload.
  { const end = (skips, prog, set) => { const st = mk({ settings: Object.assign({ tmPctChosen: 0.9 }, set || {}) }, Object.assign({ week: 5, dayIdx: 3, mesoCount: 3, volumeDial: -1, cleanRun: 1 }, prog || {})); for (let i = 0; i < skips; i++) st.sessions.push({ id: 'k' + i, ts: 50 + i, date: '2026-12-01', skipped: true, mesoCount: 3, blockIdx: st.program.blockIdx, week: 1 + (i >> 2), dayIdx: i % 4, exercises: [] }); E.advanceDay(st); return st; };
    const all = end(16), some = end(4), five = end(5), tm = end(16, {}, { tmPct: 0.875 }), tmOk = end(0, {}, { tmPct: 0.875 });
    expect(all.program.volumeDial === -1 && five.program.volumeDial === -1 && all.program.cleanRun === 1 && some.program.volumeDial === 0 && some.program.cleanRun === 2, 'WB3 more than a skipped day a week gives the dial nothing back and counts toward nothing; a day a week still does', [all.program, some.program]);
    expect(tm.settings.tmPct === 0.875 && tmOk.settings.tmPct === 0.9, 'WB3 nor does it bring the Training Max back', [tm.settings.tmPct, tmOk.settings.tmPct]); }
  // WB4: the deficit left inside an easy week or a deload that only pauses the block: the sets still come back in two steps.
  { const count = (st) => { let n = 0; const p0 = JSON.parse(JSON.stringify(st.program)); for (let d = 0; d < 4; d++) { n += E.buildSession(st, 'full').exercises.filter(e => e.lift).reduce((a, e) => a + work(e).length, 0); E.advanceDay(st); } return { n, p0 }; };
    for (const kind of ['rest', 'deload']) { const st = mk({ settings: { energy: 'deficit' } }, { week: 1, mesoCount: 3 }); st.sessions = [{ id: 'd1', ts: 5, date: '2026-12-01', energy: 'deficit', mesoCount: 3, blockIdx: 0, week: 1, dayIdx: 0, exercises: [] }]; const a = count(st).n, b = count(st).n; if (kind === 'rest') E.startActiveRest(st, 1); else E.startDeloadNow(st); const r = E.setEnergy(st, '', '2026-12-10'); count(st); const c = count(st).n; expect(r.eased && st.program.week === 4 && c - b <= 9 && c < 30, `WB4 leaving a deficit inside ${kind === 'rest' ? 'an easy week' : 'an early deload'}: week 3 does not give every set back at once`, [a, b, c]); }
    const own = mk({ settings: { energy: 'deficit' } }, { week: 5, mesoCount: 3 }); own.sessions = [{ id: 'd2', ts: 5, date: '2026-12-01', energy: 'deficit', mesoCount: 3, blockIdx: 0, week: 4, dayIdx: 0, exercises: [] }]; expect(!E.setEnergy(own, '', '2026-12-10').eased, 'WB4 in the block\'s own deload there is nothing to ease'); }
  // WB5: a week with fewer than three check-ins neither adds to the low-readiness count nor clears it.
  { const wk = (score, n) => { const st = mk(null, { week: 3, mesoCount: 3, readinessLowWeeks: 1 }), ss = [0, 1, 2, 3].slice(0, n).map(d => day(st, d, (x) => x.rpeTarget, { readiness: { score, color: score >= 50 ? 'green' : 'yellow' } })); E.weeklyReview(st, ss, ss); return st.program.readinessLowWeeks; }; expect(wk(40, 2) === 1 && wk(49, 4) === 2 && wk(70, 4) === 0 && wk(70, 2) === 1, 'WB5 two skipped days are no recovery', [wk(40, 2), wk(49, 4), wk(70, 4), wk(70, 2)]); }
  // WB6: what the review says next week holds.
  { const st = mk(null, { blockIdx: 1, macroPos: 2, week: 2, mesoCount: 3 }), ss = [0, 1, 2, 3].map(d => day(st, d, (x) => x.rpeTarget - 1, { post: { difficulty: 1 }, soreness: { legs: 1, push: 1, hinge: 1 } })), r = E.weeklyReview(st, ss, ss), l = r.log.find(x => /^Squat: \+1 set/.test(x)) || '', m = /on top of the plan: (\d+), not (\d+)/.exec(l); st.program.setAdj = r.setAdj; st.program.week = 3; expect(m && Number(m[1]) === E.weeklySets(st, 'squat') && Number(m[2]) === Number(m[1]) - 1, 'WB6 Strength week 3 has fewer sets of its own: the earned one is said to be on top of the plan', [l, E.weeklySets(st, 'squat')]);
    const up = mk(null, { week: 3, mesoCount: 3, volumeDial: 1, calibDrops: { squat: 2 } }), us = [0, 1, 2, 3].map(d => day(up, d, (x) => x.rpeTarget)), ur = E.weeklyReview(up, us, us), ul = ur.log.find(x => /^Volume dial/.test(x)) || ''; expect(ur.volumeDial === 0 && /raise it by hand/.test(ul) && !/earns it back/.test(ul), 'WB6 a dial raised by hand does not come back by itself, and the line says so', ul); }
}

// ---- 2026-12-23, set by set (SS) ----
{
  const L3 = ['squat', 'bench', 'deadlift'], work = (e) => e.sets.filter(x => x.kind === 'work');
  const mk = (o, prog) => { const st = E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, ratio: {} }, o || {})); Object.assign(st.program, prog || {}); for (const k of L3) st.lifts[k].est = st.lifts[k].oneRM; return st; };
  const day = (st, d, f, o) => { const was = st.program.dayIdx; st.program.dayIdx = d; const q = E.buildSession(st, 'full'); st.program.dayIdx = was; Object.assign(q, { id: `ss${st.program.week}${d}`, ts: 100 + st.program.week * 10 + d, date: '2026-12-2' + d, mesoCount: st.program.mesoCount, blockIdx: st.program.blockIdx, dayIdx: d, skippedSlots: [], post: { difficulty: 2 }, soreness: { legs: 1, push: 1, hinge: 1 }, readiness: { score: 70, color: 'green' } }, o || {}); for (const e of q.exercises) { const ws = work(e); e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind !== 'warm') { x.rpe = x.rpeTarget; f && f(x, e, ws.indexOf(x)); } }); } return q; };
  // SS1: a week whose own sets lowered a max earns that lift no set, however well the rest of it went.
  { const st = mk(null, { week: 3, mesoCount: 3 }), ss = [0, 1, 2, 3].map(d => day(st, d)); const free = E.weeklyReview(JSON.parse(JSON.stringify(st)), ss, ss); st.lifts.squat.dropKey = '3-3'; st.lifts.bench.dropKey = '3-2'; const r = E.weeklyReview(st, ss, ss);
    expect(free.setAdj.squat <= 1 && r.setAdj.squat === 0 && r.log.some(l => /^Squat: recovering well, holding \(its sets read well under the max this week\)/.test(l)) && !r.log.some(l => /^Bench: .*read well under/.test(l)), 'SS1 a lift whose max came down this week earns no set; one that came down last week may', [free.log, r.log]); }
  // SS2: late in a block a first set that missed a rep lowers the max like the same weight made at the same rating does; the late-block credit is for rises only.
  { const run = (short) => { const st = mk(null, { week: 4, mesoCount: 3 }), q = day(st, 0); const e = q.exercises[0]; q.exercises = [e]; const ws = work(e); ws.forEach((x, i) => { if (i) { x.done = false; return; } x.actualReps = x.reps - short; x.rpe = 9; }); if (!short) { ws[1].done = true; ws[1].actualW = ws[1].w - 15; ws[1].rpe = ws[1].rpeTarget; } E.calibrate(st, q); return st.lifts.squat.oneRM; }, miss = run(1), made = run(0); expect(miss <= 350 && made <= 350, 'SS2 a missed first set in Build week 4 lowers the max as the set made does', [miss, made]); }
  // SS3: needing to go under the 85% floor is the stop. The floor steps down only once a stop has been overruled.
  { const ev = [{ w: 115, reps: 5, rpe: 9, first: true, target: 5, planned: 5 }, { w: 100, reps: 5, rpe: 9, target: 5, planned: 5 }], held = E.liftCorrection(ev, 115, 5, 5, { down: 0.85, up: 1.025, inc: 5, held: true }), after = E.liftCorrection(ev, 115, 5, 5, { down: 0.85, up: 1.025, inc: 5 }); expect(held.stop && held.w >= 115 * 0.85 - 1e-9 && after.w < held.w, 'SS3 two hard sets, the second at the floor: a stop, not a lower floor', [held.w, held.stop, held.why, after.w]); }
  // SS4: coarse plates that round a set up past the week's cap are answered with fewer reps, and the opener keeps the warning.
  { let bad = null, n = 0; for (const plates of [[45, 35, 25, 10], [45, 25, 10]]) for (const tmPct of [0.9, 0.925]) for (const rm of [95, 115, 135, 155, 185]) for (let b = 0; b < 2; b++) for (let wk = 1; wk <= E.BLOCKS[b].weeks; wk++) for (let d = 0; d < 4; d++) { const st = mk({ settings: { plates, tmPct }, lifts: { squat: { oneRM: rm * 1.4 }, bench: { oneRM: rm }, deadlift: { oneRM: rm * 1.7 } } }, { blockIdx: b, week: wk, dayIdx: d }); for (const e of E.buildSession(st, 'full').exercises) { if (!e.lift || e.pctTM == null) continue; const ws = work(e), x = ws[ws.length - 1]; n++; if (x.rpeTarget > 9.5 && x.reps > 3 && x.w > st.settings.barWeight) bad = bad || { plates, tmPct, rm, b, wk, d, ex: e.ex, w: x.w, reps: x.reps, t: ws.map(y => y.rpeTarget) }; } }
    expect(!bad && n > 500, 'SS4 no set over three reps is planned at RPE 10 because of the plates', bad || n); }
  // SS5: an accessory three or more reps short of its range is the wrong weight: straight to the one that fits. One or two short is a bad day: one step.
  { const st = mk(), pr = (w, r, load) => E.accessoryProgress(st, { load: load || 'machine', repRange: [12, 15], prevW: w, sets: [0, 1, 2].map(() => ({ kind: 'work', done: true, w, reps: 12, actualReps: r, rpe: 9 })) }), far = pr(200, 8), near = pr(200, 10), light = pr(20, 7, 'db');
    expect(far.weight === 180 && far.goal >= 12 && 30 * (180 * 0 + 200 * (1 + 8 / 30) / far.weight - 1) >= 12 - 1e-9 && near.weight === 195 && light.weight === 15, 'SS5 200 for 8 where 12 were asked goes to 180, for 10 to 195, 20 for 7 to 15', [far, near, light]); }
}

// ---- 2026-12-23, from the last review (LR) ----
{
  const L3 = ['squat', 'bench', 'deadlift'], work = (e) => e.sets.filter(x => x.kind === 'work');
  const mk = (o, prog) => { const st = E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, ratio: {} }, o || {})); Object.assign(st.program, prog || {}); for (const k of L3) st.lifts[k].est = st.lifts[k].oneRM; return st; };
  const day = (st, f) => { const q = E.buildSession(st, 'full'); Object.assign(q, { id: 'lr' + checks, ts: checks, date: '2026-12-23', mesoCount: st.program.mesoCount, blockIdx: st.program.blockIdx, dayIdx: st.program.dayIdx, skippedSlots: [], post: { difficulty: 2 }, soreness: null, readiness: null }); for (const e of q.exercises) { const ws = work(e); e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind !== 'warm') { x.rpe = x.rpeTarget; f && f(x, e, ws.indexOf(x)); } }); } return q; };
  // LR1: one missed rep takes a max past the guard's line once; it does not switch the guard off for every block after.
  { const st = mk(); const seen = []; for (let i = 0; i < 57 * 4; i++) { const pos = E.position(st); if (!pos.isDeload && !pos.rest) E.calibrate(st, day(st, (x, e, n) => { x.rpe = 8; if (i === 48 && e.role === 'primary' && n === 0) { x.actualReps = x.reps - 1; x.rpe = 10; } })); E.advanceDay(st); if (i % 76 === 75) seen.push(st.lifts.squat.oneRM); }
    expect(st.lifts.squat.oneRM > 365 * 0.5 && seen[2] >= seen[1] * 0.85, 'LR1 always rated 8, one rep missed in week 13: the squat does not slide by a tenth every block for the rest of the year', seen); }
  // LR2: a missed rep is not held by that line; a max held by the block's own 10% floor alone counts no drop.
  { const at = (starts, o) => { const st = mk(null, Object.assign({ mesoCount: 6, week: 2 }, o || {})); st.lifts.squat.starts = starts; return st; }, a = at([400]), b = at([400]); E.applyTM(a, 'squat', 360); E.applyTM(b, 'squat', 360); a.lifts.squat.est = b.lifts.squat.est = 360; a.lifts.squat.floorRM = b.lifts.squat.floorRM = 400;
    E.calibrate(a, day(a, (x) => { x.rpe = 9.5; })); E.calibrate(b, day(b, (x, e) => { x.rpe = 10; if (e.role === 'primary' && x.kind === 'work') x.actualReps = x.reps - 2; })); expect(a.lifts.squat.oneRM === 360 && b.lifts.squat.oneRM < 360, 'LR2 every rep made: held at 10% under the best start; reps missed: not held', [a.lifts.squat.oneRM, b.lifts.squat.oneRM]);
    const c = at([330]); E.applyTM(c, 'squat', 330); c.lifts.squat.est = 330; c.lifts.squat.floorRM = 366; const log = E.calibrate(c, day(c, (x) => { x.rpe = 9.5; })); expect(c.lifts.squat.oneRM === 330 && !c.program.calibDrops.squat && !log.some(l => /Squat: rated hard/.test(l)), 'LR2 at the block\'s own floor nothing is said or counted: those drops were', [c.program.calibDrops, log]); }
  // LR3: the run of training after a skipped deload ends with the block, and with any break; it is stored; an easy week starts none.
  { const s = (f) => { const st = mk(null, { straight: true, mesoCount: 4 }); f(st); return st.program.straight; }; expect(s((x) => E.layoffAdjust(x, 10)) === false && s((x) => E.layoffAdjust(x, 20)) === false && s((x) => E.startActiveRest(x, 1)) === false && s((x) => E.startDeloadNow(x)) === false && s((x) => { x.program.week = 5; x.program.dayIdx = 3; E.advanceDay(x); }) === false && E.sanitizeState(JSON.parse(JSON.stringify(mk(null, { straight: true })))).program.straight === true, 'LR3 a layoff, an easy week, a deload or the block\'s end clears it, and a reload keeps it');
    const st = mk({ settings: { includePeak: false } }, { blockIdx: 1, macroPos: 3, variantSet: 'B', mesoCount: 5, cleanRun: 3, week: 4, dayIdx: 0, deloadOffer: { to: 'easy', ready: 66 } }); for (let w = 1; w <= 3; w++) for (let d = 0; d < 4; d++) st.sessions.push({ id: `l${w}${d}`, ts: w * 10 + d, date: '2026-12-01', mesoCount: 5, blockIdx: 1, week: w, dayIdx: d, mode: 'full', readiness: { score: 66, color: 'green' }, post: { difficulty: 2 }, exercises: [] }); const r = E.skipDeload(st); expect(r && st.program.special && st.program.straight !== true, 'LR3 a week 1 after the macro\'s easy week is a fresh one', st.program); }
  // LR4: calibration off. The mean is of sessions, each counted once whatever its sets; on-target sets, read to the half point, keep the bump.
  { const off = (o) => mk(Object.assign({ settings: { autoCalibrate: false } }, o || {}), { mesoCount: 3 }), block = (st, f) => [1, 2, 3, 4].map(w => { st.program.week = w; st.program.dayIdx = 0; return day(st, (x, e, n) => f(x, w, n)); });
    const a = off(), one = E.mesoReview(a, block(a, (x, w) => { if (w === 4) x.rpe = 7; else x.rpe = Math.max(7, x.rpeTarget); }), false), most = E.mesoReview(a, block(a, (x, w, n) => { x.rpe = w === 1 ? 7 : x.rpeTarget; }), false);
    const bestSession = 365 * 1.04; expect((one.oneRM.squat || 365) < bestSession, 'LR4 one easy session of four does not set the max by itself', one.log); expect(most.oneRM.squat === undefined || most.oneRM.squat >= 365, 'LR4 nor does a hard first week lower it', most.log);
    let none = 0, all = 0; for (let m = 135; m <= 600; m += 15) { const st = off({ lifts: { squat: { oneRM: m }, bench: { oneRM: m }, deadlift: { oneRM: m } } }); const r = E.mesoReview(st, block(st, () => {}), false); all++; if (!(r.oneRM.squat > m)) none++; } expect(none === 0, 'LR4 every rep made and every set on its target: the clean block\'s bump comes at every max, not where the rounding is kind', [none, all]); }
  // LR5: only this block's training days count as skipped.
  { const end = (list, since) => { const st = mk(null, { week: 5, dayIdx: 3, mesoCount: 3, volumeDial: -1, blockSince: since || 0 }); st.sessions = list.map((x, i) => Object.assign({ id: 'z' + i, ts: 50 + i, date: '2026-12-01', skipped: true, mesoCount: 3, blockIdx: 0, week: 1, dayIdx: i % 4, exercises: [] }, x)); E.advanceDay(st); return st.program.volumeDial; }, eight = (o) => Array.from({ length: 8 }, () => o); expect(end(eight({})) === -1 && end(eight({ isDeload: true })) === 0 && end(eight({ isRest: true })) === 0 && end(eight({ mesoCount: 2 })) === 0 && end(eight({}), 500) === 0, 'LR5 skipped deload and easy days, another block\'s, and those before a restart prove nothing against it'); }
  // LR6: a so-so day is never heavier than the good day, whatever the Training Max and the earned sets.
  { let bad = null; for (const tmPct of [0.875, 0.9, 0.925]) for (let m = 185; m <= 520; m += 7.5) for (const adj of [0, 1, 2]) for (let wk = 2; wk <= 4; wk++) for (const d of [0, 1, 2]) { const st = mk({ settings: { tmPct }, lifts: { squat: { oneRM: m }, bench: { oneRM: m * 0.72 }, deadlift: { oneRM: m * 1.15 } } }, { week: wk, dayIdx: d, setAdj: { squat: adj, bench: adj, deadlift: adj, acc: 0 } }); const f = E.buildSession(st, 'full').exercises, t = E.buildSession(st, 'trim').exercises; f.forEach((e, i) => { if (!e.lift || e.pctTM == null) return; const a = work(e)[0], b = work(t[i])[0]; if (b.w > a.w || b.reps > a.reps || Math.abs(E.loadRound(st, st.lifts[e.lift].tm * E.EX[e.ex].mult * b.pct) - b.w) > 1e-9) bad = bad || { tmPct, m, adj, wk, d, ex: e.ex, good: [a.w, a.reps], soso: [b.w, b.reps] }; }); } expect(!bad, 'LR6 no heavier bar and no more reps on a so-so day, and its share of the Training Max gives the same bar back', bad); }
}

// ---- 2026-12-30: what a day done exactly as planned may change (tests OT) ----
{
  const L3 = ['squat', 'bench', 'deadlift'], C = E.TUNE.correction;
  const mk = (mx, set, prog) => { const st = E.defaultState(); st.setupDone = true; Object.assign(st.settings, set || {}); st.settings.increment = Math.min(10, E.loadStep(st.settings.plates)); for (const l of L3) E.applyTM(st, l, mx[l]); Object.assign(st.program, prog || {}); return st; };
  // OT1: every set lifted as planned and rated on its own target: the weight of the next one never moves, an opener's day included.
  { let bad = null, n = 0, openers = 0;
    for (let i = 0; i < 130; i++) for (const tmPct of [0.9, 0.875]) for (const plates of [[45, 35, 25, 10, 5, 2.5], [45, 25, 10, 5, 2.5, 1.25]]) for (const mode of ['full', 'trim']) for (const [blockIdx, week] of [[0, 2], [0, 4], [1, 1], [1, 3]]) for (let d = 0; d < 3; d++) {
      const r5 = (v) => Math.round(v / 2.5) * 2.5, st = mk({ squat: r5(135 + i * 4), bench: r5(95 + i * 3), deadlift: r5(185 + i * 4) }, { tmPct, plates }, { blockIdx, week, dayIdx: d });
      for (const e of E.buildSession(st, mode).exercises) { if (!e.lift || bad) continue;
        const work = e.sets.filter(x => x.kind === 'work'), op = e.sets.find(x => x.kind === 'single'), ev = []; if (op) openers++;
        for (const x of (op ? [op] : []).concat(work)) { n++;
          ev.push({ w: x.w, reps: x.reps, rpe: x.rpeTarget, first: x === work[0] && !op, missed: false, target: x.rpeTarget, rise: x.rise || 0, planned: x.reps, asPlanned: true, at: ev.length + 1 });
          const c = E.liftCorrection(ev, work[0].w, work[0].reps, e.rpeTarget, { down: C.floor, up: C.ceil, inc: st.settings.increment, held: true }), t = E.correctedLoad(st, c.w, work[0].w, C.ceil);
          if (t !== work[0].w || c.stop) { bad = { ex: e.ex, max: st.lifts[e.lift].oneRM, tmPct, mode, week, set: ev.length, from: work[0].w, to: t }; break; } } } }
    expect(!bad && n > 20000 && openers > 500, 'OT1 sets done as planned and rated on their targets leave the weight where it is', bad || [n, openers]); }
  // OT2: the opener's target is the chart's for the weight on the bar, on a trimmed day too; a rating off it still moves the triples.
  { let bad = null; for (let m = 200; m <= 600; m += 12.5) for (const mode of ['full', 'trim']) { const st = mk({ squat: m, bench: m, deadlift: m }, {}, { blockIdx: 1, week: 3, dayIdx: 0 }), e = E.buildSession(st, mode).exercises[0], op = e.sets.find(x => x.kind === 'single'); if (op.rpeTarget !== E.plannedRPE(op.w / m, 1)) bad = bad || [m, mode, op.w, op.rpeTarget]; }
    expect(!bad, "OT2 the opener is shown at the chart's RPE for its weight", bad);
    const st = mk({ squat: 365, bench: 255, deadlift: 425 }, {}, { blockIdx: 1, week: 3, dayIdx: 0 }), e = E.buildSession(st, 'full').exercises[0], op = e.sets.find(x => x.kind === 'single'), w = e.sets.find(x => x.kind === 'work');
    const c = E.liftCorrection([{ w: op.w, reps: 1, rpe: op.rpeTarget + 1, first: false, missed: false, target: op.rpeTarget, rise: 0, planned: 1, asPlanned: false }], w.w, w.reps, e.rpeTarget, { down: C.floor, up: C.ceil, inc: 5, held: true });
    expect(E.correctedLoad(st, c.w, w.w, C.ceil) < w.w, 'OT2 an opener a point over its target still takes weight off', c); }
  // OT3: an accessory's converted weight is explained on a day that loads it, not on a light one (its sets show another weight).
  { const st = mk({ squat: 365, bench: 255, deadlift: 425 }, {}, { blockIdx: 1, week: 1, dayIdx: 0 }); st.acc = { leg_curl: { weight: 100, reps: 12, updated: null } };
    const note = (mode) => E.buildSession(st, mode).exercises.find(x => x.ex === 'leg_curl').note || ''; expect(/keeps the effort/.test(note('full')) && /keeps the effort/.test(note('trim')) && note('light') === '', 'OT3 no note about a weight the light day does not use', [note('full'), note('light')]); }
  // OT4: a deficit left on the first day of Build week 1 with training in it behind: the second lifts wait until week 3 is over, as on any later day of weeks 1 and 2.
  { const left = (d) => { const st = mk({ squat: 365, bench: 255, deadlift: 425 }, { energy: 'deficit', energySince: '2026-12-01' }, { blockIdx: 0, week: 1, dayIdx: d, mesoCount: 3 }); st.sessions = [{ id: 'a', ts: 1, date: '2026-12-20', mesoCount: 3, blockIdx: 0, energy: 'deficit', exercises: [] }]; E.setEnergy(st, '', '2026-12-30'); return st; };
    const all = (st, w) => { let n = 0; for (let d = 0; d < 4; d++) { const q = JSON.parse(JSON.stringify(st)); q.program.week = w; q.program.dayIdx = d; q.program.easeBack = Math.max(0, st.program.easeBack - ((w - st.program.week) * 4 + d - st.program.dayIdx)); for (const e of E.buildSession(q, 'full').exercises) if (e.lift) n += e.sets.filter(x => x.kind === 'work').length; } return n; };
    const a = left(0), b = left(1), sets = [1, 2, 3, 4].map(w => all(a, w)); expect(a.program.easeBack === 12 && b.program.easeBack === 11 && sets.join() === '19,22,27,32', 'OT4 the sets come back in even steps from the first day too', [a.program.easeBack, b.program.easeBack, sets]); }
  // OT5: the accessories' earned set goes on each of them, and the line says so.
  { const st = mk({ squat: 365, bench: 255, deadlift: 425 }, {}, { blockIdx: 0, week: 2, dayIdx: 3, mesoCount: 1 }), days = [0, 1, 2, 3].map(d => { st.program.dayIdx = d; const q = E.buildSession(st, 'full'); Object.assign(q, { id: 'o' + d, ts: d + 1, date: '2026-12-30', mesoCount: 1, blockIdx: 0, dayIdx: d, week: 2, skippedSlots: [], readiness: { score: 80, color: 'green' }, post: { difficulty: 2 }, soreness: { legs: 2, push: 2, hinge: 2 } }); for (const e of q.exercises) for (const x of e.sets) { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (e.lift && x.kind !== 'warm') x.rpe = x.rpeTarget; } return q; });
    const accSets = () => { let n = 0; for (let d = 0; d < 4; d++) { st.program.week = 3; st.program.dayIdx = d; for (const e of E.buildSession(st, 'full').exercises) if (!e.lift) n += e.sets.length; } st.program.week = 2; return n; }, was = accSets(), r = E.weeklyReview(st, days, days); st.program.setAdj = r.setAdj; const more = accSets() - was;
    expect(r.setAdj.acc === 1 && more > 1 && r.log.includes('Accessories: +1 set each next week.'), 'OT5 one more set on each accessory is said as that', [r.log, more]); }
}

// ---- 2026-12-30: from the review of the engine (tests ER) ----
{
  const mk = (mx, set, prog) => { const st = E.defaultState(); st.setupDone = true; Object.assign(st.settings, set || {}); for (const l of ['squat', 'bench', 'deadlift']) E.applyTM(st, l, mx[l] || mx); Object.assign(st.program, prog || {}); return st; }, work = (e) => e.sets.filter(x => x.kind === 'work');
  // ER1: a red day and a deload never ask for more reps than the training day where they take no set off it; where they do, they are as written.
  { let bad = null, n = 0, cut = 0; const base = [[8, 8, 8, 7], [5, 4, 3]];
    for (let m = 135; m <= 600; m += 7.5) for (const energy of ['', 'deficit']) for (const volumeDial of [-2, -1, 0]) for (const blockIdx of [0, 1]) for (const variantSet of ['A', 'B']) for (let d = 0; d < 4; d++) { const W = E.BLOCKS[blockIdx].weeks;
      for (let week = 1; week <= W; week++) { const st = mk({ squat: m, bench: m * 0.75, deadlift: m * 1.2 }, { energy }, { blockIdx, variantSet, volumeDial, week, dayIdx: d }), full = E.buildSession(st, 'full').exercises, over = [['light', E.buildSession(st, 'light').exercises]]; st.program.setAdj = { squat: 1, bench: 1, deadlift: 1, acc: 0 }; const so = E.buildSession(st, 'trim').exercises, li = E.buildSession(st, 'light').exercises; so.forEach((e, i) => { if (e.lift && !bad && work(li[i]).length * work(li[i])[0].reps > work(e).length * work(e)[0].reps) bad = { what: 'light over so-so, a set earned', m, energy, volumeDial, blockIdx, week, d, ex: e.ex }; }); st.program.setAdj = { squat: 0, bench: 0, deadlift: 0, acc: 0 }; if (week === W) { st.program.week = W + 1; over.push(['deload', E.buildSession(st, 'full').exercises]); }
        for (const [what, day] of over) full.forEach((e, i) => { if (!e.lift || bad) return; const a = work(e), b = work(day[i]); n++; if (b.length < a.length) { cut++; return; } if (b[0].reps > a[0].reps || b[0].w > a[0].w) bad = { what, m, energy, volumeDial, blockIdx, week, d, ex: e.ex, good: `${a.length}x${a[0].reps}@${a[0].w}`, lighter: `${b.length}x${b[0].reps}@${b[0].w}` }; }); } }
    expect(!bad && n > 5000 && cut > 1000, 'ER1 a lighter day is never more work where no set comes off', bad || [n, cut]);
    const st = mk({ squat: 300, bench: 220, deadlift: 360 }, {}, { week: 3, dayIdx: 0 }); expect(work(E.buildSession(st, 'light').exercises[0]).map(x => x.reps).join() === '8,8', 'ER1 as written, a light day keeps its reps and halves the sets', E.buildSession(st, 'light').exercises[0].sets);
    const c = mk({ squat: 145, bench: 95, deadlift: 185 }, {}, { week: 3, dayIdx: 3 }), o = E.buildSession(c, 'light').exercises[1], p = E.buildSession(c, 'trim').exercises[1]; expect(o.ex === 'ohp' && work(o).length * work(o)[0].reps <= work(p).length * work(p)[0].reps, 'ER1 the empty bar on a light press too', [work(o).length, work(o)[0].reps, work(p).length, work(p)[0].reps]); }
  // ER2: at the dial's floor a readiness-only week does not use up the block's step; the real signal after it lowers the Training Max.
  { const review = (st, week, score, drops) => { st.program.week = week; st.program.calibDrops = drops || {}; const ws = [0, 1, 2].map(d => ({ id: 'e' + week + d, ts: week * 10 + d, date: '2026-12-01', week, mesoCount: 1, blockIdx: 0, dayIdx: d, mode: 'trim', readiness: { score, color: 'yellow' }, post: { difficulty: 2 }, exercises: [] })), r = E.weeklyReview(st, ws, ws); st.program.volumeDial = r.volumeDial; st.settings.tmPct = r.tmPct; return r; };
    const st = mk({ squat: 300, bench: 220, deadlift: 360 }, {}, { mesoCount: 1, volumeDial: -2 }); review(st, 2, 45); expect(st.settings.tmPct === 0.9 && !(st.program.dialMovesBlock > 0) && st.program.macroDialDown, 'ER2 low readiness at the floor moves nothing and uses no step', st.program); review(st, 3, 70, { bench: 2 }); expect(st.settings.tmPct === 0.875 && st.program.dialMovesBlock === 1, 'ER2 the lift that reads low the week after takes the Training Max down', st.settings.tmPct);
    const b = mk({ squat: 300, bench: 220, deadlift: 360 }, {}, { mesoCount: 1, volumeDial: 0 }); review(b, 2, 45); expect(b.program.volumeDial === -1 && b.program.dialMovesBlock === 1, 'ER2 above the floor it moves the dial, once', b.program.volumeDial); }
  // ER3: a lift flagged twice is marked for the stall rule at once: a deload taken early answers the flags.
  { const st = mk({ squat: 300, bench: 220, deadlift: 360 }, {}, { mesoCount: 1, week: 2, flags: { squat: 1, bench: 0, deadlift: 0 }, setAdj: { squat: -1, bench: 0, deadlift: 0, acc: 0 } }); st.program.dayIdx = 0; const q = E.buildSession(st, 'full'); Object.assign(q, { id: 'f', ts: 5, date: '2026-12-01', week: 2, mesoCount: 1, blockIdx: 0, dayIdx: 0, skippedSlots: [], post: { difficulty: 3 }, readiness: { score: 70, color: 'green' } }); for (const x of q.exercises[0].sets) { x.done = true; x.actualW = x.w; x.actualReps = x.kind === 'work' ? x.reps - 2 : x.reps; if (x.kind === 'work') x.rpe = 10; }
    const r = E.weeklyReview(st, [q], [q]); st.program.flags = r.flags; st.program.setAdj = r.setAdj; E.startDeloadNow(st); expect(r.flags.squat === 2 && st.lifts.squat.macroWasFlagged === true && !st.lifts.bench.macroWasFlagged && st.program.flags.squat === 1, 'ER3 the mark outlives the deload that answers the flag', [r.flags, st.lifts.squat.macroWasFlagged]); }
  // ER4: an accessory weight between the steps stays when it is nearer the same effort than the next step is.
  { const at = (weight, reps, blockIdx) => { const st = mk({ squat: 300, bench: 220, deadlift: 360 }, {}, { blockIdx, week: 1, dayIdx: 3 }); st.acc = { lateral_raise: { weight, reps, updated: null } }; return E.buildSession(st, 'full').exercises.find(x => x.ex === 'lateral_raise'); };
    expect(at(12.5, 12, 1).sets[0].w === 12.5 && !at(12.5, 12, 1).note && at(12.5, 10, 0).sets[0].w === 12.5 && at(100, 12, 1).sets[0].w === 105 && at(105, 10, 0).sets[0].w === 100, 'ER4 12.5 stays 12.5; weights on the steps convert as before', [at(12.5, 12, 1).sets[0].w, at(12.5, 10, 0).sets[0].w, at(100, 12, 1).sets[0].w, at(105, 10, 0).sets[0].w]); }
  // ER5: after an opener and a triple on target, one rated easier never takes weight off.
  { let bad = null, n = 0; const C = E.TUNE.correction; for (let m = 200; m <= 600; m += 2.5) for (const mode of ['full', 'trim']) for (const tmPct of [0.875, 0.9, 0.925]) { const st = mk(m, { tmPct }, { blockIdx: 1, week: 3, dayIdx: 0 }), e = E.buildSession(st, mode).exercises[0], op = e.sets.find(x => x.kind === 'single'), w = work(e); if (w.length < 3) continue; n++;
      const ev = [op, w[0], w[1]].map((x, i) => ({ w: x.w, reps: x.reps, rpe: x.rpeTarget - (i === 2 ? 0.5 : 0), first: false, missed: false, target: x.rpeTarget, rise: x.rise || 0, planned: x.reps, asPlanned: i < 2, at: i + 1 })), c = E.liftCorrection(ev, w[0].w, w[0].reps, e.rpeTarget, { down: C.floor, up: C.ceil, inc: 5, held: true }), t = E.correctedLoad(st, c.w, w[0].w, C.ceil); if (t < w[0].w) bad = bad || { m, mode, tmPct, from: w[0].w, to: t }; }
    expect(!bad && n > 500, 'ER5 on target, on target, easier: never lighter', bad || n);
    // A first set half a point over the plan, the later ones on their targets: the last one rated easier never gives a lighter bar.
    let worse = null, k = 0; for (let m = 135; m <= 600; m += 5) for (const [blockIdx, week] of [[0, 1], [0, 2], [0, 3], [1, 1], [1, 2]]) for (const d of [0, 1, 2]) { const st = mk(m, {}, { blockIdx, week, dayIdx: d }), e = E.buildSession(st, 'full').exercises[0], w = work(e); if (w.length < 3) continue; k++;
      const at = (r) => { const ev = w.slice(0, r.length).map((x, i) => ({ w: x.w, reps: x.reps, rpe: r[i], first: i === 0, missed: false, target: x.rpeTarget, rise: x.rise || 0, planned: x.reps, asPlanned: r[i] === x.rpeTarget, at: i + 1 })); return E.correctedLoad(st, E.liftCorrection(ev, w[0].w, w[0].reps, e.rpeTarget, { down: C.floor, up: C.ceil, inc: 5, held: true }).w, w[0].w, C.ceil); };
      const on = [w[0].rpeTarget + 0.5, w[1].rpeTarget, w[2].rpeTarget]; if (at([on[0], on[1], on[2] - 0.5]) < at(on)) worse = worse || { m, blockIdx, week, d, on }; }
    expect(!worse && k > 1000, 'ER5 a set rated easier after a hard first one never gives a lighter bar', worse || k); }
  // CY1 (2027-01-01): 7 to 13 days off answers the flags as an early deload does; inside the block's own deload they stay, for what the block teaches.
  { const mkf = (week) => mk({ squat: 300, bench: 220, deadlift: 360 }, {}, { mesoCount: 1, week, dayIdx: 0, flags: { squat: 2, bench: 2, deadlift: 0 }, setAdj: { squat: -1, bench: 1, deadlift: 0, acc: 1 } });
    const a = mkf(3), b = mkf(3), c = mkf(5); E.layoffAdjust(a, 9); E.startDeloadNow(b); E.layoffAdjust(c, 9); expect(JSON.stringify(a.program.flags) === '{"squat":1,"bench":1,"deadlift":0}' && JSON.stringify(a.program.flags) === JSON.stringify(b.program.flags) && a.program.setAdj.squat === -1 && a.program.setAdj.bench === 0, 'CY1 a week off leaves one flag a lift, as an early deload does, and keeps a cut', [a.program.flags, a.program.setAdj]); expect(c.program.flags.squat === 2, 'CY1 a short gap inside the block\'s deload keeps the flags for the block\'s end', c.program.flags); }
  // CY2: what makes a deficit something to ease out of is a training day of this run of the block in it.
  { const DAY = 864e5, t0 = Date.now() - 20 * DAY, ses = (x) => Object.assign({ id: 'd' + x.ts, date: new Date(x.ts).toISOString().slice(0, 10), mesoCount: 4, blockIdx: 0, week: 1, dayIdx: 0, energy: 'deficit', exercises: [] }, x);
    const st = (p, sessions, current) => { const s = mk({ squat: 300, bench: 220, deadlift: 360 }, { energy: 'deficit' }, Object.assign({ mesoCount: 4, week: 1, dayIdx: 0, setAdj: { squat: 2, bench: 2, deadlift: 2, acc: 0 } }, p)); s.sessions = sessions; s.current = current || null; return s; }, off = (s) => { const r = E.setEnergy(s, '', '2026-12-31'); return [r.eased, r.cleared, s.program.setAdj.squat, s.program.easeBack || 0]; };
    expect(JSON.stringify(off(st({}, [ses({ ts: t0, isRest: true })]))) === '[false,false,2,0]', 'CY2 an easy week in the deficit, before the block: the remembered sets stay', off(st({}, [ses({ ts: t0, isRest: true })])));
    expect(JSON.stringify(off(st({ special: { type: 'rest', weeksLeft: 1, resumeDayIdx: 0, macroEnd: true }, dayIdx: 1 }, [ses({ ts: t0, isRest: true })], ses({ ts: t0 + DAY, isRest: true })))) === '[false,false,2,0]', 'CY2 the same inside the easy week, its next day open');
    expect(off(st({ dayIdx: 1 }, [ses({ ts: t0 })]))[2] === 0 && off(st({ dayIdx: 1 }, [ses({ ts: t0 })]))[0] === true && off(st({}, [], ses({ ts: t0 })))[1] === true, 'CY2 the control: one training day in it, finished or open, is eased out of and ends the earned sets');
    const back = (restarted) => off(st({ restarted, blockSince: t0 + 5 * DAY, setAdj: { squat: 0, bench: 0, deadlift: 0, acc: 0 } }, [ses({ ts: t0 })])); expect(back(true)[0] === false && back(false)[0] === true, 'CY2 days before a break that started the block again do not count; before a shorter gap they do', [back(true), back(false)]);
    const two = st({ restarted: true, blockDeficit: true, blockSince: t0 + 5 * DAY }, [ses({ ts: t0 })]); expect(off(two)[0] === true, 'CY2 a week reviewed in it since the restart, then a shorter gap: eased out of'); }
  // CY3: accessory sets in a deload, early deload or easy week never pass the training day's at any dial; at 0 and -1 they are what they were.
  { let bad = null, n = 0; const acc = (q) => q.exercises.filter(e => e.role === 'accessory' && !e.lift).map(e => e.sets.length);
    for (const blockIdx of [0, 1, 2]) for (const dial of [0, -1, -2, 1]) for (let week = 1; week <= E.BLOCKS[blockIdx].weeks; week++) for (let dayIdx = 0; dayIdx < 4; dayIdx++) { const s = (o) => E.buildSession(mk({ squat: 300, bench: 220, deadlift: 360 }, {}, Object.assign({ blockIdx, week, dayIdx, volumeDial: dial }, o)), 'full'), day = acc(s({})), top = acc(s({ week: blockIdx === 2 ? 1 : E.BLOCKS[blockIdx].weeks }));
      for (const [o, most] of [[{ special: { type: 'deload', weeksLeft: 1, resumeDayIdx: 0 } }, day], [{ special: { type: 'rest', weeksLeft: 1, resumeDayIdx: 0 } }, top]]) { const q = acc(s(o)); n++; if (q.some((v, i) => v > most[i] || v < 1)) bad = bad || { blockIdx, dial, week, dayIdx, o, q, most }; } }
    expect(!bad && n === 9 * 4 * 4 * 2, 'CY3 a lighter week never has more accessory sets than the day it lightens', bad || n);
    const dl = (dial) => acc(E.buildSession(mk({ squat: 300, bench: 220, deadlift: 360 }, {}, { week: 5, dayIdx: 0, volumeDial: dial }), 'full')); expect(dl(0).every(v => v === 2) && dl(-1).every(v => v === 2) && dl(-2).every(v => v === 1), 'CY3 the block\'s deload: two each at the plan\'s volume and one step down, one at the floor', [dl(0), dl(-1), dl(-2)]); }
  // CY4: with calibration off a deload keeps the load cut of the weeks it relieves; a jump earned is not carried into it.
  { const top = (adj, o) => { const q = E.buildSession(mk({ squat: 300, bench: 220, deadlift: 360 }, { autoCalibrate: false }, Object.assign({ week: 3, dayIdx: 0, loadAdj: { squat: adj, bench: 0, deadlift: 0 } }, o)), 'full'); return work(q.exercises[0])[0].w; }, dl = { special: { type: 'deload', weeksLeft: 1, resumeDayIdx: 0 } };
    expect(top(-0.1, dl) < top(-0.1, {}) && top(-0.1, dl) < top(0, dl) && top(0.05, dl) === top(0, dl), 'CY4 the deload is lighter than the week it relieves, whatever was cut', [top(-0.1, dl), top(-0.1, {}), top(0, dl), top(0.05, dl)]); }
  // CY6 (the owner's choice, 2027-01-01): every pull as Build's second lift runs 6s at most, the same table for all; the RDL keeps its 8s, and Strength its own sets.
  { const at = (pin, o, energy) => work(E.buildSession(mk({ squat: 300, bench: 220, deadlift: 360 }, { energy: energy || '' }, Object.assign({ dayIdx: 1, swaps: { hinge_variation: pin } }, o)), 'full').exercises.find(x => x.ex === pin)), pulls = ['deficit_deadlift', 'paused_deadlift', 'block_pull', 'comp_deadlift'];
    let bad = null, n = 0; for (const pin of pulls) for (const energy of ['', 'deficit']) for (const variantSet of ['A', 'B']) for (let week = 1; week <= 5; week++) { const w = at(pin, { week, variantSet }, energy); n++; if (!w.length || w.some(x => x.reps > 6) || w.slice(-1)[0].rpeTarget > 9) bad = bad || { pin, energy, week, w }; }
    expect(!bad && n === 80, 'CY6 a pull as the second lift in Build: 6s at most, every week and the deload', bad || n);
    expect(pulls.every(p => JSON.stringify(E.BLOCKS[0].secondaryByEx[p]) === JSON.stringify(E.BLOCKS[0].secondaryByEx.deficit_deadlift)) && at('rdl', { week: 1 })[0].reps === 8 && at('paused_deadlift', { blockIdx: 1, week: 1 })[0].reps === 5, 'CY6 one table for all four; the RDL and Strength as they were', [at('rdl', { week: 1 })[0].reps, at('paused_deadlift', { blockIdx: 1, week: 1 })[0].reps]); }
  // CY5: the stall rule promises a set fewer only where there is one to take.
  { const line = (learned) => { const st = mk({ squat: 300, bench: 220, deadlift: 360 }, {}, { mesoCount: 8 }); st.learned = learned; Object.assign(st.lifts.squat, { est: 300, macroEst: 300, rated: 20, macroRated: 0, stallRun: 1, macroWasFlagged: true }); const r = E.stallCheck(st); return [r && r.lines.join(' '), st.learned.build.squat, r && r.restWeeks]; };
    const low = line({ build: { squat: -1 }, strength: { squat: -1 } }), some = line({ build: { squat: 0 }, strength: { squat: -1 } }); expect(!/one set fewer/.test(low[0]) && /two easy weeks/.test(low[0]) && low[2] === 2 && low[1] === -1, 'CY5 at the fewest sets already: the easy weeks only', low); expect(/one set fewer/.test(some[0]) && some[1] === -1, 'CY5 with a set to take: said and done', some); }
}

console.log(`${checks} checks, ${fails} failures`);
process.exit(fails ? 1 : 0);
