// Unit tests for the interface code that app.js keeps in src/appcore.js: storage packing, the
// timestamps of sessions logged after the fact, the typo check, the mid-session rebase, the layoff
// rule's tiers, and the claude.ai copy's merge (with a stubbed account store).
// Run: node tests/app_units.js [project root]   (from the project folder; no build needed)
const path = require('path');
const SRC = path.join(path.resolve(process.argv[2] || path.join(__dirname, '..')), 'src');
require(path.join(SRC, 'engine.js')); require(path.join(SRC, 'sanitize.js')); require(path.join(SRC, 'appcore.js'));
const E = globalThis.Engine, C = globalThis.AppCore;
let fails = 0, checks = 0;
function expect(cond, msg, ctx) { checks++; if (!cond) { fails++; console.log('FAIL', msg, ctx !== undefined ? JSON.stringify(ctx).slice(0, 400) : ''); } }
const clone = (x) => JSON.parse(JSON.stringify(x));
const mk = (settings) => E.sanitizeState({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, settings: settings || {} });
const at = (y, m, d, h, min) => new Date(y, m - 1, d, h, min || 0, 0).getTime(); // the phone's local time

// ---------- editTs: where a session logged after the fact lands among that date's sessions ----------
{
  const P = { chronicSince: 0, calibBaseTs: 0 }, now = at(2026, 11, 7, 18);
  const day = '2026-11-03', noon = at(2026, 11, 3, 12);
  expect(C.editTs([], P, 'x', Infinity, day, now) === noon, 'an empty past date: noon', C.editTs([], P, 'x', Infinity, day, now) - noon);
  expect(C.editTs([], P, 'x', Infinity, '2026-11-07', now) === now, 'today: now');
  // Two sessions that day, both after noon: a backfill (the next planned one) goes after them both.
  const two = [{ id: 'a', date: day, ts: at(2026, 11, 3, 17) }, { id: 'b', date: day, ts: at(2026, 11, 3, 19) }];
  expect(C.editTs(two, P, 'x', Infinity, day, now) === at(2026, 11, 3, 19) + 1, 'a backfill goes after the sessions already on its date', C.editTs(two, P, 'x', Infinity, day, now));
  // An edit moving a session onto that date keeps its old place: after what was before it, before what was after it.
  const mid = at(2026, 11, 3, 18);
  expect(C.editTs(two, P, 'x', mid, day, now) === at(2026, 11, 3, 17) + 1, 'an edit lands right after the session it ran after, before the one it ran before', C.editTs(two, P, 'x', mid, day, now) - mid);
  expect(C.editTs(two, P, 'x', at(2026, 11, 1, 12), day, now) === noon, 'an edit from an earlier date goes before them (noon is before both)');
  const early = [{ id: 'a', date: day, ts: at(2026, 11, 3, 9) }, { id: 'b', date: day, ts: at(2026, 11, 3, 10) }];
  expect(C.editTs(early, P, 'x', at(2026, 11, 1, 12), day, now) === at(2026, 11, 3, 9) - 1, 'and before them when they are both before noon', C.editTs(early, P, 'x', at(2026, 11, 1, 12), day, now));
  expect(C.editTs(early, P, 'x', Infinity, day, now) === noon, 'a backfill after two morning sessions stays at noon');
  expect(C.editTs(two, P, 'a', two[0].ts, day, now) === noon, 'a session does not order against itself');
  // A restart or a max set by hand that day: the session counts after it.
  const reset = at(2026, 11, 3, 15);
  expect(C.editTs([], { chronicSince: reset, calibBaseTs: 0 }, 'x', Infinity, day, now) === reset + 1, 'after a restart that day');
  expect(C.editTs([], { chronicSince: 0, calibBaseTs: reset }, 'x', Infinity, day, now) === reset + 1, 'after a max reset that day');
  expect(C.backTs({ chronicSince: at(2026, 11, 2, 15), calibBaseTs: 0 }, day, now) === noon, 'a restart on another date does not move it');
  expect(C.editTs([{ id: 'a', date: day, ts: reset + 1 }], { chronicSince: reset, calibBaseTs: 0 }, 'x', 0, day, now) === reset + 1, 'squeezed before a later session, still never before a restart that day');
  expect(C.backTs({ chronicSince: 0, calibBaseTs: reset }, day, now) === reset + 1 && C.backTs({ chronicSince: at(2026, 11, 3, 9), calibBaseTs: 0 }, day, now) === noon, 'backTs: after a reset that day, unless noon already is');
  // No room between two sessions one millisecond apart: never before the one it came after.
  const t0 = noon + 100, tight = [{ id: 'a', date: day, ts: t0 }, { id: 'b', date: day, ts: t0 + 1 }];
  const t = C.editTs(tight, P, 'x', t0 + 0.5, day, now);
  expect(t === t0 + 1, 'never before the session it came after', t - t0);
}

// ---------- cleanW / cleanReps ----------
{
  expect(C.cleanW('102.6') === 102.5 && C.cleanW('102.4') === 102.5 && C.cleanW('45') === 45, 'weights round to a quarter pound');
  expect(C.cleanW('-5') === null && C.cleanW('abc') === null && C.cleanW('Infinity') === null, 'nonsense weights are none');
  expect(C.cleanW('5000') === 2000, 'weights stop at 2000');
  expect(C.cleanReps('7.6') === 8 && C.cleanReps('31') === 30 && C.cleanReps('-1') === null && C.cleanReps('x') === null, 'reps round and stop at 30');
  expect(C.cleanW('') === 0, 'an empty field reads as 0 (app.js checks for empty before calling)');
}

// ---------- oddEntry: the typo check ----------
{
  const st = mk();
  const main = { load: 'bar', lift: 'squat', ex: 'comp_squat', plannedW: 265 }, acc = { load: 'stack', lift: null, ex: 'lat_pulldown', target: 120, repRange: [10, 13] };
  const work = { kind: 'work', w: 265, reps: 5 };
  expect(C.oddEntry(st, main, work, 265, 5) === null, 'the plan itself is not odd');
  expect(C.oddEntry(st, main, work, 245, 5) === null && C.oddEntry(st, main, work, 285, 5) === null, 'a sensible change is not odd');
  const drop = C.oddEntry(st, main, work, 26.5, null);
  expect(drop && drop.field === 'w' && drop.use === 265, 'a dropped digit is asked about, offering the plan', drop);
  expect(C.oddEntry(st, main, work, 2650, null).field === 'w', 'a doubled digit is asked about');
  const under = C.oddEntry(st, main, work, 40, null);
  expect(under && /empty bar/.test(under.msg) && under.use === 265, 'under the empty bar', under);
  expect(C.oddEntry(st, acc, { kind: 'work', w: 120, reps: 10 }, 0, null).msg === '0 lb.', 'zero');
  expect(C.oddEntry(st, main, Object.assign({}, work, { okW: 26.5 }), 26.5, null) === null, 'a weight you confirmed is not asked again');
  expect(C.oddEntry(st, main, { kind: 'warm', w: 135, reps: 5 }, 13.5, 50) === null, 'warm-ups are free');
  expect(C.oddEntry(st, { load: 'bw', lift: null, ex: 'hanging_raise' }, { kind: 'work', w: null, reps: 12 }, 500, null) === null, 'a bodyweight weight is not checked');
  expect(C.oddEntry(st, acc, { kind: 'work', w: 120, reps: 10 }, 230, null) === null && C.oddEntry(st, acc, { kind: 'work', w: 120, reps: 10 }, 250, null).field === 'w', 'accessories get a wider band (half to double)');
  const open = { kind: 'single', w: null, reps: 1, open: true }, rm = st.lifts.squat.oneRM;
  expect(C.oddEntry(st, main, open, Math.round(rm * 0.8), null) === null && C.oddEntry(st, main, open, Math.round(rm * 0.7), null).use === null, 'an open single is checked against the max, with no weight offered');
  const openUnder = C.oddEntry(st, main, open, 38, null); // C2P2-02: not "Use 45 lb", the empty bar as the test
  expect(openUnder && /empty bar/.test(openUnder.msg) && openUnder.use === null, 'an open single under the bar offers no weight either (Fix it)', openUnder);
  const openMsg = C.oddEntry(st, main, open, Math.round(rm * 1.2), null).msg;
  expect(openMsg.includes('against your 1RM of ' + rm) && !openMsg.includes('planned'), 'the open single is said to be checked against your 1RM, not a plan', openMsg);
  const reps = C.oddEntry(st, main, work, null, 18);
  expect(reps && reps.field === 'r' && reps.use === 5, '18 reps for 5 is asked about', reps);
  expect(C.oddEntry(st, main, work, null, 13) === null, '13 for 5 is a real (if odd) set');
  expect(C.oddEntry(st, acc, { kind: 'work', w: 120, reps: 10 }, null, 21) === null && C.oddEntry(st, acc, { kind: 'work', w: 120, reps: 10 }, null, 22).field === 'r', 'a rep range checks against its top');
  expect(C.oddEntry(st, main, Object.assign({}, work, { okR: 18 }), null, 18) === null, 'reps you confirmed are not asked again');
  // C1P4 (audit 17): a dropped digit downwards on a set of ten or more (1 for 10) would read as a miss; 0 stays a plain miss.
  { const ten = { kind: 'work', w: 135, reps: 10 }, sec = { load: 'bar', lift: 'bench', ex: 'comp_bench', plannedW: 135 };
    const one = C.oddEntry(st, sec, ten, null, 1), two = C.oddEntry(st, acc, { kind: 'work', w: 120, reps: 10 }, null, 2);
    expect(one && one.field === 'r' && one.use === 10 && /^1 rep against a planned 10\./.test(one.msg), '1 rep for 10 is asked about, offering 10', one);
    expect(two && two.use === 10 && /2 reps against a planned 10–13/.test(two.msg), 'and 2 on a 10-13 range, offering its bottom', two);
    expect(C.oddEntry(st, sec, ten, null, 0) === null && C.oddEntry(st, sec, ten, null, 3) === null && C.oddEntry(st, main, work, null, 1) === null, '0 (a miss), 3 for 10 and 1 for 5 are not asked');
    expect(C.oddEntry(st, sec, Object.assign({}, ten, { okR: 1 }), null, 1) === null, 'and a kept 1 is not asked again'); }
  expect(E.sanitizeState({ lastReport: { title: '', lines: ['x'] } }).lastReport.title === 'Update', 'an empty report title loads as it reloads (C1P4 cycle 1)');
  expect(E.sanitizeState({ sessions: [{ id: '__proto__', exercises: [] }, { id: 's_1', exercises: [] }] }).sessions.map(x => x.id).join() === 's_1', 'a session id of __proto__ is refused (C1P4, audit 18)');
  // A14-C2-09: a set carrying the weight typed on an earlier set offers that weight, not the plan.
  { const e2 = Object.assign({}, main, { plannedW: 170, sets: [{ kind: 'work', w: 170, reps: 5, done: true, actualW: 175 }, { kind: 'work', w: 170, reps: 5, actualW: 175, manualW: true, carriedFrom: 0 }] });
    const slip = C.oddEntry(st, e2, e2.sets[1], 36, null);
    expect(slip && slip.use === 175 && slip.carried === true, '175 carried, a slip to 36: "Use 175 lb"', slip);
    const far = C.oddEntry(st, e2, e2.sets[1], 17.5 * 10 * 10, null);
    expect(far && far.use === 175 && far.carried && /planned 170/.test(far.msg), 'a doubled digit (1750) on a carried 175 also offers 175; the message still names the plan', far);
    const zero = C.oddEntry(st, e2, e2.sets[1], 0, null), under = C.oddEntry(st, e2, e2.sets[1], 40, null);
    expect(zero.use === 175 && zero.carried && under.use === 175 && under.carried, 'the carried weight is offered for 0 lb and under the bar too', { zero, under });
    const plain = C.oddEntry(st, e2, Object.assign({}, e2.sets[1], { carriedFrom: null }), 36, null);
    expect(plain.use === 170 && !plain.carried, 'a set not carrying a weight still offers the plan', plain);
    const light = Object.assign({}, e2, { sets: [{ kind: 'work', w: 170, reps: 5, done: true, actualW: 40 }, e2.sets[1]] });
    expect(C.oddEntry(st, light, light.sets[1], 20, null).use === 170, 'a carried weight under the bar is never offered', C.oddEntry(st, light, light.sets[1], 20, null));
    expect(C.oddEntry(st, e2, Object.assign({}, e2.sets[1], { kind: 'test' }), 36, null).carried === undefined, 'only work sets carry'); }
}

// ---------- rebaseExercise: the sets not lifted yet, after a max, TM %, bar or plate change ----------
{
  const plan = (st) => { st.program.dayIdx = 0; const s = E.buildSession(st, 'full'); const e = s.exercises.find(x => x.slotKey === 'squat_primary'); e.plannedW = e.sets.find(x => x.kind === 'work').w; return e; }; // plannedW: set when the session starts
  // A new max: every set not lifted yet moves, typed and lifted ones stay, the effort re-aims, warm-ups follow.
  {
    const st = mk(), e = plan(st);
    const work = e.sets.filter(x => x.kind === 'work'), warm = e.sets.filter(x => x.kind === 'warm');
    work[0].done = true; work[0].actualW = work[0].w; work[1].manualW = true; work[1].actualW = work[1].w + 10; work[2].actualW = work[2].w + 5;
    const lifted = work[0].w, typed = work[1].actualW, oldPlan = e.plannedW, warmBefore = clone(warm);
    E.applyTM(st, 'squat', 395);
    const r = C.rebaseExercise(st, e, false);
    const w2 = e.sets.filter(x => x.kind === 'work');
    expect(e.plannedW > oldPlan && r.moved === w2.length - 2, 'a new max moves the plan and the sets not lifted or typed', { r, oldPlan, now: e.plannedW });
    expect(w2[0].w === lifted && w2[0].done && w2[1].actualW === typed && w2[1].manualW, 'a lifted set and a typed weight stay as they are');
    expect(w2[2].actualW === null && w2[2].w === E.loadRound(st, st.lifts.squat.tm * w2[2].pct), 'a correction on a set not lifted yet gives way to the new plan', w2[2]);
    { const exact = 10 - E.expectedRIR(e.plannedW / st.lifts.squat.oneRM, w2[0].reps);
    expect(w2.slice(2).every(x => x.rpeTarget === Math.min(10, Math.max(5, Math.round((exact + (x.rise || 0)) * 2 + 1e-9) / 2))) && w2.slice(2).some(x => x.rise > 0) && e.rpeTarget === E.plannedRPE(e.plannedW / st.lifts.squat.oneRM, w2[0].reps), 'the planned effort follows the new max, each set keeping its set-to-set rise', w2.map(x => [x.rpeTarget, x.rise])); }
    expect(r.rebuilt && JSON.stringify(e.sets.filter(x => x.kind === 'warm').map(x => x.w)) !== JSON.stringify(warmBefore.map(x => x.w)), 'warm-ups are built for the new plan', r);
  }
  {
    const st = mk(), e = plan(st); e.sets.find(x => x.kind === 'warm').done = true;
    E.applyTM(st, 'squat', 395);
    const warm = clone(e.sets.filter(x => x.kind === 'warm')), r = C.rebaseExercise(st, e, false);
    expect(!r.rebuilt && JSON.stringify(e.sets.filter(x => x.kind === 'warm')) === JSON.stringify(warm), 'warm-ups stay once one is lifted');
  }
  {
    const st = mk({ warmupSets: false }), e = plan(st); E.applyTM(st, 'squat', 395);
    expect(!C.rebaseExercise(st, e, false).rebuilt, 'no warm-ups are built with warm-ups off');
    const st2 = mk(), e2 = plan(st2); E.applyTM(st2, 'squat', 395);
    expect(!C.rebaseExercise(st2, e2, true).rebuilt, 'nor in a test');
  }
  // The same plan after a plate change: the work sets stay; warm-ups the plates cannot make are rebuilt.
  {
    const st = mk(), e = plan(st), work = clone(e.sets.filter(x => x.kind === 'work'));
    const w = e.sets.find(x => x.kind === 'warm' && x.w > st.settings.barWeight); w.w += 2.5; // a weight the plates cannot make
    const r = C.rebaseExercise(st, e, false);
    expect(r.moved === 0 && JSON.stringify(e.sets.filter(x => x.kind === 'work')) === JSON.stringify(work), 'the same plan leaves the work sets alone');
    expect(r.rebuilt && e.sets.filter(x => x.kind === 'warm').every(x => E.loadRound(st, x.w) === x.w), 'warm-ups the plates cannot make are built again', e.sets.filter(x => x.kind === 'warm').map(x => x.w));
    const again = clone(e.sets); const r2 = C.rebaseExercise(st, e, false);
    expect(!r2.rebuilt && r2.moved === 0 && JSON.stringify(e.sets) === JSON.stringify(again), 'and once they are loadable, nothing changes');
    const typedWarm = e.sets.find(x => x.kind === 'warm' && x.w > st.settings.barWeight); typedWarm.w += 2.5; typedWarm.manualW = true;
    expect(!C.rebaseExercise(st, e, false).rebuilt, 'a warm-up you typed is yours, even off the plates');
  }
  // Strength week 3's opener single on the same plan: re-rounded to the plates; carried weights keep pointing at their set.
  {
    const st = mk(); st.program.blockIdx = E.BLOCKS.findIndex(b => b.id === 'strength'); st.program.macroPos = E.MACRO.findIndex(m => m.block === 'strength'); st.program.week = 3;
    const e = plan(st), single = e.sets.find(x => x.kind === 'single');
    expect(!!single, 'Strength week 3 opens with a single');
    if (single) {
      const right = single.w; single.w += 1.25;
      const work = e.sets.filter(x => x.kind === 'work'); work[2].carriedFrom = e.sets.indexOf(work[1]); work[2].manualW = true; work[1].manualW = true; work[1].actualW = work[2].actualW = work[1].w + 5;
      const target = e.sets.indexOf(work[1]);
      e.sets.find(x => x.kind === 'warm' && x.w > st.settings.barWeight).w += 2.5;
      const nWarm = e.sets.filter(x => x.kind === 'warm').length, r = C.rebaseExercise(st, e, false);
      const nWarm2 = e.sets.filter(x => x.kind === 'warm').length;
      expect(single.w === right, 'the opener single is re-rounded on the same plan', { was: right, now: single.w });
      expect(r.rebuilt && work[2].carriedFrom === target + (nWarm2 - nWarm) && e.sets[work[2].carriedFrom] === work[1], 'a carried weight still points at the set it came from after the warm-ups change', { from: work[2].carriedFrom, nWarm, nWarm2 });
    }
  }
  // A much higher max adds a warm-up step: a carried weight shifts with the list.
  {
    const st = mk(); st.program.blockIdx = E.BLOCKS.findIndex(b => b.id === 'strength'); st.program.macroPos = E.MACRO.findIndex(m => m.block === 'strength'); st.program.week = 3;
    const e = plan(st), work = e.sets.filter(x => x.kind === 'work');
    work[1].manualW = true; work[1].actualW = work[1].w + 5; work[2].manualW = true; work[2].actualW = work[1].actualW; work[2].carriedFrom = e.sets.indexOf(work[1]);
    const nWarm = e.sets.filter(x => x.kind === 'warm').length; E.applyTM(st, 'squat', 600); C.rebaseExercise(st, e, false);
    expect(e.sets.filter(x => x.kind === 'warm').length === nWarm + 1 && e.sets[work[2].carriedFrom] === work[1], 'a carried weight follows its set when a warm-up is added', work[2].carriedFrom);
  }
  expect(C.rebaseExercise(mk(), { lift: null, ex: 'lat_pulldown', sets: [] }, false) === null, 'accessories are not rebased');
}

// ---------- packState: the per-session cache gives exactly pack()'s bytes ----------
{
  const st = mk();
  for (let i = 0; i < 8; i++) { st.program.dayIdx = i % 4; const s = E.buildSession(st, 'full'); Object.assign(s, { id: 'p' + i, ts: 100 + i, date: '2026-01-0' + (i + 1), mesoCount: 0, blockIdx: 0, dayIdx: i % 4, skippedSlots: [], post: { difficulty: 2 }, savedAt: 200 + i }); s.exercises.forEach(e => e.sets.forEach((x, j) => { x.done = j % 4 !== 3; x.actualW = j === 2 ? (x.w || 0) + 5 : x.w; x.actualReps = j === 1 ? x.reps - 1 : x.reps; x.rpe = j === 2 ? 8 : null; })); st.sessions.push(s); }
  const clean = E.sanitizeState(JSON.parse(JSON.stringify(st)), { trusted: true });
  expect(C.packState(clean) === C.pack(clean), 'cached pack = uncached pack');
  expect(C.packState(clean) === C.pack(clean), 'and again, from the cache');
  const last = clean.sessions[clean.sessions.length - 1];
  last.soreness = { legs: 2, push: 1, hinge: 3 };
  expect(C.packState(clean) !== C.pack(clean), 'an untouched change is not seen by the cache (why saveNow writes an uncached pack on the way out)');
  C.touchSession(last);
  expect(C.packState(clean) === C.pack(clean), 'a touched change is');
  clean.current = E.buildSession(clean, 'full'); Object.assign(clean.current, { id: 'c1', ts: 999, date: '2026-01-20', phase: 'lift', startedAt: 999, skippedSlots: [] });
  clean.current.exercises[0].sets[0].done = true; clean.current.exercises[0].sets[0].actualW = clean.current.exercises[0].sets[0].w; clean.current.exercises[0].sets[0].actualReps = clean.current.exercises[0].sets[0].reps;
  expect(C.packState(clean) === C.pack(clean), 'with a session in progress too');
  const stored = JSON.parse(C.pack(clean));
  expect(stored.sessions.every(s => s.pk === 1) && !stored.current.pk && stored.current.exercises[0].sets[0].actualW != null, 'finished sessions are compacted, the open one never');
  expect(JSON.stringify(E.sanitizeState(JSON.parse(C.pack(clean)), { trusted: true })) === JSON.stringify(E.sanitizeState(JSON.parse(JSON.stringify(clean)), { trusted: true })), 'and it all loads back the same');
  const sess = clean.sessions[0], comp = C.compactSession(sess);
  expect(comp !== sess && comp.pk === 1 && sess.pk === undefined && sess.exercises[0].sets.some(x => x.actualW != null), 'compacting copies: the session in memory keeps its values');
  const oldSet = clone(sess); oldSet.exercises[0].sets.find(x => x.done && x.w != null).actualW = null;
  expect(C.compactSession(oldSet) === oldSet, 'a session with a done set and no weight on record is stored as it is');
}

// ---------- C1P4-03: the sanitizer keeps what the app writes (each check failed under one mutant of sanitize.js or appcore.js) ----------
{
  const set = (o) => Object.assign({ kind: 'work', w: 265, reps: 5, pct: 0.75, done: true, actualW: 265, actualReps: 5, rpe: 8 }, o);
  const sess = (id, ts, sets, extra) => Object.assign({ id, ts, date: '2026-01-0' + ts, mesoCount: 0, blockIdx: 0, dayIdx: 0, week: 1, savedAt: ts, exercises: [{ ex: 'comp_squat', slotKey: 'squat_primary', role: 'primary', lift: 'squat', sets }] }, extra || {});
  const raw = {
    lifts: { squat: { oneRM: 365, ratedAtBlockStart: 0 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, lastBackupKind: 'restore',
    settings: { autoCalibrate: false, warmupSets: false, plates: [2.5, 45, 10, 25, 5, 35] }, acc: { lat_pulldown: { weight: 120, updated: '2026-01-02', suspect: 1200 } },
    program: { blockIdx: 0, week: 9, macroPos: 3, blockClean: false },
    sessions: [sess('s3', 3, [set({ actualReps: 0, rpe: 10 })], { calib: { squat: [365, 360], bench: [255, null] } }), sess('s1', 1, [set({ done: false, actualW: null, actualReps: null, rpe: null })]), sess('s2', 2, [set({ autoW: true }), set({ done: false, actualW: null, actualReps: null, rpe: null })]), sess('s1', 9, [set({ actualReps: 1 })])],
    current: Object.assign(sess('c1', 10, [set({ done: false })]), { phase: 'cardio', cardioRun: { start: 5, pausedTotal: 0, paused: true } }),
  };
  const a = E.sanitizeState(clone(raw), { trusted: true }), b = E.sanitizeState(JSON.parse(C.pack(a)), { trusted: true });
  for (const [tag, st] of [['sanitized', a], ['packed and loaded', b]]) {
    const byId = (id) => st.sessions.find(x => x.id === id), x3 = byId('s3').exercises[0].sets[0], x1 = byId('s1').exercises[0].sets[0];
    expect(x3.actualReps === 0 && x3.done, tag + ': a missed set (0 reps) stays 0', x3);
    const y2 = byId('s2').exercises[0].sets[1];
    expect(x1.actualW === null && x1.actualReps === null && !x1.done && y2.actualW === null && y2.actualReps === null && !y2.done, tag + ': a set not done gets no plan values, in a compacted session too', [x1, y2]);
    expect(st.sessions.map(x => x.id).join() === 's1,s2,s3' && byId('s1').ts === 1, tag + ': sessions load in time order, one per id (the first)', st.sessions.map(x => x.id + ':' + x.ts));
    expect(byId('s2').exercises[0].sets[0].autoW === false, tag + ': a logged set never carries autoW');
    expect(JSON.stringify(byId('s3').calib) === '{"squat":[365,360]}', tag + ': a calibration pair needs both sides', byId('s3').calib);
    expect(st.settings.autoCalibrate === false && st.settings.warmupSets === false && st.program.blockClean === false, tag + ': default-true flags stay off', [st.settings.autoCalibrate, st.settings.warmupSets, st.program.blockClean]);
    expect(st.settings.plates.join() === '45,35,25,10,5,2.5', tag + ': plates heaviest first', st.settings.plates);
    expect(st.lifts.squat.tm === 327.5 && st.lifts.squat.tm === E.roundTo(365 * st.settings.tmPct, 2.5), tag + ': the TM is rebuilt as applyTM rounds it (2.5)', st.lifts.squat.tm);
    expect(st.lifts.squat.ratedAtBlockStart === 0 && st.lifts.bench.ratedAtBlockStart === null, tag + ': ratedAtBlockStart 0 stays 0, missing stays null (C1P2-03)', [st.lifts.squat.ratedAtBlockStart, st.lifts.bench.ratedAtBlockStart]);
    expect(st.program.week === E.totalWeeks(E.BLOCKS[0]) && E.MACRO[st.program.macroPos].block === E.BLOCKS[st.program.blockIdx].id, tag + ': the week stays in its block, the macro position on its block', [st.program.week, st.program.macroPos]);
    expect(st.acc.lat_pulldown.suspect === 1200 && st.lastBackupKind === 'restore', tag + ': an accessory weight held as suspect, and a restore as the last backup', [st.acc.lat_pulldown, st.lastBackupKind]);
    expect(st.current && st.current.phase === 'post' && !('cardioRun' in st.current) && !('cardioMin' in st.current) && st.current.post && st.current.post.difficulty === 0, tag + ': a session an older build left on the bike step opens on the step before it, with no bike clock', st.current && [st.current.phase, Object.keys(st.current).filter(k => /cardio/.test(k))]);
  }
  expect(!E.sanitizeState(Object.assign(clone(raw), { lifts: { squat: { oneRM: 365 }, bench: { oneRM: 0 }, deadlift: { oneRM: 425 } } })).setupDone, 'a program with a max of 0 is not set up');
  // Logged after the fact: a restart at exactly noon, and a session with the same time as the one moved.
  const P = { chronicSince: 0, calibBaseTs: at(2026, 11, 3, 12) }, now = at(2026, 11, 7, 18);
  expect(C.backTs(P, '2026-11-03', now) === at(2026, 11, 3, 12) + 1, 'a max reset at exactly noon: noon + 1 ms', C.backTs(P, '2026-11-03', now) - at(2026, 11, 3, 12));
  const t = at(2026, 11, 3, 18), list = [{ id: 'a', date: '2026-11-03', ts: t }];
  expect(C.editTs(list, { chronicSince: 0, calibBaseTs: 0 }, 'x', t, '2026-11-03', now) < t, 'a session moved from the very time of another goes before it (it was not after it)', C.editTs(list, { chronicSince: 0, calibBaseTs: 0 }, 'x', t, '2026-11-03', now) - t);
  expect(C.cleanW('102.3') === 102.25 && C.cleanW('102.13') === 102.25 && C.cleanW('102.12') === 102, 'weights keep quarter pounds (micro plates)', [C.cleanW('102.3'), C.cleanW('102.13'), C.cleanW('102.12')]);
  // A rebase leaves the effort a done set was aimed at as it was.
  { const st = mk(); st.program.dayIdx = 0; const s = E.buildSession(st, 'full'), e = s.exercises.find(x => x.slotKey === 'squat_primary'); e.plannedW = e.sets.find(x => x.kind === 'work').w;
    const w0 = e.sets.find(x => x.kind === 'work'); w0.done = true; w0.actualW = w0.w; w0.actualReps = w0.reps; const aimed = w0.rpeTarget;
    E.applyTM(st, 'squat', 405); C.rebaseExercise(st, e, false);
    expect(w0.rpeTarget === aimed && e.sets.some(x => x.kind === 'work' && !x.done && x.rpeTarget !== aimed), 'a rebase re-aims the sets not lifted, not the one already done', [aimed, w0.rpeTarget]); }
}

// ---------- Audit 19 (C1P10): what the sanitizer rebuilds, and the typo check's other bounds ----------
{
  const lifts = { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, slot = Object.keys(E.SWAPS).find(k => E.SWAPS[k].includes('lat_pulldown'));
  const sess = (extra) => Object.assign({ id: 's_1', ts: 5, date: '2026-01-02', exercises: [{ ex: 'comp_squat', slotKey: 'squat_primary', role: 'primary', lift: 'bench', sets: [{ w: 300, reps: 5, done: true }] }, { ex: 'lat_pulldown', slotKey: slot, lift: 'squat', repRange: [13, 10] }, { ex: 'comp_bench', slotKey: 'bench_secondary' }] }, extra || {});
  const st = E.sanitizeState({ lifts, setupDone: true, sessions: [sess()], current: sess({ id: 's_2', phase: 'edit', editOf: 's_1' }), undo: { label: '', snap: '{"program":{}}' } }, { trusted: true });
  const ex = st.sessions[0].exercises;
  expect(ex[0].lift === 'squat' && ex[1].lift === null && ex[2].lift === null, "a main-lift exercise counts for the catalog's own lift, never another (C1P10-03)", ex.map(e => e.lift));
  expect(ex[1].repRange.join() === '13,13' && E.sanitizeState({ sessions: [sess()] }).sessions[0].exercises[1].repRange[0] <= 13, 'a rep range never runs backwards (C1P10-02)', ex[1].repRange);
  expect(E.sanitizeSession({ id: 'a', exercises: [{ ex: 'lat_pulldown', slotKey: slot, repRange: [10, 13] }] }, st).exercises[0].repRange.join() === '10,13', 'and a range the right way round is kept');
  expect(st.undo.label === 'Undo' && C.pack(E.sanitizeState(JSON.parse(C.pack(st)), { trusted: true })) === C.pack(st), 'an Undo with an empty label loads as it reloads (C1P10-01)', st.undo.label);
  expect(st.current && st.current.phase === 'edit' && !('startedAt' in st.current), 'an open edit gets no start time on load (C1P10-04)', st.current && st.current.startedAt);
  const live = E.sanitizeState({ lifts, setupDone: true, current: sess({ id: 's_3', phase: 'lift' }) }, { trusted: true }).current, kept = E.sanitizeState({ lifts, setupDone: true, current: sess({ id: 's_3', phase: 'lift', startedAt: 777 }) }, { trusted: true }).current;
  expect(live.startedAt > 1e12 && kept.startedAt === 777, 'a session being lifted keeps its start time, or gets now when it has none', [live.startedAt, kept.startedAt]);
  // The typo check, both sides of the bounds the checks above do not pin.
  const s0 = mk(), bar = s0.settings.barWeight, rm = s0.lifts.squat.oneRM, odd = (e, x, w, r) => !!C.oddEntry(s0, e, x, w, r);
  const main = { load: 'bar', lift: 'squat', ex: 'comp_squat', plannedW: 265 }, acc = { load: 'machine', lift: null, ex: 'lat_pulldown', target: 120, repRange: [10, 13] }, a120 = { kind: 'work', w: 120, reps: 10 }, open = { kind: 'single', w: null, reps: 1, open: true };
  expect(!odd(main, { kind: 'work', w: 60, reps: 5 }, bar, null) && odd(main, { kind: 'work', w: 60, reps: 5 }, bar - 0.25, null), 'the empty bar itself is not asked about, a quarter pound under it is');
  expect(!odd(acc, a120, 60, null) && odd(acc, a120, 59.75, null) && !odd(acc, a120, 240, null) && odd(acc, a120, 240.25, null), 'an accessory is asked about under half or over double its plan, not at them');
  expect(!odd(main, open, rm * 0.75, null) && odd(main, open, rm * 0.75 - 0.25, null) && !odd(main, open, rm * 1.15, null) && odd(main, open, rm * 1.15 + 0.25, null), 'the open single is asked about under 75% or over 115% of the max, not at them');
  expect(!odd(main, { kind: 'work', w: 265, reps: 5 }, null, 13) && odd(main, { kind: 'work', w: 265, reps: 5 }, null, 14) && !odd(main, { kind: 'work', w: 265, reps: 9 }, null, 1) && odd(main, { kind: 'work', w: 265, reps: 10 }, null, 2), 'reps: 8 over the plan is real, 9 over is asked; the low check starts at a set of ten');
  // C1P10-D01: a first accessory weight has nothing to be checked against; a slip is asked about the next time, and keeping the fix there is taken.
  const first = Object.assign({}, acc, { target: null });
  expect(C.oddEntry(s0, first, { kind: 'work', w: null, reps: 10 }, 400, null) === null && C.oddEntry(s0, first, { kind: 'work', w: null, reps: 10 }, 0, null).msg === '0 lb.', 'a first accessory weight is only asked about at 0');
  const next = C.oddEntry(s0, Object.assign({}, acc, { target: 400 }), { kind: 'work', w: 400, reps: 10 }, 40, null);
  const prog = (okW) => E.accessoryProgress(s0, { load: 'machine', repRange: [10, 13], prevW: 400, prevSuspect: null, cut: 0, sets: [{ kind: 'work', done: true, w: 40, okW, actualReps: 11, reps: 10 }] });
  expect(next && next.field === 'w' && prog(40).weight === 40 && prog(undefined).weight === 400 && prog(undefined).suspect === 40, 'a slip in it (400 for 40) is asked about when 40 is typed next time, and 40 kept there becomes the weight', [next, prog(40), prog(undefined)]);
}

// ---------- The layoff rule's tiers ----------
{
  expect([6, 13, 14, 20, 21, 41, 42, 400].map(C.layoffTier).join() === '1,1,2,2,3,3,4,4', 'tiers at 14, 21 and 42 days', [6, 13, 14, 20, 21, 41, 42, 400].map(C.layoffTier));
  expect(JSON.stringify(C.layoffHandled('2026-10-01:2:1', '2026-10-01')) === '{"tier":2,"cut":1}', 'what was taken for this gap');
  expect(JSON.stringify(C.layoffHandled('2026-10-01', '2026-10-01')) === '{"tier":3,"cut":0}', 'an older bare date stays handled as tier 3');
  expect(JSON.stringify(C.layoffHandled('2026-09-01:4:2', '2026-10-01')) === '{"tier":0,"cut":0}', 'another gap starts fresh');
  expect(JSON.stringify(C.layoffHandled(null, '2026-10-01')) === '{"tier":0,"cut":0}', 'nothing taken');
  const plain = { isRest: false, isDeload: false }, easy = { isRest: true, isDeload: false }, dl = { isRest: false, isDeload: true };
  expect(!C.layoffOffer(6, 0, plain) && C.layoffOffer(7, 0, plain), 'offered from 7 days');
  expect(!C.layoffOffer(10, 0, easy) && !C.layoffOffer(10, 0, dl) && C.layoffOffer(14, 0, dl), 'a deload or easy week covers a short gap, not a long one');
  expect(!C.layoffOffer(10, 1, plain) && C.layoffOffer(15, 1, plain) && !C.layoffOffer(15, 2, plain) && C.layoffOffer(45, 3, plain), 'offered again only when the gap reaches a higher tier');
}

// ---------- F26: the claude.ai copy's merge, with a stubbed account store ----------
function stubDb(state, sessions, opts) {
  const docs = new Map(); if (state) docs.set('app/state', clone(state)); for (const s of sessions || []) docs.set('sessions/' + s.id, clone(s));
  const o = opts || {}, log = [];
  const db = {
    docs, log,
    doc: (p) => ({ get: async () => { if (o.failGet) throw new Error('offline'); if (o.hang) return new Promise(() => {}); return { exists: docs.has(p), data: () => clone(docs.get(p)) }; }, set: async (v) => { log.push(['set', p]); docs.set(p, clone(v)); }, delete: async () => { log.push(['delete', p]); if (o.failDelete) throw new Error('lost'); docs.delete(p); } }),
    collection: (c) => ({ limit: () => ({ get: async () => ({ docs: [...docs.keys()].filter(k => k.startsWith(c + '/')).map(k => ({ data: () => clone(docs.get(k)) })) }) }) }),
  };
  return db;
}
// What Store.init then writes (app.js applies the same three lists through its chain).
async function apply(db, m) {
  if (m.pushAll && m.state) { const copy = Object.assign({}, m.state); delete copy.sessions; await db.doc('app/state').set(copy); for (const x of m.state.sessions || []) await db.doc('sessions/' + x.id).set(x); }
  for (const x of m.pushSessions) await db.doc('sessions/' + x.id).set(x);
  for (const id of m.deleteIds) await db.doc('sessions/' + id).delete().catch(() => {});
}
// The merge as it was before the deleted-id list (frozen): with no list anywhere, the new one must agree.
function oldMerge(local, remote, remoteSessions) {
  const localSessions = (local && Array.isArray(local.sessions)) ? local.sessions : [];
  const byId = new Map(); for (const x of remoteSessions.concat(localSessions)) { if (!x || !x.id) continue; const o = byId.get(x.id); if (!o || (x.savedAt || x.ts || 0) > (o.savedAt || o.ts || 0)) byId.set(x.id, x); }
  const merged = Array.from(byId.values()).sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const localNewer = local && (local.updatedAt || 0) > (remote.updatedAt || 0);
  return { state: Object.assign({}, localNewer ? local : remote, { sessions: merged }), pushAll: !!localNewer, pushSessions: localSessions.filter(x => { const r = remoteSessions.find(y => y && y.id === x.id); return !r || (x.savedAt || x.ts || 0) > (r.savedAt || r.ts || 0); }) };
}
const S = (id, ts, extra) => Object.assign({ id, ts, date: '2026-10-0' + ts, savedAt: ts * 10, exercises: [] }, extra || {});
let finished = false;
process.on('exit', (code) => { if (!finished && code === 0) { console.log('FAIL the async checks never finished (a promise hung)'); process.exitCode = 1; } });
(async () => {
  // noteDeleted / noteLive
  let l = C.noteDeleted(undefined, 'a'); l = C.noteDeleted(l, 'b'); l = C.noteDeleted(l, 'a');
  expect(l.join() === 'b,a', 'a deleted id is listed once, newest last', l);
  for (let i = 0; i < 400; i++) l = C.noteDeleted(l, 's' + i);
  expect(l.length === C.DELETED_CAP && l[l.length - 1] === 's399' && !l.includes('a'), 'the list keeps the newest 300', l.length);
  expect(C.noteLive(['a', 'b', 'c'], ['b']).join() === 'a,c' && C.noteLive(['a', 'b'], 'a').join() === 'b' && C.noteLive(undefined, 'a').length === 0, 'a live session comes off the list');
  // The sanitizer: kept (the newest 300, valid ids only) when there are any; absent otherwise, so the phone app stores what it always did.
  const sd = E.sanitizeState({ deletedIds: ['s_1', 's_1', 'bad id!', 5, 's_2'] }, { trusted: true });
  expect(!('deletedIds' in E.sanitizeState({ deletedIds: ['s_1'] })) && !('deletedIds' in E.sanitizeState({ deletedIds: ['s_1'] }, { trusted: false })), 'a backup or pasted state cannot bring a list of sessions to delete');
  expect(JSON.stringify(sd.deletedIds) === '["s_1","s_2"]', 'the sanitizer keeps valid ids once', sd.deletedIds);
  expect(!('deletedIds' in E.sanitizeState({})) && !('deletedIds' in E.sanitizeState({ deletedIds: [] })), 'no list, no key');
  expect(E.sanitizeState({ deletedIds: Array.from({ length: 900 }, (_, i) => 's' + i) }, { trusted: true }).deletedIds.length === 300, 'capped on load too');
  { // An open edit of a logged session keeps the names it was logged under, like the stored session (a reload mid-edit used to rename a sumo pull)
    const sumo = E.exerciseName(E.sanitizeState({ settings: { deadliftStyle: 'sumo' }, setupDone: true }), 'comp_deadlift'), conv = E.exerciseName(E.sanitizeState({ settings: { deadliftStyle: 'conventional' }, setupDone: true }), 'comp_deadlift');
    const sess = (phase) => ({ id: 's_9', date: '2026-01-02', ts: 1, phase, exercises: [{ ex: 'comp_deadlift', slotKey: 'deadlift_primary', name: sumo, sets: [{ kind: 'work', w: 300, reps: 5, done: true }] }] });
    const st = E.sanitizeState({ setupDone: true, lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, settings: { deadliftStyle: 'conventional' }, sessions: [sess(undefined)], current: Object.assign(sess('edit'), { editOf: 's_9' }) }, { trusted: true });
    expect(sumo !== conv && st.sessions[0].exercises[0].name === sumo && st.current && st.current.exercises[0].name === sumo, 'an open edit keeps the logged exercise names', [sumo, conv, st.current && st.current.exercises[0].name]);
  }
  { // Audit 13: a backup or pasted state can never carry an Undo; the typo check's main-lift band is 60%-140% of the plan.
    const snap = JSON.stringify({ program: {}, lifts: {} });
    expect(E.sanitizeState({ setupDone: true, undo: { label: 'x', snap, removeSessionId: 's_1' } }).undo === null && !!E.sanitizeState({ setupDone: true, undo: { label: 'x', snap } }, { trusted: true }).undo, 'only the device storage keeps an Undo');
    const st = mk(), e = { lift: 'squat', load: 'bar', ex: 'comp_squat' }, x = { kind: 'work', w: 200, reps: 5 };
    const odd = (w) => C.oddEntry(st, e, x, w, null);
    expect(!odd(280) && !!odd(280.5) && !odd(120) && !!odd(119.5), 'main-lift weights are checked outside 60%-140% of the plan', [odd(280), odd(280.5), odd(120), odd(119.5)].map(o => !!o));
    // A planned test line you make is a floor for the new max (decision 4), so it gets the open single's 115%-of-max bound too.
    const rm = st.lifts.squat.oneRM, line = { kind: 'test', w: 340, reps: 1, rpeTarget: 8.5 }, tOdd = (w, y) => C.oddEntry(st, e, y || line, w, null);
    const hi = rm * 1.15, at = tOdd(Math.floor(hi)), over = tOdd(Math.ceil(hi + 0.25));
    expect(!at && !!over && over.use === 340 && !tOdd(204) && !!tOdd(203.5) && !tOdd(Math.ceil(hi + 0.25), Object.assign({}, line, { okW: Math.ceil(hi + 0.25) })), 'a planned test line over 115% of the max is asked about (the plan is offered); the 60% bound and a kept weight are unchanged', [rm, !!at, over, !!tOdd(204), !!tOdd(203.5)]);
  }
  const phone = mk(); expect(C.pack(E.sanitizeState(JSON.parse(C.pack(phone)), { trusted: true })) === C.pack(phone) && !C.pack(phone).includes('deletedIds'), 'the phone app stores no list');

  // 1. Deleted here, the delete never reached the account: it does not come back, and the delete is sent again.
  {
    const remote = { updatedAt: 100, deletedIds: undefined }, sess = [S('s1', 1), S('s2', 2), S('s3', 3)];
    const db = stubDb(remote, sess, { failDelete: true });
    const local = { updatedAt: 200, sessions: [S('s1', 1), S('s3', 3)], deletedIds: ['s2'] };
    const m = await C.accountOpen(db, local, 1000);
    expect(m.state.sessions.map(x => x.id).join() === 's1,s3', 'a delete that never landed stays deleted', m.state.sessions.map(x => x.id));
    expect(m.deleteIds.join() === 's2' && JSON.stringify(m.state.deletedIds) === '["s2"]', 'and is sent again, still listed', m);
    await apply(db, m);
    expect(db.log.some(([k, p]) => k === 'delete' && p === 'sessions/s2'), 'the stub saw the retry');
    // Before the fix (the frozen merge), it came back.
    expect(oldMerge(local, remote, sess).state.sessions.some(x => x.id === 's2'), 'control: the old merge brought it back');
    // The next open, the delete still failing: still gone.
    const m2 = await C.accountOpen(db, Object.assign({}, m.state, { updatedAt: 300 }), 1000);
    expect(!m2.state.sessions.some(x => x.id === 's2'), 'and on every open after');
  }
  // 2. Deleted, then put back by Undo (noteLive): it is kept and pushed.
  {
    const db = stubDb({ updatedAt: 100 }, [S('s1', 1), S('s2', 2)]);
    let ids = C.noteDeleted(undefined, 's2'); ids = C.noteLive(ids, 's2');
    const local = { updatedAt: 200, sessions: [S('s1', 1), S('s2', 2, { savedAt: 99 })], deletedIds: ids };
    const m = await C.accountOpen(db, local, 1000);
    expect(m.state.sessions.some(x => x.id === 's2') && m.deleteIds.length === 0 && m.state.deletedIds.length === 0, 'a session Undo put back stays', m);
  }
  // 3. A session the newer local copy holds is never dropped by its own list (a list that went wrong).
  {
    const db = stubDb({ updatedAt: 100 }, [S('s1', 1), S('s2', 2)]);
    const m = await C.accountOpen(db, { updatedAt: 200, sessions: [S('s1', 1), S('s2', 2)], deletedIds: ['s2'] }, 1000);
    expect(m.state.sessions.some(x => x.id === 's2') && m.deleteIds.length === 0 && m.state.deletedIds.length === 0, 'the local copy wins over its own stale list', m);
  }
  // 4. Deleted on another device (the account's state is newer and lists it): dropped here too.
  {
    const db = stubDb({ updatedAt: 300, deletedIds: ['s2'] }, [S('s1', 1), S('s2', 2)]);
    const m = await C.accountOpen(db, { updatedAt: 200, sessions: [S('s1', 1), S('s2', 2)] }, 1000);
    expect(!m.state.sessions.some(x => x.id === 's2') && m.pushSessions.every(x => x.id !== 's2') && m.deleteIds.join() === 's2', "another device's delete holds here", m);
  }
  // 5. A backup restore that brings a deleted session back: off the list (app.js applyRestore runs noteLive over the backup's sessions).
  {
    const restored = C.noteLive(['s2', 's9'], [S('s1', 1), S('s2', 2)].map(x => x.id));
    const db = stubDb({ updatedAt: 100 }, [S('s1', 1)]);
    const m = await C.accountOpen(db, { updatedAt: 200, sessions: [S('s1', 1), S('s2', 2)], deletedIds: restored }, 1000);
    expect(m.state.sessions.some(x => x.id === 's2') && m.pushSessions.some(x => x.id === 's2') && JSON.stringify(m.state.deletedIds) === '["s9"]', 'a restored session is live again, and pushed', m);
  }
  // 6. No list anywhere: exactly the old merge.
  for (let round = 0; round < 200; round++) {
    const ids = ['a', 'b', 'c', 'd', 'e'], rnd = (k) => (round * 7919 + k * 104729) % 97;
    const remoteS = ids.filter((x, k) => rnd(k) % 3 !== 0).map((x, k) => S(x, k + 1, { savedAt: rnd(k + 10) }));
    const localS = ids.filter((x, k) => rnd(k + 20) % 3 !== 0).map((x, k) => S(x, k + 1, { savedAt: rnd(k + 30) }));
    const local = round % 5 === 0 ? null : { updatedAt: rnd(40), sessions: localS }, remote = { updatedAt: rnd(41) };
    const a = C.mergeAccount(local, remote, remoteS), b = oldMerge(local, remote, remoteS);
    expect(JSON.stringify([a.state, a.pushAll, a.pushSessions]) === JSON.stringify([b.state, b.pushAll, b.pushSessions]) && a.deleteIds.length === 0, 'with no deleted list the merge is the old one', { round });
  }
  // 7. A fresh account, and failures: nothing is written after a failed or slow read.
  {
    const m = await C.accountOpen(stubDb(null, []), { updatedAt: 5, sessions: [S('s1', 1)] }, 1000);
    expect(m.pushAll && m.state.sessions.length === 1, 'an empty account gets everything');
    let threw = false; try { await C.accountOpen(stubDb({ updatedAt: 1 }, [], { failGet: true }), null, 1000); } catch (e) { threw = true; }
    expect(threw, 'a failed read throws (the caller writes nothing)');
    threw = false; const t0 = Date.now(); try { await C.accountOpen(stubDb({ updatedAt: 1 }, [], { hang: true }), null, 50); } catch (e) { threw = /timeout/.test(e.message); }
    expect(threw && Date.now() - t0 < 1000, 'a read that hangs times out');
    // C1P4-D02: timed, which each queued account write goes through as well
    expect(await C.timed(Promise.resolve(7), 50) === 7, 'timed: a call that settles in time gives its value');
    threw = false; try { await C.timed(Promise.reject(new Error('offline')), 50); } catch (e) { threw = e.message === 'offline'; }
    expect(threw, 'timed: and its own failure');
    threw = false; const t1 = Date.now(); try { await C.timed(new Promise(() => {}), 50); } catch (e) { threw = /timeout/.test(e.message); }
    expect(threw && Date.now() - t1 < 1000, 'timed: a call that never settles is given up');
  }
  finished = true;
  // ---------- rebaseExercise with a variation's own ratio (2026-12-21) ----------
{
  const st = mk(); st.ratio = { paused_squat: { f: 0.9, n: 1 } }; st.program.dayIdx = 2;
  const e = E.buildSession(st, 'full').exercises.find(x => x.ex === 'paused_squat'), first = e.sets.find(x => x.kind === 'work');
  e.plannedW = first.w;
  expect(Math.abs(E.multOf(st, 'paused_squat') - 0.85 * 0.9) < 1e-9 && first.w === E.loadRound(st, st.lifts.squat.tm * 0.85 * 0.9 * first.pct) && first.w < E.loadRound(st, st.lifts.squat.tm * 0.85 * first.pct), 'a variation with its own ratio is planned from it, lighter than the catalog would', [first.w, e.mult]);
  E.applyTM(st, 'squat', 395);
  const r = C.rebaseExercise(st, e, false), w2 = e.sets.filter(x => x.kind === 'work');
  expect(r.moved === w2.length && w2.every(x => x.w === E.loadRound(st, st.lifts.squat.tm * E.multOf(st, 'paused_squat') * x.pct)) && w2[0].w < E.loadRound(st, st.lifts.squat.tm * 0.85 * w2[0].pct), 'a new max mid-session rebases the variation on its own ratio, not the catalog\'s', w2.map(x => x.w));
  expect(e.rpeTarget === E.plannedRPE(e.plannedW / (395 * E.multOf(st, 'paused_squat')), w2[0].reps), 'and its planned effort is read against the variation\'s own max', e.rpeTarget);
}
console.log(`${checks} checks, ${fails} failures`);
  process.exit(fails ? 1 : 0);
})();
