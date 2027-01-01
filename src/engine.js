/* ReadySet engine — pure training logic, no DOM.
   Loads are fractions of the Training Max (TM). TM defaults to 90% of the lifter's 1RM, so a
   "100% TM" set is a ~90% 1RM set. %1RM figures in comments assume that default.
   Sources: Israetel, Hoffmann & Smith, Scientific Principles of Strength Training (2020); page
   numbers in comments refer to that book. */
(function (root) {
  'use strict';

  // ---------- Rep-max math (reps-to-failure -> fraction of 1RM) ----------
  const RM = [0, 1.0, 0.955, 0.922, 0.892, 0.863, 0.837, 0.811, 0.786, 0.762, 0.739, 0.717, 0.694, 0.672, 0.650, 0.630];
  function pctForRTF(n) {
    if (n <= 1) return 1;
    if (n >= 15) return RM[15] * Math.pow(0.978, n - 15);
    const lo = Math.floor(n), hi = Math.ceil(n), f = n - lo;
    return RM[lo] + (RM[hi] - RM[lo]) * f;
  }
  function rtfForPct(p) {
    if (p >= 1) return 1;
    for (let n = 1; n < 40; n++) {
      const a = pctForRTF(n), b = pctForRTF(n + 1);
      if (p <= a && p >= b) return n + (a - p) / (a - b);
    }
    return 40;
  }
  function e1rm(weight, reps, rpe) {
    if (!(weight > 0) || !(reps > 0) || !(rpe >= 0)) return 0;
    const rir = Math.max(0, Math.min(6, 10 - rpe));
    return weight / pctForRTF(Math.min(reps, 30) + rir);
  }
  const MAX_EVIDENCE_REPS = 20; // a set logged with more reps than this is a typo, not evidence
  function expectedRIR(pctOf1RM, reps) { return Math.max(0, rtfForPct(pctOf1RM) - reps); }
  function plannedRPE(pctOf1RM, reps) { return Math.min(10, Math.max(5, Math.round((10 - expectedRIR(pctOf1RM, reps)) * 2) / 2)); }

  // ---------- Loading ----------
  function roundTo(x, inc) { return Math.round(x / inc) * inc; }
  function floorTo(x, inc) { return Math.floor(x / inc + 1e-9) * inc; }
  // A calibrated max on the 2.5 lb grid that never passes the per-session caps or the block floor:
  // rounding to the nearest step used to add up to 1.25 lb past them (365 -> 375 is +2.7%, not 2.5%).
  // A rise of one step is always allowed, so a light max can still move; a drop is never forced, nor a
  // rise rounded into one (366 typed, 366.2 read: 366, not 365; C1P1-02).
  function capRound(next, cur, hi, lo) {
    const r = roundTo(next, 2.5);
    if (next > cur) return Math.max(cur, Math.min(r, Math.max(floorTo(cur, 2.5) + 2.5, floorTo(hi, 2.5))));
    return Math.min(cur, Math.max(r, Math.ceil(lo / 2.5 - 1e-9) * 2.5)); // a drop never rounds past the floor (and so may not move at all)
  }
  // The barbell step: one pair of the smallest plate. Totals are the bar plus whole steps, so a
  // 45 lb bar with no 2.5s gets 45, 55, 65... (never a total that leaves 2.5 per side).
  function loadStep(plates) { const ps = (plates || []).filter(p => typeof p === 'number' && p > 0); return ps.length ? 2 * Math.min(...ps) : 5; }
  // The per-side amounts (in quarter pounds, up to 1000 lb a side) a set of plates can make.
  const reachMemo = new Map();
  function reachable(ps) {
    const key = ps.join(','); if (reachMemo.has(key)) return reachMemo.get(key);
    const U = 4, max = 1000 * U, units = ps.map(p => Math.round(p * U)).filter(p => p > 0), ok = new Uint8Array(max + 1); ok[0] = 1;
    for (let a = 1; a <= max; a++) for (const p of units) if (p <= a && ok[a - p]) { ok[a] = 1; break; }
    if (reachMemo.size > 50) reachMemo.clear();
    reachMemo.set(key, ok); return ok;
  }
  // A barbell total the plates can make: the nearest one to x (ties go up, as rounding did), never
  // under the bar. With a full set of small plates this is the bar plus whole pairs of the smallest.
  function barRound(x, bar, step, plates) {
    const grid = bar + Math.max(0, roundTo(x - bar, step > 0 ? step : 5));
    const ps = (plates || []).filter(p => typeof p === 'number' && p > 0);
    if (!ps.length) return grid;
    const ok = reachable(ps), U = 4, maxA = ok.length - 1, t = Math.max(0, (x - bar) / 2 * U);
    if (t >= maxA) return grid;
    let lo = Math.floor(t + 1e-9), hi = Math.ceil(t - 1e-9);
    while (lo > 0 && !ok[lo]) lo--;
    while (hi < maxA && !ok[hi]) hi++;
    const a = !ok[hi] ? lo : (hi - t) <= (t - lo) ? hi : lo;
    return bar + 2 * a / U;
  }
  function loadRound(state, x) { const S = state.settings; return barRound(x, S.barWeight > 0 ? S.barWeight : 45, S.increment > 0 ? S.increment : 5, S.plates); }
  // The in-session correction's weight on the plates: the nearest total, except that it never
  // passes the cap over the planned weight (a +2.5% cap on 300 is 307.5: 305, not 310).
  function correctedLoad(state, w, plannedW, up) {
    let t = loadRound(state, w);
    if (!(plannedW > 0)) return t;
    const ceil = plannedW * (up > 0 ? up : TUNE.correction.ceil), half = (state.settings.increment > 0 ? state.settings.increment : 5) / 2;
    for (let k = 1; t > ceil + 1e-9 && t > plannedW && k <= 40; k++) { const c = loadRound(state, t - k * half); if (c < t) { t = Math.max(plannedW, c); k = 0; } }
    return t;
  }
  // The last warm-up before a near-max opener single: one single at about 90% of it, when the jump
  // from the ramp would be more than 10% (engine and mid-session rebases use the same rule).
  function openerWarm(ow, lastWarm, bar, inc, plates) { if (ow - lastWarm > ow * 0.1) { const ws = barRound(ow * 0.9, bar, inc, plates); if (ws > lastWarm + 5 && ws < ow) return ws; } return null; }
  // Plates per side for a total. Largest plates first when that lands exactly; otherwise the fewest
  // plates that make it (plate sets without 5s: 10+10+10 for 30, which a greedy pick misses), and
  // failing that the closest load under it.
  const plateMemo = new Map();
  function plateLoad(total, bar, plates) {
    const perSide0 = (total - bar) / 2;
    if (!(perSide0 >= 0)) return { plates: [], exact: total === bar, short: 0 };
    const sorted = (plates || []).filter(p => typeof p === 'number' && p > 0).sort((a, b) => b - a);
    const key = total + '|' + bar + '|' + sorted.join(',');
    if (plateMemo.has(key)) return plateMemo.get(key);
    let perSide = perSide0; const greedy = [];
    for (const p of sorted) { while (perSide >= p - 1e-9) { greedy.push(p); perSide -= p; } }
    let res = { plates: greedy, exact: perSide < 1e-9, short: Math.round(perSide * 100) / 100 };
    const U = 4, target = Math.floor(perSide0 * U + 1e-9), ps = sorted.map(p => Math.round(p * U));
    if (!res.exact && target <= 6000 && ps.length && ps.every(p => p > 0)) {
      const cnt = new Array(target + 1).fill(Infinity), via = new Array(target + 1).fill(-1); cnt[0] = 0;
      for (let a = 1; a <= target; a++) for (let i = 0; i < ps.length; i++) { const p = ps[i]; if (p <= a && cnt[a - p] + 1 < cnt[a]) { cnt[a] = cnt[a - p] + 1; via[a] = i; } }
      let a = target; while (a > 0 && cnt[a] === Infinity) a--;
      if (a > target - Math.round(perSide * U) || a === target) {
        const out = []; for (let b = a; b > 0; b -= ps[via[b]]) out.push(sorted[via[b]]);
        out.sort((x, y) => y - x);
        res = { plates: out, exact: a === target && Math.abs(target / U - perSide0) < 1e-9, short: Math.round((perSide0 - a / U) * 100) / 100 };
      }
    }
    if (plateMemo.size > 2000) plateMemo.clear();
    plateMemo.set(key, res);
    return res;
  }

  // ---------- Exercise catalog (home-gym equipment) ----------
  // tm: which TM the load comes from; mult: fraction of that TM equal to a "100%" prescription.
  // Variants must differ meaningfully from the competition lift (grip/stance >= one hand-width,
  // p.265), so each barbell variant carries a cue.
  const EX = {
    comp_squat:      { name: 'Competition Squat', tm: 'squat', mult: 1.0, load: 'bar', group: 'legs', muscles: ['quads', 'glutes'] },
    paused_squat:    { name: 'Paused Squat', tm: 'squat', mult: 0.85, load: 'bar', group: 'legs', muscles: ['quads', 'glutes'], cue: '2-count pause in the hole, stay tight, drive up' },
    tempo_squat:     { name: 'Tempo Squat', tm: 'squat', mult: 0.80, load: 'bar', group: 'legs', muscles: ['quads', 'glutes'], cue: '3 s down, no pause, normal up' },
    high_bar_squat:  { name: 'High-Bar Squat', tm: 'squat', mult: 0.88, load: 'bar', group: 'legs', muscles: ['quads', 'glutes'], cue: 'Bar on traps, upright torso, quads do the work' },
    low_bar_squat:   { name: 'Low-Bar Squat', tm: 'squat', mult: 1.0, load: 'bar', group: 'legs', muscles: ['glutes', 'hamstrings', 'quads'], cue: 'Bar on rear delts, hips back, forward lean, drive the hips up' },
    belt_squat:      { name: 'Belt Squat', tm: null, load: 'belt', group: 'legs', muscles: ['quads', 'glutes'], startHint: 'Pick a weight you could do for about 15 reps' },
    comp_bench:      { name: 'Competition Bench', tm: 'bench', mult: 1.0, load: 'bar', group: 'push', muscles: ['chest', 'triceps', 'delts'] },
    close_grip:      { name: 'Close-Grip Bench', tm: 'bench', mult: 0.90, load: 'bar', group: 'push', muscles: ['triceps', 'chest'], cue: 'Grip at least one hand-width (3-4 in) narrower than competition' },
    paused_bench:    { name: 'Long-Pause Bench', tm: 'bench', mult: 0.90, load: 'bar', group: 'push', muscles: ['chest', 'triceps'], cue: '3-count pause on the chest, stay tight' },
    spoto_press:     { name: 'Spoto Press', tm: 'bench', mult: 0.90, load: 'bar', group: 'push', muscles: ['chest', 'triceps'], cue: 'Pause 1 in off the chest for 2 s' },
    larsen_press:    { name: 'Larsen Press', tm: 'bench', mult: 0.85, load: 'bar', group: 'push', muscles: ['chest', 'triceps'], cue: 'Legs straight out, no leg drive' },
    ohp:             { name: 'Overhead Press', tm: 'bench', mult: 0.62, load: 'bar', group: 'push', muscles: ['delts', 'triceps'] },
    db_incline:      { name: 'Incline DB Press', tm: null, load: 'db', group: 'push', muscles: ['chest', 'delts', 'triceps'], startHint: 'Per dumbbell, about a 12-rep weight' },
    db_shoulder:     { name: 'Seated DB Shoulder Press', tm: null, load: 'db', group: 'push', muscles: ['delts', 'triceps'], startHint: 'Per dumbbell, about a 12-rep weight' },
    comp_deadlift:   { name: 'Competition Deadlift', tm: 'deadlift', mult: 1.0, load: 'bar', group: 'hinge', muscles: ['hamstrings', 'glutes', 'back'] },
    paused_deadlift: { name: 'Paused Deadlift', tm: 'deadlift', mult: 0.80, load: 'bar', group: 'hinge', muscles: ['hamstrings', 'glutes', 'back'], cue: '2-count pause just below the knee on the way up' },
    deficit_deadlift:{ name: 'Deficit Deadlift', tm: 'deadlift', mult: 0.85, load: 'bar', group: 'hinge', muscles: ['hamstrings', 'glutes', 'back'], cue: 'Stand on a 1-2 in plate' },
    rdl:             { name: 'Romanian Deadlift', tm: 'deadlift', mult: 0.60, load: 'bar', group: 'hinge', muscles: ['hamstrings', 'glutes', 'back'], cue: 'Soft knees, hips back, bar to mid-shin, no bounce' },
    block_pull:      { name: 'Block Pull', tm: 'deadlift', mult: 1.05, load: 'bar', group: 'hinge', muscles: ['back', 'glutes'], cue: 'Bar just below the knee' },
    lat_pulldown:    { name: 'Lat Pulldown', tm: null, load: 'machine', group: 'pull', muscles: ['back', 'biceps'], startHint: 'About a 12-rep weight' },
    low_row:         { name: 'Low Row', tm: null, load: 'machine', group: 'pull', muscles: ['back', 'biceps'], startHint: 'About a 12-rep weight' },
    db_row:          { name: 'Chest-Supported DB Row', tm: null, load: 'db', group: 'pull', muscles: ['back', 'biceps'], startHint: 'Per dumbbell, about a 12-rep weight' },
    face_pull:       { name: 'Face Pull', tm: null, load: 'machine', group: 'pull', muscles: ['rear delts', 'back'], startHint: 'Light, about a 15-rep weight (pulldown station)' },
    leg_curl:        { name: 'Seated Leg Curl', tm: null, load: 'machine', group: 'legs', muscles: ['hamstrings'], startHint: 'About a 12-rep weight' },
    leg_ext:         { name: 'Leg Extension', tm: null, load: 'machine', group: 'legs', muscles: ['quads'], startHint: 'About a 12-rep weight' },
    split_squat:     { name: 'DB Split Squat', tm: null, load: 'db', group: 'legs', muscles: ['quads', 'glutes'], startHint: 'Per dumbbell, about a 12-rep weight' },
    tri_pushdown:    { name: 'Triceps Pushdown', tm: null, load: 'machine', group: 'arms', muscles: ['triceps'], startHint: 'About a 12-rep weight (pulldown station)' },
    db_oh_tri:       { name: 'DB Overhead Triceps Extension', tm: null, load: 'db', group: 'arms', muscles: ['triceps'], startHint: 'One dumbbell, about a 12-rep weight' },
    db_curl:         { name: 'DB Curl', tm: null, load: 'db', group: 'arms', muscles: ['biceps'], startHint: 'Per dumbbell, about a 12-rep weight' },
    machine_curl:    { name: 'Low-Row Station Curl', tm: null, load: 'machine', group: 'arms', muscles: ['biceps'], startHint: 'About a 12-rep weight' },
    lateral_raise:   { name: 'DB Lateral Raise', tm: null, load: 'db', group: 'arms', muscles: ['delts'], startHint: 'Per dumbbell, about a 15-rep weight' },
    hanging_raise:   { name: 'Hanging Knee Raise', tm: null, load: 'bw', group: 'core', muscles: ['abs'] },
    cable_crunch:    { name: 'Pulldown Crunch', tm: null, load: 'machine', group: 'core', muscles: ['abs'], startHint: 'About a 15-rep weight' },
  };

  // Which exercises may fill each slot (first = default when the block names none).
  const SWAPS = {
    squat_primary: ['comp_squat'],
    bench_primary: ['comp_bench'],
    deadlift_primary: ['comp_deadlift'],
    bench_secondary: ['comp_bench', 'spoto_press', 'larsen_press', 'paused_bench'],
    squat_variation: ['belt_squat', 'paused_squat', 'tempo_squat', 'high_bar_squat', 'low_bar_squat', 'comp_squat'],
    bench_variation: ['close_grip', 'paused_bench', 'spoto_press', 'larsen_press', 'comp_bench'],
    hinge_variation: ['rdl', 'paused_deadlift', 'deficit_deadlift', 'block_pull', 'comp_deadlift'],
    press_secondary: ['ohp', 'db_shoulder', 'db_incline'],
    hamstrings: ['leg_curl', 'rdl'],
    quads: ['leg_ext', 'belt_squat', 'split_squat'],
    back_vertical: ['lat_pulldown', 'db_row'],
    back_horizontal: ['low_row', 'db_row', 'lat_pulldown'],
    rear_delts: ['face_pull', 'lateral_raise'],
    triceps: ['tri_pushdown', 'db_oh_tri'],
    biceps: ['db_curl', 'machine_curl'],
    delts: ['lateral_raise', 'face_pull'],
    abs: ['hanging_raise', 'cable_crunch'],
  };

  // ---------- Blocks ----------
  // pct is of (TM x exercise mult). With TM = 90% 1RM:
  //   Build:    primaries 70-77% 1RM for 7-8 reps (hypertrophy zone 60-75%, 6-10 reps; pp.17, 338)
  //   Strength: primaries 76-86% 1RM for 3-5 reps (75-90%, 3-6 reps; pp.18, 62, 339)
  //   Peak:     primaries 85-90% for 1-3 reps, then a test week (p.340)
  // Week-to-week: +2.5-3% load and 0-1 barbell set in Build, load only in Strength except week 2's
  // third second-lift and accessory set (pp.79-82, 338-339). Accessories take total weekly sets up by 30-40% from week 1 to 2.
  const PULLS_BUILD = [{ sets: 3, reps: 6, pct: 0.80 }, { sets: 3, reps: 6, pct: 0.825 }, { sets: 4, reps: 6, pct: 0.85 }, { sets: 4, reps: 6, pct: 0.875 }]; // a deadlift variation as Build's second lift
  const BLOCKS = [
    {
      id: 'build', name: 'Build', focus: 'Muscle and work capacity', weeks: 4, deload: true,
      primary:   [{ sets: 3, reps: 8, pct: 0.775 }, { sets: 4, reps: 8, pct: 0.80 }, { sets: 4, reps: 8, pct: 0.825 }, { sets: 4, reps: 7, pct: 0.85 }],
      // The erectors pay for 8s and deadlift reps-at-percentage may run a rep under squat and bench (weak
      // evidence; the RPE and e1RM math does not assume it), so the deadlift builds with 5-6s at 72-79%
      // 1RM and the RDL carries the hamstring volume.
      primaryByLift: { deadlift: [{ sets: 3, reps: 6, pct: 0.80 }, { sets: 4, reps: 6, pct: 0.825 }, { sets: 4, reps: 6, pct: 0.85 }, { sets: 4, reps: 5, pct: 0.875 }] },
      secondary: [{ sets: 3, reps: 8, pct: 0.75 }, { sets: 3, reps: 8, pct: 0.775 }, { sets: 4, reps: 8, pct: 0.80 }, { sets: 4, reps: 8, pct: 0.825 }],
      accessory: [{ sets: 2, reps: 12 }, { sets: 3, reps: 12 }, { sets: 3, reps: 12 }, { sets: 3, reps: 12 }],
      plus: 2, light: { vol: 0.5, int: 0.9 }, deloadA: { vol: 0.5, int: 0.9 }, deloadB: { vol: 0.5, int: 0.5 },
      // Two variation sets, alternating between the two runs of the block in a macro (p.250: rotate
      // once per mesocycle; p.252: change the force line periodically). The squat variation is a
      // barbell squat so the squat is grooved twice a week (5-9 weekly sets per lift is where the
      // strength dose-response sits); the belt squat stays one swap away.
      variation: { squat_variation: 'paused_squat', bench_variation: 'close_grip', hinge_variation: 'rdl' },
      variationB: { squat_variation: 'high_bar_squat', bench_variation: 'larsen_press', hinge_variation: 'deficit_deadlift' },
      // Every pull from the floor or the blocks follows the deadlift's reasoning as the second lift too: 6s, not 8s (load up to keep the
      // effort). Until 2027-01-01 only the deficit pull did, and a pinned competition, paused or block pull ran the 8s. The RDL keeps its 8s.
      secondaryByEx: { deficit_deadlift: PULLS_BUILD, paused_deadlift: PULLS_BUILD, block_pull: PULLS_BUILD, comp_deadlift: PULLS_BUILD },
    },
    {
      id: 'strength', name: 'Strength', focus: 'Heavier, fewer reps', weeks: 3, deload: true,
      // Week 3 opens with one single at ~92% 1RM (RPE 8 on the chart) before the triples: the
      // routine max anchor coaches use instead of a test week, and strong evidence for calibration.
      // Week 1 keeps the second lift at 2 sets so the Build -> Strength step in counted barbell sets
      // stays under ~30%, while reps and tonnage roughly halve (the week-2 scheme brings the third set back; earned sets go to the competition lift only).
      primary:   [{ sets: 4, reps: 5, pct: 0.85 }, { sets: 4, reps: 4, pct: 0.90 }, { sets: 3, reps: 3, pct: 0.95, opener: { pct: 1.02, rpe: 8 } }],
      secondary: [{ sets: 2, reps: 5, pct: 0.80 }, { sets: 3, reps: 5, pct: 0.83 }, { sets: 3, reps: 4, pct: 0.86 }],
      accessory: [{ sets: 2, reps: 10 }, { sets: 3, reps: 10 }, { sets: 3, reps: 8 }],
      plus: 1, light: { vol: 0.7, int: 0.7 }, deloadA: { vol: 0.5, int: 0.85 }, deloadB: { vol: 0.5, int: 0.5 }, // deloadA was 70% / 70% (the book's table) until 2026-12-23: a taper keeps the load and cuts the sets (Bosquet et al. 2007); same two sets, 73% of the max instead of 61%, about RPE 5. In simulation 0.1 to 0.3 of a point more strength over 76 weeks at equal fatigue
      variation: { squat_variation: 'paused_squat', bench_variation: 'paused_bench', hinge_variation: 'paused_deadlift' },
      variationB: { squat_variation: 'high_bar_squat', bench_variation: 'spoto_press', hinge_variation: 'block_pull' },
    },
    {
      id: 'peak', name: 'Peak & Test', focus: 'Express strength, set new maxes', weeks: 2, deload: false, test: true,
      primary:   [{ sets: 3, reps: 3, pct: 0.95 }, { sets: 3, reps: 2, pct: 1.0 }],
      secondary: [{ sets: 3, reps: 4, pct: 0.80 }, { sets: 2, reps: 3, pct: 0.80 }],
      accessory: [{ sets: 2, reps: 10 }, { sets: 1, reps: 10 }],
      plus: 0, light: { vol: 0.5, int: 0.8 }, deloadA: { vol: 0.5, int: 0.9 }, deloadB: { vol: 0.5, int: 0.5 }, // unreached (an early deload in Peak is an easy week): set like Build's so a restored one fits its note
      variation: { squat_variation: 'comp_squat', bench_variation: 'comp_bench', hinge_variation: 'comp_deadlift' },
    },
  ];
  // The macro: two hypertrophy mesocycles, two strength mesocycles, an optional peak and test, then
  // an easy week (intermediates: 2-3 months per phase, pp.285, 313, 338-339; active rest once or
  // twice a year, p.155). Each block's second run uses its alternate variation set.
  const MACRO = [{ block: 'build', variant: 'A' }, { block: 'build', variant: 'B' }, { block: 'strength', variant: 'A' }, { block: 'strength', variant: 'B' }, { block: 'peak', variant: 'A' }];
  const blockIndex = (id) => BLOCKS.findIndex(b => b.id === id);
  // Active rest: 50% volume / 50% intensity, non-competition lifts (pp.155, 343).
  const REST = { primary: { sets: 2, reps: 5, pct: 0.50 }, secondary: { sets: 2, reps: 6, pct: 0.50 }, accessory: { sets: 2, reps: 12 },
    variation: { squat_primary: 'high_bar_squat', bench_primary: 'close_grip', deadlift_primary: 'paused_deadlift', bench_secondary: 'spoto_press', squat_variation: 'tempo_squat', bench_variation: 'larsen_press', hinge_variation: 'rdl' } };
  const TEST = { warmups: [{ reps: 5, pct: 0.55 }, { reps: 3, pct: 0.70 }, { reps: 2, pct: 0.80 }, { reps: 1, pct: 0.90 }, { reps: 1, pct: 0.97 }, { reps: 1, pct: 1.03 }], backoff: { sets: 2, reps: 3, pct: 0.80 } };

  // ---------- Tunable thresholds (one place, so simulations can sweep them) ----------
  const TUNE = {
    // Red needs at least two poor answers (one bad night barely moves maximal strength); yellow is
    // the common so-so day and gets a small load nudge rather than a volume cut.
    readiness: { green: 50, yellow: 35 },
    trim: { load: 0.975 },
    // In-session: a hard first set counts in full (RPE rises set to set at a fixed load, so a hard
    // first set predicts harder later sets); an easy day may push the remaining sets up by at most
    // 2.5% (never in Peak). Stop rules: a miss, a non-first set 2+ over target, or the floor.
    correction: { firstSetWeight: 0.5, firstSetHardWeight: 1.0, floor: 0.85, ceil: 1.025, ceilPeak: 1.0, ceilLight: 1.0, minRpe: 4, lowRpeWeight: 0.35, stopOver: 2, stopMin: 8.5, floorStep: 0.925, floorHard: 1 },
    sessionCapMin: 75, // the top of the owner's 60-75 minute budget for the required work (optional slots are extra, never counted); estimates assume a full rest after every set
    // allowanceDeficit (2026-12-22): the late-block allowance is what lets ratings that only match the plan raise a max
    // (about 2% a block). In a deficit that asks for load nothing has shown to be there, so half of it is left. In
    // simulation over 24 weeks of a deficit: missed and near-failure sets down by about two fifths, sessions rated hard
    // by a quarter to a half, slightly less fatigue, strength equal where it follows load, about 0.1 of a point less in the other lens
    // (most for a fast recoverer: up to half a point over 36 weeks).
    // farPlan / farRead (2026-12-15): a set planned under RPE 6.5 says what a max is only when it was rated 7.5 or more,
    // or reps were missed. Ratings far from failure cannot tell four reps left from seven, and six is the most the
    // table credits, so such a set rated 6.5-7 could only read low (a light day's 205 x 4 at 6.5 read 257 on a 365 max).
    calibrate: { downAt: 0.97, downMax: 0.95, downConfHigh: 1.5, downSure: 0.95, upAt: 1.02, upMax: 1.025, upFastAt: 1.04, allowance: 0.03, allowanceDeficit: 0.015, blockFloor: 0.90, blockFloorMissed: 0.85, minRpe: 6.5, farPlan: 6.5, farRead: 7.5, bumpAt: 0.985 }, // bumpAt: with calibration off, a clean block's small bump needs its own sets to read at least this much of the max (targets are half points: on-target sets read 0.99 to 1.01)
    // stagger (2026-12-15): an earned set waits a week when the written plan itself gives that lift more sets next
    // week (Build week 3), so the two never land together: with every lift earning at once that was 21 -> 27
    // barbell sets in one week, and volume is best added in increments of about a fifth per cycle (IUSCA position
    // stand, Schoenfeld et al. 2021). In simulation: equal strength, slightly less fatigue for an average lifter.
    review: { add: 2, cut: -2, bigCut: -4, onTarget: 1, stagger: true },
    // Deload-now triggers: within the week, and across the block (chronic under-recovery that
    // stays under the weekly triggers: many reds, repeated calibration drops, readiness trend).
    deload: { flaggedLifts: 2, redsWeek: 2, crushedWeek: 2, redsBlock: 4, calibDropsLift: 2, calibDropPct: 0.06, lightsBlock: 4, readinessDrop: 15, readinessLow: 45, readinessAbs: 50, readinessVeryLow: 48, readinessWeeks: 2, chronicFromWeek: 2, dialStepsPerBlock: 1, readinessMovesDial: true },
    // Volume dial: a lasting, program-wide set offset (-2..+2) that finds the lifter's recoverable
    // volume across blocks. Down one step whenever block-level fatigue forces a deload; up one step
    // after a block that stayed clean while already adding sets.
    dial: { min: -2, max: 2, autoMax: 0 }, // above 0 by hand only (+1 is 68-71 min of required work, inside the budget since the optional slots left it)
    // Energy balance (settings.energy: 'deficit', 'surplus', or '' for maintenance, which is the plan as written).
    // Deficit: the load on the bar is what keeps strength and muscle, and far less volume than builds them holds
    // them (Bickel 2011; Spiering 2021), while recovery is poorer (muscle protein synthesis falls about a quarter,
    // Areta 2014; Murphy & Koehler 2022), so one set comes off every barbell exercise, nothing is added, no set
    // goes past its planned reps, and the loads stay. Accessories stay as written: they cost little recovery and
    // keep each muscle near ten weekly sets, the level tied to keeping lean mass in a cut (Roth 2022).
    // Surplus: recovery is at its best and muscle is what the extra food buys (Slater 2019), but volume added
    // faster than about a fifth per training cycle outruns recovery whatever is eaten (IUSCA position stand,
    // Schoenfeld et al. 2021), and in the simulator more barbell sets bought almost no strength (it rises little
    // with volume; Pelland 2024) while costing a slow recoverer fatigue. So a surplus never lowers what a set must
    // earn (a score of +2), starts no block higher and allows no second step in a run. It changes two things, and
    // only after a week with no fatigue signal (no red check-in, no session rated very hard or crushed, readiness
    // in the green, no lift flagged): an earned set need not wait out the plan's own step-up (review.stagger)
    // while the week's barbell sets still rise no more than surplusRise (20%), and the accessories, the cheapest
    // volume to recover from and the kind that builds muscle, may earn their extra set in Strength as well as Build.
    energy: { deficitSets: -1, deficitPlus: 0, surplusWithStep: true, surplusRise: 0.20, surplusAccStrength: true },
    // Sustainable sets (2026-12-21). At one weight, effort climbs from set to set: the chart's RPE describes the
    // first set only. rise is the RPE each further set is expected to cost with a full rest: half a point, from
    // trained lifters benching 75% for six sets with 4 minutes' rest and stopping three reps short, who lost about
    // half a rep of reserve a set (Refalo et al. 2023); 0.1 more when the rest is under shortRest seconds (reps fall
    // faster on short rests: Willardson & Burkett 2005, 2006), three quarters of it for sets of lowReps or fewer (a
    // judgment: no study gives it). The plan is written so the LAST set of an exercise stays at cap (capDeficit in a
    // deficit, where effort near failure costs recovery a cut cannot spare): reps come off first (repsOff at most),
    // then load (never under loadFloor of the plan), because the weight on the bar drives strength and how near
    // failure a set ends does not (Robinson et al. 2024; Grgic et al. 2022), while sets at failure cost a day or two
    // more recovery (Moran-Navarro et al. 2017). Each set carries its own target and the rise it was given, so a later
    // set rated on its target reads as the same max as the first. The Peak block is left as written. In simulation
    // with effort rising within a session (dev/sim/sustain.js): half or fewer of the sets with missed reps, a quarter
    // of the fatigue stops, equal strength; cap 8.5 at maintenance cost strength where nearness to failure counts.
    // capByWeek (2026-12-23): a lower cap for some weeks of a block. Build went from a last set at RPE 7 in week 1 to 9 in
    // week 2, back to 8.5 in week 3 and 9 again in week 4; now it climbs 7, 8, 8.5, 9. In simulation (76 weeks, 32
    // seeds): the days over the fatigue line and the sets near failure of an average lifter fall by 40-50%, strength equal.
    sustain: { rise: 0.5, shortRest: 150, shortRise: 0.1, lowReps: 5, lowRepsF: 0.75, cap: 9, capDeficit: 8.5, repsOff: 2, loadFloor: 0.95, capByWeek: { build: [9, 8, 8.5, 9] } },
    // A lifter's own strength in a variation, as a share of the catalog's multiplier (state.ratio[ex].f). The
    // catalog says an overhead press is 62% of a bench; that is an average, and no study gives the spread between
    // people (one that predicted a shoulder press from the bench was off by 7% for the typical lifter and warned of
    // large differences between them: Wong et al. 2013). Read from the
    // variation's own sets after each session against the lift's max: a low reading is followed at once on a
    // variation nothing else reads (the overhead press, the RDL), half way on a close one (the max takes the other
    // half), 5% a session at most; a high one moves it half way, 2.5% at most. Bounded to min..max of the catalog's.
    ratio: { min: 0.80, max: 1.12, downAt: 0.97, downMax: 0.95, downSure: 0.95, upAt: 1.02, upMax: 1.025, smooth: 0.5 },
    // Accessories (double progression, 2026-12-22). range: reps from the bottom of the range to the ones that earn weight;
    // widest: the most when a step is a big jump (accTop); holdAt / easeAt: a set rated this hard keeps the rep goal, or
    // takes one off. A model of one exercise over three macros (dev/sim/accessory.js) chose them.
    accessory: { range: 3, widest: 8, holdAt: 9, easeAt: 9.5 },
    // The deload that may be skipped (2026-12-23; deloadOffer below). ready: the readiness the block's last two weeks must
    // average, over at least `checkins` check-ins; held / worst: the maxes against the block's start (their average, and the
    // lowest lift); cleanRun: fed blocks in a row before this one in which no review read chronic or acute fatigue.
    // Continuous training beat a week off in the middle of nine for lower-body strength, with equal muscle (Coleman et
    // al. 2024). In simulation over 76 weeks, every offer taken: an average lifter up to +0.2 of a point of strength, a
    // fast recoverer +0.8 to 1, a slow one is never asked. On readiness alone, a slow recoverer whose answers do not show
    // the fatigue lost up to 1.8 points; with the other gates 0.4, which is why it is offered and never done unasked.
    fresh: { ready: 60, checkins: 6, held: 0.99, worst: 0.96, cleanRun: 3 },
  };
  // The RPE one more set at the same weight is expected to cost (TUNE.sustain).
  function setRise(reps, restSec) {
    const U = TUNE.sustain; let r = U.rise + (restSec > 0 && restSec < U.shortRest ? U.shortRise : 0);
    if (reps <= U.lowReps) r *= U.lowRepsF;
    return r;
  }
  // The rating a later set is read at. The expected rise is an allowance, never a credit: a set rated on its own (higher)
  // target reads as the first set did, and one rated no harder than the first set is read as rated, not as easier than
  // it. So a lifter who rates every set the same is read exactly as before the rise existed. first: the exercise's
  // first work set's rating (its target, when that set has none).
  function freshRpe(rpe, rise, first) { return rise > 0 ? Math.min(rpe, Math.max(Number.isFinite(first) ? first : rpe, rpe - rise)) : rpe; }
  // The first set's rating carried to a later set's weight. The clamp above compares two ratings, which only holds at one
  // weight: after the weight had come down, a set rated exactly on its own target was still read as hard as the heavier
  // first one, so the weight fell again and the max with it.
  function firstAt(first, w1, r1, w, r) { return Number.isFinite(first) && w1 > 0 && r1 > 0 && w > 0 && w < w1 ? Math.min(first, 10 - Math.max(0, Math.min(6, rtfForPct(w / e1rm(w1, r1, first)) - (r > 0 ? r : r1)))) : first; }
  // A logged exercise's first rating (its first done work set's, or the target when that set has none), at weight w.
  function firstRating(e, x, w, r) {
    const rated = x && !(x.rise > 0) && Number.isFinite(x.rpe);
    return rated ? firstAt(x.rpe, x.actualW != null ? x.actualW : x.w, x.actualReps != null ? x.actualReps : x.reps, w, r) : x && !(x.rise > 0) ? firstAt(e.rpeTarget, x.w, x.reps, w, r) : e.rpeTarget;
  }
  // The multiplier a variation is loaded and read with: the catalog's, times what this lifter's own sets have shown.
  function ratioOf(state, exId) { const r = state && state.ratio && state.ratio[exId], R = TUNE.ratio; return r && r.f > 0 ? Math.min(R.max, Math.max(R.min, r.f)) : 1; }
  function multOf(state, exId) { const ex = EX[exId]; return ex && ex.tm ? ex.mult * ratioOf(state, exId) : 1; }
  const learnsRatio = (exId) => !!(EX[exId] && EX[exId].tm) && !String(exId).startsWith('comp_'); // every TM-loaded exercise but the competition lift itself
  // The same state read at maintenance (the program is shared, not copied): for checks that must hold once a deficit ends.
  function fedView(state) { return Object.assign({}, state, { settings: Object.assign({}, state.settings, { energy: '' }) }); }
  // Change the eating setting. Leaving a deficit after training in it this block: the sets earned before it are not
  // brought back mid-block (the next run of each block starts from what was learned fed), and the set the deficit took
  // returns in two steps, main lifts first (easeBack: one pass through the days), so the week's sets rise by about a
  // sixth twice, not by a third at once. Returns what it did, or null when nothing changed.
  function setEnergy(state, value, today) {
    const P = clampProgram(state), S = state.settings, was = energyOf(state), now = value === 'deficit' || value === 'surplus' ? value : '';
    if ((now || 'maintain') === was) return null;
    const since = S.energySince; S.energy = now; S.energySince = now ? (today || null) : null;
    const out = { from: was, to: now || 'maintain', eased: false, cleared: false };
    if (now === 'deficit') return out; // an easing pass still running is kept: it does nothing in a deficit, and a mis-tap on the setting must not end it
    if (was !== 'deficit') return out;
    // Training days only. The easy week that ends a macro already carries the next block's number: one day of it in the deficit cleared
    // the sets that block remembers (30 a week, 24 then). Nor the days before a break that started the block
    // again, unless a week reviewed since then ran in one (a second, shorter gap moves blockSince too).
    const fewer = (x) => x && !x.skipped && !x.isRest && !x.isDeload && x.energy === 'deficit';
    const ran = (state.sessions || []).some(x => fewer(x) && (!since || !x.date || x.date >= since) && x.mesoCount === P.mesoCount && x.blockIdx === P.blockIdx && !(P.restarted && !P.blockDeficit && (x.ts || 0) <= (P.blockSince || 0))) || !!fewer(state.current);
    if (!ran) return out; // switched on and off again with nothing trained in it: nothing to ease
    for (const k of ['squat', 'bench', 'deadlift', 'acc']) if (P.setAdj[k] > 0) { P.setAdj[k] = 0; out.cleared = true; }
    const pos = position(state);
    if (!pos.rest && !pos.isDeload && !pos.isTest) { P.easeBack = easeLength(P); out.eased = true; }
    // Inside an easy week or a deload that only pauses the block, the wait starts when the block picks up again: without it week 3 gave back every set at once, on top of the plan's own (19 to 32).
    else if (P.special && !P.special.macroEnd && P.week <= pos.block.weeks) { P.easeBack = easeLength(Object.assign({}, P, { dayIdx: P.special.resumeDayIdx || 0 })); out.eased = true; }
    return out;
  }
  // How many days the second lifts wait for their set after a deficit: one pass through the four, unless that pass would
  // end in the week before the one in which the plan itself gives them a set (Build week 3) or in that week. Then they
  // wait until it is over: the two landing together took the barbell sets from 19 to 29 in a week.
  function easeLength(P) {
    const block = BLOCKS[P.blockIdx], n = DAYS.length, at = (P.week - 1) * n + P.dayIdx, step = block.secondary.findIndex((x, i) => i > 1 && x.sets > block.secondary[i - 1].sets);
    // >=: left on the first day of week 1, the pass ended as week 2 gives the main lifts their fourth set (19 sets to 27)
    return step > 0 && at < step * n && at + n >= (step - 1) * n ? (step + 1) * n - at : n;
  }
  // What is left of it on day d of week w (days already behind count as eased while it runs).
  function easeLeft(P, w, d) { return P.easeBack > 0 ? Math.max(0, P.easeBack - ((w - P.week) * DAYS.length + d - P.dayIdx)) : 0; }
  function energyOf(state) { const e = state && state.settings && state.settings.energy; return e === 'deficit' || e === 'surplus' ? e : 'maintain'; }

  // Hard weekly caps on working sets for each competition pattern (comp lift + barbell variants).
  // Set additions can never climb past these, so the volume that buried you stays out of reach.
  const CAPS = { squat: 12, bench: 16, deadlift: 9 };
  // Each phase has its own recoverable volume (pp.123-126): hypertrophy highest, peaking lowest.
  const CAPS_BY_BLOCK = { build: { squat: 14, bench: 18, deadlift: 10 }, strength: { squat: 12, bench: 16, deadlift: 9 }, peak: { squat: 8, bench: 12, deadlift: 6 } };
  function capFor(state, lift) { const b = BLOCKS[clampProgram(state).blockIdx]; return (CAPS_BY_BLOCK[b.id] || CAPS)[lift]; }
  const ACC_CAP = 4;

  // ---------- Four-day layout ----------
  // Squat 2x, bench muscles 3x (one overload), deadlift heavy 1x + a hinge variant (pp.219-220).
  const DAYS = [
    { id: 'A', name: 'Squat day', slots: [
      { key: 'squat_primary', role: 'primary', tm: 'squat' },
      { key: 'bench_secondary', role: 'secondary', tm: 'bench' },
      { key: 'hamstrings', role: 'accessory' },
      { key: 'back_vertical', role: 'accessory' },
      { key: 'abs', role: 'accessory', optional: true }] },
    // The hinge variation sits on bench day: two days before the heavy pull and the day after the
    // squat, not 24 h after the deadlift (deadlift and hamstring recovery is the slowest, pp.135,
    // 140, 219-220). Friday is upper body only, so Monday's squat follows three days without a bar.
    { id: 'B', name: 'Bench day', slots: [
      { key: 'bench_primary', role: 'primary', tm: 'bench' },
      { key: 'hinge_variation', role: 'secondary', tm: 'deadlift' },
      { key: 'back_horizontal', role: 'accessory' },
      { key: 'triceps', role: 'accessory' },
      { key: 'biceps', role: 'accessory', optional: true }] },
    { id: 'C', name: 'Deadlift day', slots: [
      { key: 'deadlift_primary', role: 'primary', tm: 'deadlift' },
      { key: 'squat_variation', role: 'secondary', tm: 'squat' },
      { key: 'quads', role: 'accessory' },
      { key: 'rear_delts', role: 'accessory' },
      { key: 'abs', role: 'accessory', optional: true }] },
    { id: 'D', name: 'Bench variation day', slots: [
      { key: 'bench_variation', role: 'secondary', tm: 'bench' },
      { key: 'press_secondary', role: 'secondary', tm: 'bench' },
      { key: 'back_vertical', role: 'accessory' },
      { key: 'delts', role: 'accessory', optional: true },
      { key: 'triceps', role: 'accessory' }] },
  ];

  // ---------- Readiness ----------
  // sleep, energy, motivation: 1 (worst) .. 5 (best). soreness: 1 (fresh) .. 5 (wrecked).
  function readinessScore(r) {
    r = r || {};
    const s = (v) => { const n = Number(v); return (Number.isFinite(n) ? Math.min(5, Math.max(1, n)) - 1 : 2) / 4; };
    const score = 100 * (0.30 * s(r.sleep) + 0.25 * s(r.energy) + 0.25 * (1 - s(r.soreness)) + 0.20 * s(r.motivation));
    const color = score >= TUNE.readiness.green ? 'green' : score >= TUNE.readiness.yellow ? 'yellow' : 'red';
    return { score: Math.round(score + 1e-9), color }; // + 1e-9: an exact x.5 rounds up whatever the float sum made of it (57.5 read 57 from some answers, 58 from others)
  }
  // Soreness by muscle group (1 none .. 4 very sore) -> the 1..5 soreness answer.
  function sorenessFromGroups(g) {
    const m = Math.max(g.legs || 1, g.push || 1, g.hinge || 1);
    return { 1: 1, 2: 2.5, 3: 4, 4: 5 }[m] || 1;
  }
  // Modes. 'full' = the plan. 'trim' (yellow) takes 2.5% off the loads (TUNE.trim; most so-so days still allow an
  // overload, p.96) but drops bonus reps and any earned set additions. 'light' (red) is the
  // book's light session for the block: volume and intensity as fractions of the overload day
  // (pp.148-149). Light beats a day off for both fatigue and fitness (p.179).
  const MODES = { full: { label: 'As planned' }, trim: { label: 'Trimmed' }, light: { label: 'Light session' } };

  // ---------- Session generation ----------
  function tmOf(state, lift) { return state.lifts[lift].tm; }
  // The "other" bar position is the variation: high-bar for a low-bar competitor and vice versa.
  function otherSquat(state) { return state.settings.squatStyle === 'highbar' ? 'low_bar_squat' : 'high_bar_squat'; }
  function resolveExercise(state, slot, block, rest) {
    const sw = state.program.swaps || {};
    let id;
    const vset = (state.program.variantSet === 'B' && block.variationB) ? block.variationB : block.variation;
    if (sw[slot.key] && EX[sw[slot.key]] && SWAPS[slot.key].includes(sw[slot.key])) id = sw[slot.key];
    else if (rest && REST.variation[slot.key]) id = REST.variation[slot.key];
    else if (vset && vset[slot.key]) id = vset[slot.key];
    else id = SWAPS[slot.key][0];
    if (id === 'high_bar_squat' || id === 'low_bar_squat') id = otherSquat(state);
    if (!EX[id]) id = SWAPS[slot.key][0];
    return id;
  }
  function clampProgram(state) {
    const P = state.program;
    if (!(P.blockIdx >= 0 && P.blockIdx < BLOCKS.length)) P.blockIdx = 0;
    const tw = totalWeeks(BLOCKS[P.blockIdx]);
    if (!(P.week >= 1 && P.week <= tw)) P.week = Math.min(Math.max(1, Math.round(P.week) || 1), tw);
    if (!(P.dayIdx >= 0 && P.dayIdx < DAYS.length)) P.dayIdx = 0;
    if (P.special && !(P.special.weeksLeft > 0)) P.special.weeksLeft = 1;
    if (P.special && P.special.type !== 'rest' && P.special.type !== 'deload') P.special = null;
    if (typeof P.calibDrops !== 'object' || !P.calibDrops) P.calibDrops = {};
    P.setAdj = Object.assign({ squat: 0, bench: 0, deadlift: 0, acc: 0 }, P.setAdj || {});
    P.loadAdj = Object.assign({ squat: 0, bench: 0, deadlift: 0 }, P.loadAdj || {});
    P.flags = Object.assign({ squat: 0, bench: 0, deadlift: 0 }, P.flags || {});
    return P;
  }
  function exerciseName(state, exId) {
    if (exId === 'comp_squat') return `Competition Squat (${state.settings.squatStyle === 'highbar' ? 'high-bar' : 'low-bar'})`;
    if (exId === 'comp_deadlift') return `Competition Deadlift (${state.settings.deadliftStyle === 'sumo' ? 'sumo' : 'conventional'})`;
    return EX[exId].name;
  }
  // Swap choices for a slot, hiding the bar position that is already the competition squat.
  function swapOptions(state, slotKey) {
    const hide = state.settings.squatStyle === 'highbar' ? 'high_bar_squat' : 'low_bar_squat';
    return (SWAPS[slotKey] || []).filter(x => x !== hide);
  }
  function accWeight(state, ex) { const a = (state.acc || {})[ex]; return a && a.weight != null ? a.weight : null; }
  // A self-loaded exercise keeps one working weight, earned at the rep range of the block it was last progressed in
  // (acc.reps: that range's lower end). A block with another range converts it, so the effort carries over instead of
  // the first sessions running two to four reps easy (Build's 12-15 into Strength's 10-13 and 8-11) or short of the
  // range (back into Build): each rep is worth 1/30 of the weight at zero reps, the rep-max rule of thumb. The
  // result is the nearest step, a tie going down, and never moves against the change (fewer reps never lighter, more
  // reps never heavier); where a step is coarse for the weight nothing moves, and double progression takes it from there.
  function accForReps(state, ex, reps, step) {
    const a = (state.acc || {})[ex], w0 = a && a.weight != null ? a.weight : null;
    if (w0 == null || !(a.reps > 0) || !(reps > 0) || a.reps === reps || !(step > 0)) return w0;
    const f = (1 + a.reps / 30) / (1 + reps / 30), grid = Math.ceil(w0 * f / step - 0.5 - 1e-9) * step;
    // A weight between the steps (12.5 lb with 5 lb steps) stays when it is the nearer one: it went to 15 for ten reps, where
    // as hard as 12.5 for twelve is 13.1.
    const near = Math.abs(w0 - w0 * f) < Math.abs(grid - w0 * f) - 1e-9 ? w0 : grid;
    return f > 1 ? Math.max(w0, near) : Math.min(w0, Math.max(Math.min(w0, step), near));
  }
  // The reps that earn more weight. Three over the bottom of the range, unless one step is a big jump for the weight:
  // then the reps that make the next weight as hard at the bottom of the range as this one is now (45 lb, 12-15: 50 for
  // 12 is as hard as 45 for 17), eight over the bottom at most. Raised at 15 the sets fell short of the range and the
  // weight came straight back down.
  function accTop(w, step, low) {
    const T = TUNE.accessory;
    return w > 0 && step > 0 ? Math.min(low + T.widest, Math.max(low + T.range, Math.ceil(30 * ((w + step) / w * (1 + low / 30) - 1) - 1e-9))) : low + T.range;
  }
  // The reps to aim for this time (acc.goal, set by accessoryProgress): the plan climbs through the range itself, where
  // it used to write the bottom of the range every time and leave the climb to the lifter. A block with another range
  // starts as many reps up its range as the last one had reached, and never past the reps that are as hard at today's
  // weight (w) as the goal was at the stored one: a light weight often cannot follow the range down (accForReps), and
  // 25 lb for 14 in Strength came back into Build as 25 lb for 18.
  function accGoal(state, ex, low, top, w) {
    const a = (state.acc || {})[ex]; if (!a || !(a.goal > 0)) return low;
    const from = a.reps > 0 ? a.reps : low, same = from !== low && a.weight > 0 && w > 0 ? Math.ceil(30 * (a.weight / w * (1 + a.goal / 30) - 1) - 1e-9) : top;
    return Math.max(low, Math.min(top, low + Math.max(0, a.goal - from), same));
  }
  function position(state) {
    const P = clampProgram(state), block = BLOCKS[P.blockIdx];
    const rest = !!(P.special && P.special.type === 'rest');
    const inserted = !!(P.special && P.special.type === 'deload'); // a deload week taken early; the block resumes after it
    const isDeload = !rest && ((block.deload && P.week > block.weeks) || inserted);
    const isTest = !rest && !inserted && block.test && P.week > block.weeks;
    return { block, rest, isDeload, isTest, inserted, wk: Math.min(P.week, block.weeks) - 1, day: DAYS[P.dayIdx] };
  }

  function buildSession(state, mode) {
    const P = state.program, S = state.settings;
    const { block, rest, isDeload, isTest, inserted, wk, day } = position(state);
    mode = MODES[mode] ? mode : 'full';
    const energy = energyOf(state), deficit = energy === 'deficit';
    // The first pass through the days after a deficit ends: the main lifts get their set back now, the second lifts
    // after it, so the week's barbell sets step up by about a sixth twice, not by a third at once.
    const easing = !deficit && P.easeBack > 0 && !rest && !isDeload && !isTest;
    const out = { block: rest ? 'rest' : block.id, blockName: rest ? 'Easy week' : block.name, week: P.week, isDeload, isTest, isRest: rest, dayId: day.id, dayName: day.name, mode, exercises: [], notes: [] };
    if (energy !== 'maintain') out.energy = energy; // kept with the logged session: History names the weeks eaten under or over maintenance
    const firstHalf = P.dayIdx < 2;
    const lastWk = inserted ? Math.max(0, Math.min(P.week, block.weeks) - 1) : block.weeks - 1; // an inserted deload is relative to the week it interrupts

    // The same day at full load, for a day whose load is taken down (a so-so check-in, pushing on, the week back); for a light
    // day the so-so one, and for a deload the training day before it: its reps are the most this day asks for.
    const good = !rest && !isTest && !block.test && (isDeload || mode !== 'full' || P.layoffPct < 0) ? buildSession(Object.assign({}, state, { program: Object.assign({}, P, { layoffPct: 0 }, isDeload ? { week: lastWk + 1, special: null } : {}) }), mode === 'light' && !isDeload ? 'trim' : 'full').exercises : null;
    const inc = S.increment > 0 ? S.increment : 5, bar = S.barWeight > 0 ? S.barWeight : 45;
    for (const slot of day.slots) {
      const exId = resolveExercise(state, slot, block, rest);
      const ex = EX[exId];
      // A TM-loaded exercise in an accessory slot (RDL for hamstrings) takes its lift from the
      // exercise and follows the second-lift scheme.
      const lift = ex.tm ? (slot.tm || ex.tm) : null;
      const schemeRole = slot.role === 'accessory' && ex.tm ? 'secondary' : slot.role;
      const heavyBlock = block.id !== 'build' && !rest && !isDeload && (isTest || mode !== 'light'); // heavy triples and singles earn +60 s on the main lift; a deload week's and a light session's sets are not heavy
      const item = { slotKey: slot.key, ex: exId, name: exerciseName(state, exId), role: slot.role, lift, load: ex.load, optional: !!slot.optional, cue: ex.cue || null, sets: [],
        rest: slot.role === 'primary' ? S.restPrimary + (heavyBlock ? 60 : 0) : slot.role === 'secondary' ? S.restSecondary : S.restAccessory };

      // --- Test week: primaries work up to a heavy single ---
      if (isTest && slot.role === 'primary') {
        const tm = tmOf(state, lift);
        const firstW = barRound(tm * TEST.warmups[0].pct, bar, inc, S.plates);
        let prevW = 0;
        if (S.warmupSets !== false) for (const st of warmups(firstW, bar, inc, 'lead', S.plates)) { item.sets.push({ w: st.w, reps: st.reps, kind: 'warm' }); prevW = st.w; }
        for (const w of TEST.warmups) {
          if (w.pct < 0.8 && S.warmupSets === false) continue; // the 80% and 90% lines are part of the test, not generic warm-ups
          const tw = barRound(tm * w.pct, bar, inc, S.plates);
          if (tw <= prevW && w.pct < 0.97) continue; // never repeat a weight or step back
          item.sets.push({ w: tw, reps: w.reps, pct: w.pct, kind: w.pct >= 0.97 ? 'test' : 'warm', rpeTarget: w.pct >= 0.97 ? plannedRPE(tw / state.lifts[lift].oneRM, w.reps) : null }); prevW = tw;
        }
        item.sets.push({ w: null, reps: 1, pct: null, kind: 'test', rpeTarget: 9, open: true });
        const bw = barRound(tm * TEST.backoff.pct, bar, inc, S.plates);
        for (let i = 0; i < TEST.backoff.sets; i++) item.sets.push({ w: bw, reps: TEST.backoff.reps, pct: TEST.backoff.pct, kind: 'work', rpeTarget: plannedRPE(bw / state.lifts[lift].oneRM, TEST.backoff.reps) });
        item.note = 'Work up to a single at RPE 9 (one clean rep left). Add 2-5% to the last line if the one before was RPE 8 or less. Then the back-off sets.';
        out.exercises.push(item);
        continue;
      }

      if (ex.tm) {
        // ----- Barbell lift loaded from a TM -----
        let base, volF = 1, intF = 1;
        const schemeFor = (w) => (schemeRole === 'primary' && block.primaryByLift && block.primaryByLift[lift]) ? block.primaryByLift[lift][w] : (schemeRole === 'secondary' && block.secondaryByEx && block.secondaryByEx[exId]) ? block.secondaryByEx[exId][w] : block[schemeRole][w];
        if (rest) { base = REST[schemeRole]; }
        else if (isDeload || isTest) {
          base = schemeFor(lastWk);
          const d = firstHalf ? block.deloadA : block.deloadB; volF = d.vol; intF = d.int;
          if (isTest) { volF = 0.5; intF = 0.7; }
        } else {
          base = schemeFor(wk);
          if (mode === 'light') { volF = block.light.vol; intF = block.light.int; }
          else if (mode === 'trim') intF = TUNE.trim.load; // yellow day: a one-step load nudge, sets and reps unchanged
        }
        const la = (P.loadAdj && P.loadAdj[lift]) || 0, adj = rest || isTest ? 0 : isDeload ? Math.min(0, la) : la; // a deload keeps a cut (calibration off), or it came out heavier than the week it relieves; an earned jump it leaves out
        if (!rest && !isDeload && !isTest && P.layoffPct) intF *= 1 + P.layoffPct; // after a layoff: a flat cut off every barbell load this week
        let sets = base.sets;
        // Earned extra sets go to the competition lift only (coaches add sets to the main movement,
        // not to each variant), only on a green day; a reduction applies on every kind of day and to
        // every close variant. Earned sets never reach the Peak block ("few or no sets added", p.340).
        if (!rest && !isDeload && !isTest && ex.mult >= 0.8 && !block.test) {
          const sa = (P.setAdj && P.setAdj[lift]) || 0;
          const isComp = ex.mult === 1 && slot.role === 'primary';
          sets += sa > 0 ? (mode === 'full' && isComp && !deficit ? sa : 0) : sa; // a deficit runs no earned set; the count is kept for when it ends
        }
        if (!rest && !isDeload && !isTest) sets = Math.max(2, sets + (block.test ? Math.min(0, P.volumeDial || 0) : (P.volumeDial || 0)) + (deficit || (easing && slot.role !== 'primary') ? TUNE.energy.deficitSets : 0)); // a positive dial never reaches the Peak; a deficit takes a set off every barbell exercise, never under two
        sets = Math.max(1, Math.round(sets * volF + 1e-9));
        if (volF < 1 && sets < 2 && base.sets >= 3) sets = 2;
        let pct = (base.pct + adj) * intF;
        const mult = multOf(state, exId); // the catalog's multiplier times this lifter's own ratio for the variation
        const intended = tmOf(state, lift) * mult * pct; // the load the plan asks for, before the plates
        let w = barRound(intended, bar, inc, S.plates);
        const oneRM = state.lifts[lift].oneRM * mult;
        let pct1rm = oneRM > 0 ? w / oneRM : 1;
        // When the plates land well over the planned load (more than 10%: the empty bar on a light
        // lifter's OHP or close-grip), or round a set up to within half a rep of failure (chart RPE
        // 9.5+ and a full point over the plan: coarse plates on a small load), fewer reps keep the
        // planned effort instead of prescribing sets to failure.
        let reps = base.reps;
        const planRpe = oneRM > 0 ? plannedRPE(Math.min(1, intended / oneRM), base.reps) : 10, nearFail = (r) => r >= 9.5 && r >= planRpe + 1;
        if (w > intended && oneRM > 0 && (w > intended * 1.1 || nearFail(plannedRPE(pct1rm, reps)))) { const want = Math.max(8, planRpe); while (reps > 3 && plannedRPE(pct1rm, reps) > want) reps--; }
        // Sustainable sets: effort climbs set by set at one weight, so the plan is judged by its LAST set. When that
        // would pass the cap, reps come off first (two at most), then load (5% at most): TUNE.sustain.
        const training = !rest && !isDeload && !isTest && !block.test, U = TUNE.sustain, capRpe = Math.min(deficit ? U.capDeficit : U.cap, (U.capByWeek[block.id] || [])[wk] || Infinity); // the Peak's few heavy sets stay as written
        const lastRpe = (r) => 10 - expectedRIR(pct1rm, r) + setRise(r, item.rest) * (sets - 1);
        const over = (r) => Math.round(lastRpe(r) * 2 + 1e-9) / 2 > capRpe; // to the half point a target is shown in: 9.2 is "RPE 9"
        let eased = null;
        // A day whose load is taken down for recovery (a so-so check-in, pushing on past a deload, the week back after
        // time off) keeps the reps the full load would leave. The lighter load used to pass the cap with the rep back on:
        // a so-so day in Build week 4 was 4 x 7 at 255 where the good day was 4 x 6 at 260, 8% more work, and the week back 13%.
        // A light day or a deload cuts sets, so its reps a set stay as written, but never to more reps in all: where the plan is
        // already at two sets an exercise (a low dial, a deficit) none comes off, and 2 x 8 at 200 stood in for a day of 2 x 7 at 225.
        const g = good && good.find(x => x.slotKey === slot.key && x.ex === exId), gw = g ? g.sets.filter(x => x.kind === 'work') : [];
        const top = !g ? base.reps : isDeload || mode === 'light' ? Math.min(base.reps, Math.max(3, Math.floor(gw[0].reps * gw.length / sets))) : gw[0].reps;
        if (isDeload) reps = Math.min(reps, top);
        if (training && top < reps) { eased = { reps, w }; reps = top; }
        const topW = g ? gw[0].w : w; if (training && w > topW) { w = topW; pct = w / (tmOf(state, lift) * mult); pct1rm = w / oneRM; } // nor a heavier bar, where the good day's own load was eased
        if (training && oneRM > 0 && sets > 1 && over(reps)) {
          eased = eased || { reps, w };
          while (over(reps) && reps > Math.max(3, base.reps - U.repsOff)) reps--;
          for (let guard = 0; guard < 40 && over(reps); guard++) { // then load, one plate step at a time, never under the floor
            let lower = w; for (let d = 2.5; lower >= w && d <= Math.max(inc, 2.5) * 2; d += 2.5) lower = barRound(w - d, bar, inc, S.plates); // the next total down the plates make, looked for across a gap of up to two steps: with only large plates (45, 35) one step rounded straight back up, and the last set stayed at RPE 10
            if (!(lower < w) || lower < intended * U.loadFloor - 1e-9) break;
            w = lower; pct = w / (tmOf(state, lift) * mult); pct1rm = w / oneRM; // pct follows the weight, so a mid-session rebase (appcore.js) lands on the same plates
          }
          while (w < eased.w && reps < Math.min(eased.reps, top) && !over(reps + 1)) reps++; // a plate step is coarse on a small load: what it gave beyond the cap comes back as reps
          while (w > intended * 1.02 && over(reps) && reps > 3) reps--; // it is the plates that put it over: only fewer reps can answer that
          if (reps === eased.reps && w === eased.w) eased = null;
        }
        const rise = training ? setRise(reps, item.rest) : 0, first1 = 10 - expectedRIR(pct1rm, reps);
        const tgt = (i) => Math.min(10, Math.max(5, Math.round((first1 + rise * i) * 2 + 1e-9) / 2)); // each set's own target: the chart's for the first, the expected rise on top
        const rpe = plannedRPE(pct1rm, reps);
        if (rpe >= 9.5 && w === bar && w > intended) item.note = 'The empty bar is near your max here: keep two reps in reserve, or pin a dumbbell variation in Program.';
        else if (w > intended && nearFail(rpe)) item.note = 'The nearest weight your plates make is heavy for this plan: keep two reps in reserve.';
        // Bonus reps: primary slot only, and never past RPE 9 (no sets to failure, p.97).
        const plusOk = mode === 'full' && !isDeload && !isTest && !rest && !(P.layoffPct < 0) && block.plus > 0 && slot.role === 'primary'; // none in the lighter week back after time off
        const dl = lift === 'deadlift'; // at most one bonus rep, with a rep held back: 6s were chosen over 8s because the erectors pay for reps
        const plusMax = deficit ? Math.min(block.plus, TUNE.energy.deficitPlus) : block.plus; // in a deficit the reps stay as planned: the load is the signal, and effort near failure costs recovery it cannot spare
        // They go on the LAST set, judged by the reps it is expected to have left: extra reps on the first set spend the
        // reserve every later set needs, and nothing follows the last one.
        const plus = plusOk ? Math.max(0, Math.min(dl ? Math.min(1, plusMax) : plusMax, Math.floor(expectedRIR(pct1rm, reps) - rise * (sets - 1) - (dl ? 1 : 0) - Math.max(1, 10 - capRpe) + 1e-9))) : 0; // one rep is always left, and the week's own cap holds for them too (Build week 2: 8)
        const easedNote = !eased ? '' : (reps < eased.reps ? `${reps} reps a set, not ${eased.reps}` : '') + (reps < eased.reps && w < eased.w ? ', and ' : '') + (w < eased.w ? `${w} lb, not ${eased.w}` : '') + `: ${g && reps === top ? `${mode === 'light' ? 'no more in all than on a so-so day' : 'as many as the full load would leave'}. Today is lighter, not longer.` : `effort climbs set by set, and this keeps the last set near RPE ${capRpe}.`}`;
        if (easedNote && !item.note) item.note = easedNote;
        if (S.warmupSets !== false) for (const st of warmups(w, bar, inc, schemeRole, S.plates)) item.sets.push({ w: st.w, reps: st.reps, kind: 'warm' });
        if (base.opener && slot.role === 'primary' && mode !== 'light' && !isDeload && !isTest && !rest) {
          const layF = 1 + (P.layoffPct || 0), ow = barRound(tmOf(state, lift) * mult * base.opener.pct * (mode === 'trim' ? TUNE.trim.load : 1) * layF, bar, inc, S.plates);
          const lastWarm = item.sets.filter(x => x.kind === 'warm').reduce((m, x) => Math.max(m, x.w || 0), bar);
          const ws = S.warmupSets !== false ? openerWarm(ow, lastWarm, bar, inc, S.plates) : null;
          if (ws) item.sets.push({ w: ws, reps: 1, kind: 'warm' });
          // the chart's number for the weight on the bar, as on every other set: shown as 8 where the chart said 7.5 (a trimmed day, coarse plates), a rating of 8 read as a low max
          const opRpe = oneRM > 0 ? plannedRPE(ow / oneRM, 1) : base.opener.rpe;
          item.sets.push({ w: ow, reps: 1, pct: base.opener.pct * (mode === 'trim' ? TUNE.trim.load : 1) * layF, kind: 'single', rpeTarget: opRpe });
          const opLeft = Math.round(10 - opRpe);
          item.note = `Opener: one single at about RPE ${opRpe} (about ${opLeft} clean rep${opLeft === 1 ? '' : 's'} left), then the working sets. Set the safeties.${easedNote ? ' ' + easedNote : ''}${item.note && item.note !== easedNote ? ' ' + item.note : ''}`;
        }
        for (let i = 0; i < sets; i++) {
          const ind = i === sets - 1 && plus > 0;
          const st = { w, reps, pct, kind: 'work', ind, plus: ind ? plus : 0, rpeTarget: tgt(i) };
          if (rise > 0 && tgt(i) > tgt(0)) st.rise = tgt(i) - tgt(0); // the expected climb this set's rating is read against: the step between the targets as shown, so a set rated on its target reads exactly as the first
          item.sets.push(st);
        }
        item.pctTM = pct; item.rpeTarget = rpe;
        if (mult !== ex.mult) item.mult = Math.round(mult * 10000) / 10000; // the multiplier this session was planned with (readers fall back to the catalog's)
      } else {
        // ----- Self-loaded (belt squat, dumbbells, machines): double progression -----
        let sch, volF = 1, intF = 1;
        if (rest) { sch = REST.accessory; intF = 0.8; }
        else if (isDeload || isTest) { sch = block.accessory[lastWk]; volF = 0.5; intF = firstHalf && !isTest ? 0.9 : 0.7; }
        else {
          const s = block[slot.role][wk];
          sch = slot.role === 'accessory' ? s : { sets: s.sets, reps: Math.max(8, s.reps + 2) };
          if (mode === 'light') { volF = block.light.vol; intF = Math.max(0.7, block.light.int); }
        }
        let sets = sch.sets;
        if (!rest && !isDeload && !isTest) { const sa = (P.setAdj && P.setAdj.acc) || 0; sets += mode === 'full' && !deficit ? sa : Math.min(0, sa); sets = Math.max(1, sets + Math.min(0, P.volumeDial || 0)); } // a deficit keeps the written accessory sets (no earned one): cheap to recover from, and they hold the weekly sets per muscle
        sets = Math.max(1, Math.min(ACC_CAP, Math.round(sets * volF + 1e-9)));
        // Nor more than a training day at this dial: at -2 that day has one set of each, and half of the written three was two.
        if (rest || isDeload) sets = Math.min(sets, Math.max(1, (rest ? Math.max(...block.accessory.map(x => x.sets)) : sch.sets) + Math.min(0, P.volumeDial || 0)));
        const stored = accWeight(state, exId);
        const accStep = ex.load === 'db' ? (S.dbIncrement > 0 ? S.dbIncrement : 5) : 5;
        // A training week converts the stored weight to this block's rep range; a deload, test or easy week is cut by its own factor.
        const w0 = stored == null || ex.load === 'bw' || rest || isDeload || isTest ? stored : accForReps(state, exId, sch.reps, accStep);
        const w = w0 == null ? null : ex.load === 'bw' ? null : intF === 1 ? w0 : Math.max(Math.min(w0, accStep), floorTo(w0 * intF, accStep));
        const training = !rest && !isDeload && !isTest, top = ex.load === 'bw' ? sch.reps + TUNE.accessory.range : accTop(training ? w0 : null, accStep, sch.reps);
        const goal = training && mode !== 'light' && ex.load !== 'bw' && w0 != null ? accGoal(state, exId, sch.reps, top, w0) : sch.reps; // a light, deload, test or easy day stays at the bottom of the range
        for (let i = 0; i < sets; i++) item.sets.push({ w, reps: goal, kind: 'work', rpeTarget: 8 });
        item.repRange = [sch.reps, top];
        if (w0 !== stored && ex.load !== 'bw' && mode !== 'light') { const was = state.acc[exId].reps; item.note = `${sch.reps}\u2013${top} reps now, ${was}\u2013${accTop(stored, accStep, was)} last time: ${w0} lb keeps the effort ${stored} lb had.`; }
        item.needsWeight = w0 == null && ex.load !== 'bw';
        item.startHint = ex.startHint;
      }
      out.exercises.push(item);
    }
    out.estMinutes = estimateMinutes(out);
    if (isDeload) out.notes.push((inserted ? 'Early deload; the block then resumes. ' : '') + (firstHalf ? 'Deload, first half: fewer sets, lighter loads.' : 'Deload, second half: fewer sets at half the load. It should feel easy.'));
    if (rest) out.notes.push('Easy week: about half the sets and load, on variations. Technique practice, not work.');
    if (easing) out.notes.push('Easing back from the deficit: the main lifts have their set back; the second lifts get theirs ' + ((end) => end % DAYS.length ? 'after this pass through the days.' : end >= block.weeks * DAYS.length ? 'in the next block.' : `from week ${end / DAYS.length + 1}.`)((P.week - 1) * DAYS.length + P.dayIdx + P.easeBack));
    return out;
  }

  // Minutes of lifting, warm-ups and full rests included. required: without the optional slots
  // (abs, biceps, lateral raise). The time budget is for the required work, so what the program
  // prescribes stays time-efficient, while an optional extra the lifter chooses to do may run the
  // session longer and never stops a main lift earning a set.
  // One exercise's minutes: each set and its rest, each warm-up, and (for an exercise not yet started) the
  // changeover, or the warm-up the plan does not list when warm-up sets are off.
  function exMinutes(e, sets, fresh) {
    const warm = sets.filter(x => x.kind === 'warm').length, n = sets.length - warm;
    return n * (e.rest / 60 + 0.75) + warm * 1.1 + (fresh ? (warm ? 0.5 : e.role === 'primary' ? 5 : e.role === 'secondary' ? 3 : 1) : 0);
  }
  function estimateMinutes(sess, required) {
    let s = 8;
    for (const e of sess.exercises) {
      if (required && e.optional) continue;
      s += exMinutes(e, e.sets, true);
    }
    return Math.round(s);
  }
  // What is left of an open session, by the same arithmetic: the sets not yet ticked, the optional slots apart.
  // Warm-ups left unticked are over once a work set of their exercise is done, and a started exercise has had
  // its changeover. A display figure only: no rule reads it.
  function minutesLeft(sess) {
    let req = 0, opt = 0; const skip = sess.skippedSlots || [];
    for (const e of sess.exercises || []) {
      if (skip.includes(e.slotKey)) continue;
      const past = e.sets.some(x => x.kind !== 'warm' && x.done);
      const left = e.sets.filter(x => !x.done && !(past && x.kind === 'warm'));
      if (!left.length) continue;
      const m = exMinutes(e, left, !e.sets.some(x => x.done));
      if (e.optional) opt += m; else req += m;
    }
    return { req: Math.round(req), opt: Math.round(opt) };
  }

  // Warm-up ramp to the first working weight. Fractions are of the WORKING weight, not the 1RM:
  // reps fall as load rises, jumps shrink near the top, and the last step is a single at ~90% so
  // the first work set is not a surprise. A heavier target earns more steps; the second barbell
  // lift of a session (already warm) gets a shorter ramp. Steps closer than 10 lb are dropped.
  function warmups(target, bar, increment, role, plates) {
    const steps = [{ w: bar, reps: role === 'primary' ? 10 : 8 }];
    if (target <= bar + 20) return steps;
    const full = target >= 450 ? [[0.3, 5], [0.45, 5], [0.6, 3], [0.72, 2], [0.82, 1], [0.9, 1]]
      : target >= 300 ? [[0.4, 5], [0.55, 3], [0.7, 2], [0.8, 1], [0.9, 1]]
      : target >= bar * 3 ? [[0.4, 8], [0.55, 5], [0.7, 3], [0.82, 2], [0.9, 1]]
      : [[0.5, 5], [0.7, 3], [0.85, 1]];
    const short = target >= bar * 3 ? [[0.5, 5], [0.7, 3], [0.85, 1]] : [[0.6, 4], [0.8, 2]];
    const ramp = role === 'primary' ? full : role === 'lead' ? [[0.5, 5], [0.75, 5]] : short; // 'lead': into the test week's own lines (5, 3, 2, 1), no singles, so the reps never climb back
    let last = bar;
    for (const [r, reps] of ramp) {
      const w = barRound(target * r, bar, increment, plates);
      if (w >= last + 10 && w <= target - 10) { steps.push({ w, reps }); last = w; }
    }
    return steps;
  }

  // ---------- What counts as missed reps ----------
  // One rule everywhere (in-session correction, calibration, the weekly review, the History detail):
  // a set short of its planned reps is a miss when it was rated RPE 9 or more, or not rated at all
  // (then it is read as RPE 10). Rated 8.5 or below, it stopped short with reps in the tank: it is
  // read by its reps and RPE like any other set, not as a failure. A set that did not go up (0 reps)
  // is always a miss. Reps over the plan (bonus reps) are never short.
  function missedSet(x) {
    if (!x) return false;
    const reps = x.actualReps != null ? x.actualReps : x.reps;
    if (!(reps < x.reps)) return false;
    return reps <= 0 || !(Number.isFinite(x.rpe) && x.rpe < 9);
  }

  // ---------- In-session correction (what a coach does between sets) ----------
  // evidence: the done working sets so far [{w, reps, rpe, first}]. A missed set is RPE 10 at the
  // reps achieved; bonus reps count as reps. Each set implies a 1RM via the rep-max table; the
  // weight that would land the planned reps at the target RPE comes back from the same table.
  // Confidence: the first set alone counts half (it often feels heaviest for reasons that are not
  // fitness); sets far from failure say less: RPE 6-6.5 counts half, under 6 about a third (lowRpeWeight).
  function liftCorrection(evidence, plannedW, reps, targetRPE, caps) {
    const C = TUNE.correction;
    caps = caps || { down: C.floor, up: C.ceil };
    if (!(plannedW > 0) || !(reps > 0) || !(targetRPE >= 1)) return null;
    const rows = (evidence || []).filter(x => x.w > 0 && x.reps > 0 && x.reps <= MAX_EVIDENCE_REPS && !(x.planned > 0 && x.reps > x.planned + 8) && Number.isFinite(x.rpe) && x.rpe >= C.minRpe && x.rpe <= 10);
    if (!rows.length) return null;
    // A set lifted as planned and rated on its own target (asPlanned, from the caller) says the plan is right, exactly. The table
    // alone cannot say so: a target is shown to the half point, which on an opener single is up to 1.7% of a max, so 28% of openers
    // rated exactly on target took a plate step off the triples (2026-12-30). Not a later set after a first one rated over the plan:
    // it is no credit against that (freshRpe), and counted as one, an easier rating could give a lighter bar.
    const asAimed = plannedW / pctForRTF(reps + Math.max(0, 10 - targetRPE));
    let num = 0, den = 0;
    const row0 = rows.find(x => !(x.rise > 0) && (x.planned || x.reps) === reps), first0 = (x) => (row0 ? firstAt(row0.rpe, row0.w, row0.reps, x.w, x.reps) : firstAt(targetRPE, plannedW, reps, x.w, x.reps)); // the first work set's rating (the opener single is not one), at a later set's weight
    for (const x of rows) {
      // Clearly hard: 1.5 RPE over its aim. Bonus reps raise the RPE by design; reps left undone count as RPE (a set
      // stopped at 4 of 8 at RPE 8.5 was not half a point over, it was the clearest hard set there is), as the weekly review reads it.
      const planned = x.planned || x.reps, hard = x.missed || x.rpe + Math.max(0, planned - x.reps) >= (x.target != null ? x.target : targetRPE) + Math.max(0, x.reps - planned) + 1.5;
      const wt = (x.first ? (hard ? C.firstSetHardWeight : C.firstSetWeight) : 1) * (x.rpe < 6 ? C.lowRpeWeight : x.rpe < 7 ? 0.5 : 1);
      num += wt * (x.asPlanned && !(x.rise > 0 && first0(x) > targetRPE) ? asAimed : e1rm(x.w, x.reps, x.missed ? x.rpe : Math.max(C.minRpe, freshRpe(x.rpe, x.rise || 0, first0(x))))); den += wt; // a later set on its own target reads as the first did, never as easier than it; missed reps are read as they are
    }
    const est = num / den;
    const ideal = est * pctForRTF(reps + Math.max(0, 10 - targetRPE));
    const conf = Math.min(1, den);
    let w = plannedW + (ideal - plannedW) * conf;
    // The floor starts at 85% of the plan. Carrying on at the floor and finding a set still too hard
    // (a full RPE over target) lowers it another step, and again for each such set: the floor is a
    // brake on one bad reading, not a weight the exercise is stuck at. caps.held: no stop has been overruled yet (the app
    // says so), and then needing to go under the floor is the stop itself, not a lower floor.
    let floor = plannedW * caps.down;
    const ceil = plannedW * caps.up;
    for (const x of rows) {
      const tgt = x.target != null ? x.target : targetRPE;
      const nearFloor = x.w <= floor + Math.max(floor * 0.01, (caps.inc || 0) / 2) + 1e-9; // the loaded weight is the floor rounded to the plates
      if (!caps.held && !x.first && nearFloor && (x.missed || x.rpe >= Math.min(10, tgt + C.floorHard))) floor *= C.floorStep; // a later set's own target can sit at 9 or over: a 10 there is still too hard
    }
    const hitFloor = w < floor - 1e-9;
    w = Math.max(floor, Math.min(ceil, w));
    // RTS-style stop: a miss, a later set still 2+ over target after a correction, or the floor.
    const last = rows.reduce((a, b) => ((b.at || 0) > (a.at || 0) ? b : a), rows[rows.length - 1]); // the set logged last (by its time, when the caller gives one), not the last in the list: sets can be ticked out of order
    const missed = rows.some(x => x.missed);
    const over = rows.length >= 2 && !last.first && last.w < plannedW * 0.995 && last.rpe >= Math.min(9.5, (last.target != null ? last.target : targetRPE) + C.stopOver) && last.rpe >= C.stopMin; // 9.5 always counts: against a later set's own target of 8 or more, "two over" could never be rated
    const stop = missed || over || hitFloor;
    // why: what fired the stop, for the note that says so ('miss', 'over' or 'floor').
    return { w, est, ideal, conf, hitFloor, stop, why: missed ? 'miss' : over ? 'over' : hitFloor ? 'floor' : null, delta: w / plannedW - 1 };
  }

  // ---------- Between sessions: calibrate the 1RM from what was actually lifted ----------
  // Every working set with an RPE (or a miss) on a competition lift or a close barbell variant
  // implies a 1RM. The session estimate is their confidence-weighted mean (variants half weight,
  // first sets half weight, RPE 6-6.5 half weight). Fatigue management is the priority, so the
  // 1RM follows a low session at once (up to 5% per session) but rises only on the smoothed
  // estimate, by at most 2.5% per session, and never after a session that crushed you.
  // `ref` (the current 1RM) bounds each implied max to 0.7-1.3x so one mistyped set cannot swing it.
  // Returns the confidence-weighted estimate, plus confHigh (weight from sets near failure: reported
  // RPE >= 7.5 or planned >= 7), which the drop rule requires so that far-from-failure sets can lower
  // a max only when the shortfall is large.
  // opts.minRpe: the calibration ignores sets under RPE 6.5 (vague evidence of a max); the History
  // chart passes a lower floor so every rated set shows, with far-from-failure sets weighted low.
  // opts.clamp: how far an implied max may sit from ref before it is pulled in (a typo guard).
  function sessionEstimate(sess, lift, ref, opts) {
    const minRpe = opts && opts.minRpe != null ? opts.minRpe : TUNE.calibrate.minRpe;
    const clamp = (opts && opts.clamp) || [0.7, 1.3];
    const detail = opts && opts.detail ? [] : null;
    let num = 0, den = 0, n = 0, confHigh = 0;
    const only = opts && opts.only; // one exercise read on its own, in catalog terms (the variation's ratio is learned from it)
    for (const e of sess.exercises || []) {
      if (only ? e !== only : (e.lift !== lift || !EX[e.ex] || !EX[e.ex].tm || EX[e.ex].mult < 0.8)) continue;
      if ((sess.skippedSlots || []).includes(e.slotKey)) continue;
      const mult = only ? EX[e.ex].mult : opts && opts.mult ? opts.mult(e.ex) : (e.mult > 0 ? e.mult : EX[e.ex].mult); // calibration passes the lifter's ratios as they stand; other readers use the multiplier marked on the session
      const work = (e.sets || []).filter(x => (x.kind === 'work' || x.kind === 'single' || x.kind === 'test') && x.done);
      const firstWork = work.find(x => x.kind === 'work');
      const name = e.name || EX[e.ex].name;
      work.forEach((x) => {
        let reps = x.actualReps != null ? x.actualReps : x.reps;
        let rpe = x.rpe, asTen = false; if (rpe == null && reps < x.reps) { rpe = 10; asTen = true; }
        if (opts && opts.floorRpe && Number.isFinite(rpe) && rpe >= minRpe && rpe < opts.floorRpe) rpe = Math.min(opts.floorRpe, rpe + 1); // read an easy set one rep harder than it was rated: a cautious lower bound (lifters call about a rep too few left, not too many: Halperin et al. 2022). Read at 6.5 whatever the rating, a set rated 4 where 8 was planned said almost nothing
        if (reps === 0) { reps = 1; rpe = 10; asTen = true; } // a set that did not go up: the weight is at least a max
        const w = x.actualW != null ? x.actualW : x.w;
        const tooMany = reps > MAX_EVIDENCE_REPS || (x.reps > 0 && reps > x.reps + 8);
        // Calibration only (the chart and the easy-set floor pass their own minRpe): a set planned far from failure is
        // read when it was clearly hard or reps were missed, and otherwise left to the easy-set floor (TUNE.calibrate.farPlan).
        if (!(opts && opts.minRpe != null) && x.kind === 'work' && x.rpeTarget != null && x.rpeTarget < TUNE.calibrate.farPlan && Number.isFinite(rpe) && rpe >= minRpe && rpe < TUNE.calibrate.farRead && !asTen && !missedSet(x)) { if (detail) detail.push({ name, w, reps, rpe, skip: 'planned far from failure' }); return; }
        if (!Number.isFinite(rpe) || rpe < minRpe || rpe > 10 || !(reps > 0) || tooMany || !(w > 0)) {
          if (detail) detail.push({ name, w, reps, rpe: Number.isFinite(rpe) ? rpe : null, skip: !Number.isFinite(rpe) ? 'no RPE' : rpe < minRpe ? 'too easy' : reps > MAX_EVIDENCE_REPS ? 'too many reps' : tooMany ? 'reps far over plan' : 'no weight' });
          return;
        }
        const first0 = firstRating(e, firstWork, w, reps);
        const fresh = asTen || missedSet(x) || !(x.rise > 0) ? rpe : Math.max(4, freshRpe(rpe, x.rise, first0)); // the rating with the expected set-to-set rise allowed for (freshRpe); a miss is read as it is
        const raw = e1rm(w, reps, fresh) / mult;
        // A set lifted under 60% or over 140% of its planned weight is a typo (a dropped or doubled
        // digit), not a reading, unless the lifter kept the number when asked (okW): the calibration
        // leaves it out. The chart passes its own clamp.
        if (!(opts && opts.clamp) && x.w > 0 && x.okW !== w && (w < x.w * 0.6 || w > x.w * 1.4)) { if (detail) detail.push({ name, w, reps, rpe, skip: 'looks like a typo' }); return; }
        let implied = raw;
        if (ref > 0) implied = Math.min(ref * clamp[1], Math.max(ref * clamp[0], implied));
        const comp = only || String(e.ex).startsWith('comp_'); // the competition lift itself; a same-multiplier variation (the other bar position) is still a variation
        const wt = (comp ? 1 : 0.5) * (x === firstWork ? 0.5 : 1) * (rpe < 6 ? 0.35 : rpe < 7 ? 0.5 : 1);
        num += wt * implied; den += wt; n++;
        if (rpe >= 7.5 || (x.rpeTarget != null && x.rpeTarget >= 7)) confHigh += wt;
        if (detail) detail.push({ name, kind: x.kind, w, reps, rpe, missed: missedSet(x), asTen, implied, capped: Math.abs(implied - raw) > 0.5, wt, comp, first: x === firstWork });
      });
    }
    return den ? { est: num / den, conf: den, confHigh, n, sets: detail || undefined } : null;
  }
  // Fatigue allowance: the book expects RPE to climb through a block and the last accumulation
  // week to be a planned overreach, so an implied max late in a block is read a little higher.
  function fatigueAllowance(sess) {
    const block = BLOCKS[sess.blockIdx != null ? sess.blockIdx : 0];
    if (!block || !sess.week || sess.isRest) return 0;
    const wk = Math.min(sess.week, block.weeks);
    return block.weeks > 1 ? (sess.energy === 'deficit' ? TUNE.calibrate.allowanceDeficit : TUNE.calibrate.allowance) * (wk - 1) / (block.weeks - 1) : 0;
  }
  // ---------- A variation's own ratio ----------
  // One session's reading of each variation against its lift's max, as it stood before this session's calibration.
  // The catalog's multiplier is an average; this is the lifter. Rules in TUNE.ratio. A light session teaches nothing
  // unless reps were missed, as for a max. Nothing is written to the session: calibrate reads the lift's own estimate
  // through the corrected ratios (opts.mult), and the app marks each exercise with the multiplier it was read with.
  function learnRatios(state, sess) {
    const moved = [], R = TUNE.ratio;
    if (!sess || sess.isTest || sess.isDeload || sess.isRest || sess.skipped) return moved;
    const crushed = sess.post && sess.post.difficulty === 4;
    for (const e of sess.exercises || []) {
      if (!e || !learnsRatio(e.ex) || !e.lift || !state.lifts[e.lift] || e.pctTM == null) continue;
      if ((sess.skippedSlots || []).includes(e.slotKey)) continue;
      const cur = state.lifts[e.lift].oneRM; if (!(cur > 0)) continue;
      const f = ratioOf(state, e.ex), far = EX[e.ex].mult < 0.8;
      const r = sessionEstimate(sess, e.lift, cur * f, { only: e });
      if (r) {
        const obs = r.est / cur, missed = (e.sets || []).some(x => x.kind === 'work' && x.done && missedSet(x));
        let next = f;
        if (obs < f * R.downAt && (missed || r.confHigh >= 1 || obs < f * R.downSure) && (sess.mode !== 'light' || missed)) next = Math.max(far ? obs : f + (obs - f) * R.smooth, f * R.downMax);
        else if (obs > f * R.upAt && !missed && !crushed && r.n >= 2 && r.confHigh > 0 && sess.mode !== 'light') next = Math.min(f + (obs - f) * R.smooth, f * R.upMax);
        next = Math.round(Math.min(R.max, Math.max(R.min, next)) * 1000) / 1000;
        if (next !== f) {
          state.ratio = (typeof state.ratio === 'object' && state.ratio) || {};
          const was = state.ratio[e.ex] || {};
          state.ratio[e.ex] = Object.assign({}, was, { f: next, n: (was.n || 0) + 1, date: sess.date || null });
          moved.push({ ex: e.ex, lift: e.lift, was: f, had: was, obs, cur, est: r.est });
        }
      }
    }
    return moved;
  }
  // Once the session's calibration has moved the maxes: a bad (or good) day must not be counted twice. Where the
  // lift's max moved the same way as a ratio learned from the same session, the ratio gives back what the max already
  // took, so that max x ratio lands on what the variation's sets read and no further. Returns the log lines.
  function settleRatios(state, moved, quiet) {
    const lines = [], R = TUNE.ratio;
    for (const m of moved || []) {
      const rec = state.ratio && state.ratio[m.ex], now = state.lifts[m.lift] && state.lifts[m.lift].oneRM; if (!rec || !(now > 0)) continue;
      const want = m.obs * m.cur / now; let f = rec.f;
      if (f < m.was && now < m.cur) f = Math.min(m.was, Math.max(f, want));
      else if (f > m.was && now > m.cur) f = Math.max(m.was, Math.min(f, want));
      f = Math.round(Math.min(R.max, Math.max(R.min, f)) * 1000) / 1000;
      if (f === m.was) { if (m.had && m.had.f > 0) state.ratio[m.ex] = m.had; else delete state.ratio[m.ex]; continue; } // the max took all of it
      rec.f = f;
      const pc = (v) => Math.round(EX[m.ex].mult * v * 100);
      if (!quiet && pc(f) !== pc(m.was)) lines.push(`${EX[m.ex].name}: now loaded as ${pc(f)}% of your ${m.lift}, was ${pc(m.was)}% (your sets read about ${Math.round(m.est * EX[m.ex].mult)}).`);
    }
    return lines;
  }
  // Ratios from a log that predates them (an older backup, the first open after the update): every past session is
  // read once, oldest first, against the max it was lifted under. base is the ratio as the current block began, which
  // a replay of the block starts from.
  function seedRatios(state) {
    state.ratio = {};
    const P = state.program || {}, inBlock = (s) => s.mesoCount === (P.mesoCount || 0) && s.blockIdx === (P.blockIdx || 0) && !s.isRest && (s.ts || 0) > (P.calibBaseTs || 0);
    const list = (state.sessions || []).filter(s => s && !s.skipped).slice().sort((a, b) => (a.ts || 0) - (b.ts || 0));
    let based = false; const base = () => { if (based) return; based = true; for (const k of Object.keys(state.ratio)) state.ratio[k].base = state.ratio[k].f; };
    for (const s of list) {
      if (inBlock(s)) base();
      const probe = { ratio: state.ratio, lifts: {} };
      for (const l of ['squat', 'bench', 'deadlift']) probe.lifts[l] = { oneRM: s.calib && s.calib[l] && s.calib[l][0] > 0 ? s.calib[l][0] : (state.lifts[l] || {}).oneRM };
      const moved = learnRatios(probe, s);
      for (const l of ['squat', 'bench', 'deadlift']) if (s.calib && s.calib[l] && s.calib[l][1] > 0) probe.lifts[l].oneRM = s.calib[l][1]; // the max that session left
      settleRatios(probe, moved, true);
    }
    base();
    return state.ratio;
  }
  // A replay of the block (the app's recalibrateBlock) starts from the ratios as the block began.
  function resetRatiosToBase(state) {
    for (const k of Object.keys(state.ratio || {})) { const r = state.ratio[k]; if (r.base > 0) r.f = r.base; else delete state.ratio[k]; }
  }
  function calibrate(state, sess) {
    const log = [];
    if (state.settings.autoCalibrate === false || sess.isTest || sess.isDeload || sess.isRest || sess.skipped) return log;
    const crushed = sess.post && sess.post.difficulty === 4;
    const names = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' };
    const allow = 1 + fatigueAllowance(sess);
    const ratioMoves = learnRatios(state, sess);
    for (const lift of ['squat', 'bench', 'deadlift']) {
      const L = state.lifts[lift];
      const cur = L.oneRM;
      if (!(cur > 0)) continue;
      const mult = (id) => multOf(state, id);
      const r = sessionEstimate(sess, lift, cur, { mult });
      const K = TUNE.calibrate;
      const weekKey = `${sess.mesoCount || 0}-${sess.week || 0}`;
      if (!r) {
        // Sets under RPE 6.5 cannot say how much was left, but read as if each were one rep harder than it was
        // rated (6.5 at most; a later set still no easier than the first was rated) they prove a floor. Two sessions whose floor clears the max by 4% raise it (2.5% at most, once a
        // week). A session between them that does not clear (the lift's lighter variation day) leaves the count; one with
        // sets hard enough to read starts it again.
        const lb = sessionEstimate(sess, lift, cur, { minRpe: 4, floorRpe: K.minRpe, mult });
        if (!lb) { if (sessionEstimate(sess, lift, cur, { minRpe: 4, clamp: [0.5, 1.5], mult })) log.push(`${names[lift]}: sets far from plan left out as likely typos; 1RM stays ${cur}. Real? Fix them in History.`); continue; }
        const over = lb.est > cur * K.upFastAt;
        if (over) { L.lbHits = L.lbKey === sess.date ? (L.lbHits || 1) : (L.lbHits || 0) + 1; L.lbKey = sess.date; } // a lighter session that does not clear proves nothing either way: it used to restart the count, so a max set 13% low stayed there for a year
        if (over && L.lbHits >= 2 && !crushed && L.upKey !== weekKey) {
          const next = Math.max(minMax(state), capRound(lb.est, cur, cur * K.upMax, cur)); // capRound holds the rise to the cap, or to one step for a light max
          if (next > cur) { applyTM(state, lift, next); L.upKey = weekKey; L.lbHits = 0; log.push(`${names[lift]} 1RM ${cur} -> ${next} (easy sets, but they show at least ${Math.round(lb.est)}).`); continue; }
        }
        // A max set far too low leaves every prescribed set so easy that no RPE can prove it: after
        // three such sessions in a row, say so plainly instead of holding in silence.
        if (L.easyKey !== sess.date) { L.easyRun = (L.easyRun || 0) + 1; L.easyKey = sess.date; }
        // Said as it was: every set under RPE 6.5, or sets planned well short of failure and not rated clearly hard.
        const far = (sess.exercises || []).some(e => e.lift === lift && (e.sets || []).some(x => x.done && x.kind !== 'warm' && Number.isFinite(x.rpe) && x.rpe >= K.minRpe));
        const easyAll = far ? 'sets planned well short of failure' : 'all under RPE 6.5';
        log.push(over ? `${names[lift]}: ${easyAll}, at least ${Math.round(lb.est)}; one more like this raises the 1RM from ${cur}.`
          : L.easyRun >= 3 && lb.est >= cur ? `${names[lift]}: ${L.easyRun} sessions ${far ? 'of easy sets' : 'under RPE 6.5'}. Too easy? Raise ${cur} in Settings, or rate a heavier top set.`
          : `${names[lift]}: ${easyAll}, too easy to read; 1RM stays ${cur}.`);
        continue;
      }
      L.lbHits = 0; L.easyRun = 0;
      // The fatigue allowance applies to the rise test only: a late-block decline is still acted on
      // from the raw estimate (fatigue management is the priority), while the smoothed estimate that
      // can raise the max reads late-block sets a little higher.
      const raw = r.est, est = r.est * (L.est == null ? 1 : allow), low = L.est == null ? raw : 0.5 * L.est + 0.5 * raw; // low: the smoothed estimate without the late-block credit, for the drop: a missed first set in Build week 4 used to leave the max alone where the same weight made lowered it
      L.est = L.est == null ? est : 0.5 * L.est + 0.5 * est;
      L.est = Math.min(cur * 1.15, Math.max(cur * 0.7, L.est)); L.estDate = sess.date; L.rated = (L.rated || 0) + 1;
      let next = cur, how = '';
      const countDrop = (at) => {
        const P = state.program; P.calibDrops = (typeof P.calibDrops === 'object' && P.calibDrops) ? P.calibDrops : {};
        // The first week of the program can only be correcting the number he entered: no fatigue has
        // accumulated yet. It does not count as a drop, and the 6% test starts over from the new max.
        // So is the first week of a block restarted after two weeks or more off: the cut was a guess at what the break took.
        if (sess.week === 1 && ((!(sess.mesoCount > 0) && !(sess.blockIdx > 0)) || P.restarted)) { P.fatigueBase = (typeof P.fatigueBase === 'object' && P.fatigueBase) ? P.fatigueBase : {}; P.fatigueBase[lift] = at; }
        else if (L.dropKey !== weekKey) { P.calibDrops[lift] = (P.calibDrops[lift] || 0) + 1; L.dropKey = weekKey; } // counted once a week per lift (the bench is read three times a week: two bad days in a row are one bad week, as a rise is one a week); the max itself still follows every drop
      };
      // Only sets that count toward the estimate can count as a miss (OHP or RDL misses do not gate bench or deadlift).
      const missed = (sess.exercises || []).some(e => e.lift === lift && EX[e.ex] && EX[e.ex].tm && EX[e.ex].mult >= 0.8 && (e.sets || []).some(x => (x.kind === 'work' || x.kind === 'single') && x.done && missedSet(x))); // a set stopped short at RPE 8.5 or below is not a miss (missedSet)
      const start = L.floorRM || L.blockStartRM || cur; // floorRM is set only at block starts, layoffs and maxes set by hand (a deload taken early does not reset it)
      // Without a missed rep it cannot take more than 10% off the best of the last five block starts either: a lifter who never
      // rates under 8 lost 10% in every block, 40% in 22 weeks, with every rep made. Missed reps (or a max set by hand) go
      // further, and past that line it holds nothing. The number typed at setup is no block start: it is a guess to be corrected.
      const best = missed ? 0 : (v => (cur < v * K.blockFloor - 1e-9 ? 0 : v))(Math.max(0, ...(L.starts || [])));
      const floor = Math.min(cur, Math.max(start * (missed ? K.blockFloorMissed : K.blockFloor), best * K.blockFloor)); // calibration alone cannot take more than 10% in a block, and the floor never lifts a max
      const sureDown = r.confHigh >= K.downConfHigh || raw < cur * K.downSure || missed;
      // A light session (a red day's, or one of a week switched to light) lowers no max unless reps were missed: its
      // sets are far from failure by design, and the weekly and block reviews leave it out too.
      if (raw < cur * K.downAt && sureDown && (r.conf >= 1 || low < cur * K.downAt) && (sess.mode !== 'light' || missed)) {
        next = Math.max(r.conf >= 1 ? raw : low, cur * K.downMax, floor);
        how = `today's sets read about ${Math.round(raw)}; heavier sets re-check it`;
      } else if (!crushed && !missed && L.upKey !== weekKey && ((L.est > cur * K.upAt && r.conf >= 1 && r.n >= 2) || (est > cur * K.upFastAt && r.conf >= 1.5 && r.confHigh > 0))) {
        // At most one rise per lift per week, and the fast path needs a set near failure.
        next = Math.max(L.est, est > cur * K.upFastAt ? est : 0); // capRound below holds it to the cap, or to one step when 2.5% of the max is under half a step (a max of 50 lb or less never moved)
        how = `your sets estimate about ${Math.round(Math.max(L.est, est))}`;
      }
      next = how ? Math.max(minMax(state), capRound(next, cur, cur * K.upMax, Math.max(cur * K.downMax, floor))) : cur; // a max typed off the 2.5 grid is not 'changed' by rounding alone
      const held = next === cur && !!how && raw < cur * K.downAt && best * K.blockFloor > cur - 2.5; // the sets read low and only that floor held the max: fatigue all the same, so it counts as a drop does
      if (held) { log.push(`${names[lift]}: rated hard, but no reps were missed; the 1RM holds at ${cur}, 10% under its best recent block. Too heavy? Lower it in Settings.`); countDrop(cur); }
      if (next !== cur) {
        applyTM(state, lift, next); log.push(`${names[lift]} 1RM ${cur} -> ${next} (${how}).`);
        if (next < cur) countDrop(next);
        else L.upKey = weekKey;
      }
    }
    for (const line of settleRatios(state, ratioMoves)) log.push(line);
    return log;
  }

  // ---------- Weekly review: this week's sessions -> next week's set / load adjustments ----------
  // Book rules: easy week -> add a set or two / take a bigger jump (pp.159-160); can't match last
  // week's reps -> MRV passed (pp.126, 338-339); too much fatigue -> light sessions, not unplanned
  // deloads (p.160); recovering easily week after week -> slowly raise sets (p.322).
  function weeklyReview(state, weekSessions, mesoSessions) {
    const P = state.program, block = BLOCKS[P.blockIdx];
    const log = [], flags = Object.assign({ squat: 0, bench: 0, deadlift: 0 }, P.flags || {});
    const D = TUNE.deload;
    const setAdj = Object.assign({ squat: 0, bench: 0, deadlift: 0, acc: 0 }, P.setAdj || {});
    const loadAdj = Object.assign({ squat: 0, bench: 0, deadlift: 0 }, P.loadAdj || {});
    const lastWeek = P.week >= block.weeks;
    // The setting as it stands decides what runs next week; what the week's sessions ran under decides what the week
    // can teach. A week with any session in a deficit is a deficit week (nothing is added on it); only a week run
    // wholly in a surplus gets the surplus's allowances.
    const energy = energyOf(state), ran = weekSessions.filter(s => s && !s.skipped).map(s => s.energy || '');
    const deficitWeek = energy === 'deficit' || ran.includes('deficit'), surplus = energy === 'surplus' && ran.length > 0 && ran.every(e => e === 'surplus');
    // A week reviewed in a deficit marks its block and macro: what a block tolerated then says nothing about the
    // volume it tolerates fed (advanceDay), and holding a max through a cut is not a stall (stallCheck).
    if (deficitWeek) { P.blockDeficit = true; P.macroDeficit = true; }
    const per = { squat: [], bench: [], deadlift: [] };
    const shortWork = { squat: false, bench: false, deadlift: false }; // a barbell exercise of the lift ended with a stop, a cut, a set removed or left undone, or was skipped
    let crushed = 0, reds = 0;
    for (const s of weekSessions) {
      if (!s || s.skipped) continue;
      if (s.readiness && s.readiness.color === 'red') reds++;
      if (s.post && s.post.difficulty === 4) crushed++;
      for (const e of s.exercises) {
        if (!e.lift || e.role === 'accessory' || !EX[e.ex] || EX[e.ex].mult < 0.8) continue; // RDL, OHP and the like do not speak for the lift
        const work = e.sets.filter(x => x.kind === 'work' && x.done);
        const opMiss = e.sets.filter(x => x.kind === 'single' && x.done && missedSet(x)).length; // a missed opener is missed reps too; the fatigue stop then leaves no working set to read
        if (s.mode !== 'light' && (e.autoStopped || e.cut > 0 || e.del > 0 || (s.skippedSlots || []).includes(e.slotKey) || e.sets.some(x => x.kind === 'work' && !x.done))) shortWork[e.lift] = true;
        if (!work.length && !opMiss) continue;
        const missed = work.filter(missedSet).length;
        // The first work set's rating as given, not carried to a lighter weight (firstAt): sets that land on target only because
        // the weight had to come down are a day that was too heavy for the plan, no reason to add a set.
        const first0 = work[0] && !(work[0].rise > 0) && Number.isFinite(work[0].rpe) ? work[0].rpe : e.rpeTarget;
        // Bonus reps raise the RPE by design: compare after taking the extra reps back out. A set
        // stopped short (not a miss) is compared as if the reps it left undone had been done: its RPE
        // plus the reps short, at most 10, so stopping short never reads as easier than planned.
        const deltas = work.filter(x => Number.isFinite(x.rpe) && x.rpeTarget != null && !((x.actualReps != null ? x.actualReps : x.reps) > x.reps + 8) && !(x.manualW && x.actualW != null && x.w > 0 && x.actualW < x.w * 0.97))
          .map(x => { const got = x.actualReps != null ? x.actualReps : x.reps, late = x.rise > 0 && !missedSet(x); // a later set is compared as it is read (freshRpe) against the first set's target: rated like the first set it is on target, not "easier than planned"
            return (late ? freshRpe(x.rpe, x.rise, first0) : x.rpe) + (missedSet(x) ? 0 : Math.max(0, Math.min(10 - x.rpe, x.reps - got))) - Math.min(Math.max(0, got - x.reps), Math.max(x.plus || 0, 2)) - (late ? x.rpeTarget - x.rise : x.rpeTarget); });
        const rpeDelta = deltas.length ? deltas.reduce((a, b) => a + b, 0) / deltas.length : 0;
        const g = EX[e.ex].group === 'push' ? 'push' : EX[e.ex].group === 'legs' ? 'legs' : 'hinge';
        per[e.lift].push({ role: e.role, missed: missed + opMiss, rpeDelta, rated: deltas.length, difficulty: s.post ? s.post.difficulty : 2, soreness: s.soreness ? s.soreness[g] : null, light: s.mode === 'light' });
      }
    }
    const names = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' };
    const calib = state.settings.autoCalibrate !== false; // loads are then handled by per-session calibration
    const cutLines = [], waiting = [], added = []; let accAddAt = -1;
    // A week with no fatigue signal at all: what a surplus needs before it lets a lift climb faster than usual.
    const rated0 = weekSessions.filter(s => s && !s.skipped && s.readiness && s.readiness.score != null);
    const cleanWeek = reds === 0 && !weekSessions.some(s => s && !s.skipped && s.post && s.post.difficulty >= 3) && !Object.values(flags).some(f => f > 0)
      && (!rated0.length || rated0.reduce((a, s) => a + s.readiness.score, 0) / rated0.length >= TUNE.readiness.green);
    for (const lift of ['squat', 'bench', 'deadlift']) {
      const rows = per[lift].filter(r => !r.light);
      if (!rows.length) { log.push(`${names[lift]}: no overload session logged this week, holding.`); continue; }
      const prim = rows.find(r => r.role === 'primary') || rows[0];
      let score = 0, why = [];
      // Week 1 follows a deload: feeling fresh then is the deload working, not spare capacity.
      const freshWeek = P.week === 1;
      if (freshWeek && calib && !P.straight && !prim.missed && prim.rpeDelta >= 0.75) why.push('felt harder; not counted in week 1'); // the max has already answered it, and one week cannot show accumulated fatigue
      else if (prim.missed > 0 || prim.rpeDelta >= 1.5) { score -= 2; why.push(prim.missed ? `missed reps on ${prim.missed} set${prim.missed > 1 ? 's' : ''}` : 'felt much harder than planned'); }
      else if (prim.rpeDelta >= 0.75) { score -= 1; why.push('felt harder than planned'); }
      else if (prim.rpeDelta <= -0.75) { score += freshWeek ? TUNE.review.onTarget : 1; why.push(freshWeek ? 'felt easier, as expected in week 1' : 'felt easier than planned'); } // week 1: worth what "on target" is, no more: at nothing, very sore after easy sets cut a set where the same soreness after on-target sets held
      else if (TUNE.review.onTarget && prim.rated) { score += TUNE.review.onTarget; why.push('main sets on target'); } // hitting the numbers week after week is the signal to add (p.322); sets without an RPE say nothing
      else if (!prim.rated) why.push('no RPEs logged, so no read on effort');
      if (prim.difficulty === 1) { if (!freshWeek) { score += 1; why.push('session rated easy'); } else why.push('session rated easy, as expected in week 1'); }
      else if (prim.difficulty === 3) { score -= 1; why.push('session rated very hard'); }
      else if (prim.difficulty === 4) { score -= 2; why.push('session crushed you'); }
      if (prim.soreness === 1 && score >= 0 && !freshWeek) { score += 1; why.push('recovered by the next session'); }
      else if (prim.soreness === 3) { score -= 1; why.push('still sore at the next session'); }
      else if (prim.soreness === 4) { score -= 2; why.push('very sore at the next session'); }
      if (rows.some(r => r !== prim && r.missed > 0)) { score -= 1; why.push('missed reps on a second lift'); } // blocks an earned set; does not cut on its own

      const cap = capFor(state, lift);
      if (block.test) { log.push(`${names[lift]}: peaking, sets stay as written.`); continue; }
      if (score >= TUNE.review.add && !lastWeek && deficitWeek) {
        // A deficit is for keeping strength and muscle, not for finding how much volume can be recovered from: a good
        // week holds. The earned count is kept (not run) for when the deficit ends.
        log.push(`${names[lift]}: holding (${why.join(', ')}); no sets are added in a deficit.`);
        flags[lift] = 0;
      } else if (score >= TUNE.review.add && !lastWeek && calib && state.lifts[lift].dropKey === `${P.mesoCount || 0}-${P.week}`) {
        // The same sets cannot say the max was too high and that there is room for more work.
        log.push(`${names[lift]}: recovering well, holding (its sets read well under the max this week).`);
        flags[lift] = 0;
      } else if (score >= TUNE.review.add && !lastWeek && (prim.role !== 'primary' || shortWork[lift])) {
        // A set is earned on the lift's own day, done in full: not from the variation day when the main day was light
        // or skipped, and not in a week where one of its barbell exercises was stopped, cut short or left undone.
        log.push(`${names[lift]}: recovering well, holding (${prim.role !== 'primary' ? 'the main-lift day was light or skipped' : 'sets were cut or left undone this week'}).`);
        flags[lift] = 0;
      } else if (score >= TUNE.review.add && !lastWeek) {
        // Count next week's sets honestly; each run of a block may climb one step above what the
        // last run tolerated (the book's slow search for MRV, p.322), never past the phase cap, and
        // never into a session longer than the time budget. When "on target" is the only positive,
        // a set is added at most every second week (add volume slowly after a burnout, p.164).
        const ceil = (P.runCeil && P.runCeil[lift] != null) ? P.runCeil[lift] : 2;
        const soft = why.includes('main sets on target') && !why.includes('session rated easy') && !why.includes('felt easier than planned');
        const next = (a) => weeklySetsWith(state, lift, { setAdj: a, week: P.week + 1 });
        const addedLastWeek = P.lastAddWeek && P.lastAddWeek[lift] === P.week - 1;
        const all = Object.assign({}, setAdj, { [lift]: setAdj[lift] + 1 });
        const underCeil = setAdj[lift] < ceil, underCap = blockMaxSets(state, lift, setAdj[lift] + 1, P.week + 1) <= cap; // every week left in the block, not only the next (C1P3-01)
        let inTime = blockMaxMinutesWith(state, setAdj, all) <= TUNE.sessionCapMin;
        // A main-lift set outranks the accessory set: give the accessory set back if that makes room.
        let accBack = false;
        // The plan itself adds a set to this lift next week (Build week 3): the earned one waits a week. In a
        // surplus a clean week may let it land with the plan's step after all (decided below, once every lift is read).
        const stepping = !!TUNE.review.stagger && next(setAdj[lift]) > weeklySetsWith(state, lift, { setAdj: setAdj[lift], week: P.week });
        if (!inTime && !stepping && setAdj.acc > 0 && underCeil && underCap && !(soft && addedLastWeek)) { const noAcc = Object.assign({}, all, { acc: setAdj.acc - 1 }); if (blockMaxMinutesWith(state, setAdj, noAcc) <= TUNE.sessionCapMin) { inTime = true; accBack = true; } }
        const canAdd = underCeil && underCap && inTime && !(soft && addedLastWeek) && !stepping;
        if (canAdd) {
          const rec = { lift, why: why.join(', '), prevAdd: (P.lastAddWeek || {})[lift], accAt: -1, at: -1 };
          if (accBack) { setAdj.acc -= 1; rec.accAt = log.length; log.push(`Accessories: -1 set each to make room for the ${names[lift].toLowerCase()} set.`); }
          // Said as the count that next week's sessions hold: one step from a cut gives a set back on each of the
          // lift's barbell exercises, and at the dial's floor of two sets per exercise it gives none yet.
          const wasN = next(setAdj[lift]), nowN = next(setAdj[lift] + 1);
          setAdj[lift] += 1; P.lastAddWeek = Object.assign({}, P.lastAddWeek || {}, { [lift]: P.week }); rec.at = log.length; added.push(rec);
          const thisN = weeklySetsWith(state, lift, { setAdj: setAdj[lift] - 1, week: P.week });
          log.push(nowN - wasN === 1 && nowN <= thisN ? `${names[lift]}: +1 set next week, on top of the plan: ${nowN}, not ${wasN} (${rec.why}).` // the plan itself has fewer sets next week (Strength week 3)
            : nowN - wasN === 1 ? `${names[lift]}: +1 set next week (${rec.why}).`
            : nowN > wasN ? `${names[lift]}: ${wasN} -> ${nowN} sets next week (${rec.why}; the set that was cut comes back on each ${lift} exercise).`
            : `${names[lift]}: recovering well; sets stay at ${nowN} a week for now (each exercise is at its floor of two).`);
        }
        else if (stepping && underCeil && underCap && inTime && !(soft && addedLastWeek)) { waiting.push({ lift, at: log.length, score, why: why.join(', ') }); log.push(`${names[lift]}: recovering well, holding (${P.easeBack > 0 ? 'the second lifts get a set back next week' : 'the plan adds a set of its own next week'}, so none goes on top${P.week + 1 < block.weeks ? '; next week\'s review can add one' : ''}).`); }
        else if (soft && addedLastWeek) log.push(`${names[lift]}: on target; a set was added last week, so holding to let it settle.`);
        else if (score >= 3 && !calib && loadAdj[lift] < 0.05) { loadAdj[lift] += 0.025; log.push(`${names[lift]}: no room for another set, so a bigger jump next week (+2.5%).`); }
        else log.push(`${names[lift]}: recovering well, holding (${!inTime ? `the required work would pass ${TUNE.sessionCapMin} minutes` : !underCap ? 'at the weekly set cap' : 'at this block\'s set ceiling'}).`);
        flags[lift] = 0;
      } else if (score <= -2) {
        const big = score <= -4;
        cutLines.push({ at: log.length, lift, was: weeklySetsWith(state, lift, { setAdj: setAdj[lift], week: P.week + 1 }), why: why.join(', '), pct: calib ? '' : big ? ' and -5%' : ' and -2.5%' });
        setAdj[lift] = Math.max(-2, (energy === 'deficit' ? Math.min(0, setAdj[lift]) : setAdj[lift]) - 1); if (!calib) loadAdj[lift] = Math.max(-0.10, loadAdj[lift] - (big ? 0.05 : 0.025)); flags[lift] += 1;
        log.push(''); // written below, once next week's dial is known
      } else {
        if (score >= 1) flags[lift] = Math.max(0, flags[lift] - 1);
        log.push(`${names[lift]}: holding (${why.length ? why.join(', ') : 'on target'}).`);
      }
    }
    // A surplus, after a clean week with no lift flagged: a set that waited only for the plan's own step-up may land
    // with it, best week first, while next week's barbell sets (the plan's step and every set earned this week
    // together) stay within surplusRise of this week's, and the longest day stays inside the time budget.
    if (surplus && TUNE.energy.surplusWithStep && cleanWeek && waiting.length && !Object.values(flags).some(f => f > 0)) {
      const L3 = ['squat', 'bench', 'deadlift'], was = Object.assign({ squat: 0, bench: 0, deadlift: 0 }, P.setAdj || {});
      const total = (adj, week) => L3.reduce((n, l) => n + weeklySetsWith(state, l, { setAdj: adj[l], week }), 0);
      const limit = total(was, P.week) * (1 + TUNE.energy.surplusRise) + 1e-9;
      for (const c of waiting.slice().sort((a, b) => b.score - a.score)) {
        const tryAdj = Object.assign({}, setAdj, { [c.lift]: setAdj[c.lift] + 1 });
        if (total(tryAdj, P.week + 1) > limit || blockMaxMinutesWith(state, setAdj, tryAdj) > TUNE.sessionCapMin) continue;
        added.push({ lift: c.lift, why: c.why, prevAdd: (P.lastAddWeek || {})[c.lift], accAt: -1, at: c.at });
        setAdj[c.lift] += 1; P.lastAddWeek = Object.assign({}, P.lastAddWeek || {}, { [c.lift]: P.week });
        const wasN = weeklySetsWith(state, c.lift, { setAdj: setAdj[c.lift] - 1, week: P.week + 1 }), nowN = weeklySetsWith(state, c.lift, { setAdj: setAdj[c.lift], week: P.week + 1 });
        log[c.at] = `${names[c.lift]}: ${nowN - wasN === 1 ? '+1 set' : `${wasN} -> ${nowN} sets`} next week (${c.why}; in a surplus, after a clean week, it need not wait for the plan's own step).`;
      }
    }
    const anyFlag = Object.values(flags).some(f => f > 0);
    const trained = weekSessions.some(s => s && !s.skipped && s.mode !== 'light');
    if ((block.id === 'build' || (surplus && cleanWeek && TUNE.energy.surplusAccStrength && block.id === 'strength')) && trained && !anyFlag && crushed === 0 && !lastWeek && P.week > 1 && setAdj.acc < 1 && !deficitWeek) { // not from week 1's review: it follows a deload, and the written sets already step from 2 to 3 into week 2
      // Accessories are decided after the lifts, against the set counts the lifts just earned, and a
      // lift that later needs the time takes the accessory set back (above).
      if (blockMaxMinutesWith(state, setAdj, Object.assign({}, setAdj, { acc: setAdj.acc + 1 })) <= TUNE.sessionCapMin) { setAdj.acc += 1; accAddAt = log.length; log.push('Accessories: +1 set each next week.'); }
      else log.push(`Accessories: holding (the required work would pass ${TUNE.sessionCapMin} minutes).`);
    }
    if (anyFlag && setAdj.acc > 0 && energy !== 'deficit') { setAdj.acc -= 1; log.push('Accessories: -1 set each to free up recovery.'); } // in a deficit the earned set is not being run: nothing to free, and the count is kept

    const flaggedLifts = Object.keys(flags).filter(l => flags[l] >= 2);
    // For the stall rule, now and not only at the block's end: a deload taken early answers the flags and leaves one, and the
    // lift then counted as never flagged twice.
    for (const l of flaggedLifts) state.lifts[l].macroWasFlagged = true;
    // Block-level signals: chronic under-recovery hides under the weekly triggers when light
    // sessions and calibration keep absorbing it.
    // Only overload sessions since the last inserted deload count toward the chronic window.
    const since = P.chronicSince || 0;
    const meso = (mesoSessions || weekSessions).filter(s => s && !s.skipped && !s.isDeload && !s.isRest && (s.ts || 0) > since);
    const redsBlock = meso.filter(s => s.readiness && s.readiness.color === 'red').length;
    const lightsBlock = meso.filter(s => s.mode === 'light' && !s.forcedLight).length; // days forced light by the two-red rule are one bad week, not chronic fatigue
    const scored = weekSessions.filter(s => s && !s.skipped && s.readiness && s.readiness.score != null);
    const readinessAvg = scored.length ? scored.reduce((a, s) => a + s.readiness.score, 0) / scored.length : null;
    // The lifter's own readiness baseline: a rolling mean of the last 12 check-ins outside week 1
    // (week 1 follows a deload and would anchor the baseline to the rebound).
    P.readinessHist = Array.isArray(P.readinessHist) ? P.readinessHist : [];
    if (P.week >= 2) { for (const s of scored) P.readinessHist.push(s.readiness.score); P.readinessHist = P.readinessHist.slice(-12); }
    P.readinessBase = P.readinessHist.length >= 4 ? P.readinessHist.reduce((a, b) => a + b, 0) / P.readinessHist.length : null;
    const drops = (typeof P.calibDrops === 'object' && P.calibDrops) ? P.calibDrops : {};
    const names2 = { squat: 'squat', bench: 'bench', deadlift: 'deadlift' };
    const droppedLift = Object.keys(drops).find(l => drops[l] >= D.calibDropsLift);
    const sunkLift = ['squat', 'bench', 'deadlift'].find(l => { const b = (P.fatigueBase && P.fatigueBase[l]) || state.lifts[l].blockStartRM; return b > 0 && state.lifts[l].oneRM < b * (1 - D.calibDropPct); });
    const reasons = [], chronic = [];
    if (flaggedLifts.length >= D.flaggedLifts) reasons.push('two lifts flagged twice');
    if (reds >= D.redsWeek) reasons.push('two red check-ins this week');
    if (crushed >= D.crushedWeek) reasons.push('two crushing sessions');
    if (P.week >= D.chronicFromWeek) { // chronic signals need more than one week of evidence
      if (redsBlock >= D.redsBlock) chronic.push(`${redsBlock} red check-ins this block`);
      if (lightsBlock >= D.lightsBlock) chronic.push(`${lightsBlock} light sessions this block`);
      if (droppedLift) chronic.push(`${names2[droppedLift]} read well under its max in two weeks of this block`);
      else if (sunkLift) chronic.push(`${names2[sunkLift]} max down ${Math.round(D.calibDropPct * 100)}% this block`);
    }
    // Readiness trend: under readinessAbs for two weeks running, or one week under readinessVeryLow.
    // readinessVeryLow 48 (was 40, audit 17 C1P2-D01): in simulation it cut a fragile lifter's mean fatigue by about
    // 0.4-0.5 points and over-line days by a fifth at equal strength gain; a lifter who recovers never reaches it.
    // It suggests a deload and can move the dial, but on its own it never lowers the Training Max.
    let readinessOnly = false; // the average is quoted rounded down: 49.7 is under the line of 50, so it must not read "50" (audit 17, C1P10-01)
    // The level under readinessAbs is what counts; a drop against the lifter's own baseline only
    // changes how the reason is worded, since readinessLow sits below readinessAbs.
    const lowRel = readinessAvg != null && scored.length >= 3 && P.readinessBase != null && readinessAvg < D.readinessLow && readinessAvg < P.readinessBase - D.readinessDrop;
    const lowAbs = readinessAvg != null && scored.length >= 3 && readinessAvg < D.readinessAbs;
    if (lowRel || lowAbs) P.readinessLowWeeks = (P.readinessLowWeeks || 0) + 1; else if (scored.length >= 3) P.readinessLowWeeks = 0; // a week with too few check-ins to read leaves the count: two skipped days are no recovery
    if (P.week >= D.chronicFromWeek && ((P.readinessLowWeeks >= D.readinessWeeks) || (readinessAvg != null && scored.length >= 3 && readinessAvg < D.readinessVeryLow))) { readinessOnly = chronic.length === 0; chronic.push(P.readinessBase != null && lowRel ? `readiness ${Math.floor(readinessAvg)} against your usual ${Math.round(P.readinessBase)}` : `readiness has sat at ${Math.floor(readinessAvg)} for ${Math.max(1, P.readinessLowWeeks)} week${P.readinessLowWeeks > 1 ? 's' : ''}`); }
    const all = reasons.concat(chronic);
    // A review that asks for a deload, or reads a chronic signal, adds nothing: "+1 set" beside "take the deload now"
    // was two answers to one week. The sets it had just added come back off, and it says why.
    if (all.length) {
      for (const a of added) {
        setAdj[a.lift] -= 1; if (a.accAt >= 0) { setAdj.acc += 1; log[a.accAt] = null; }
        P.lastAddWeek = Object.assign({}, P.lastAddWeek || {}); if (a.prevAdd == null) delete P.lastAddWeek[a.lift]; else P.lastAddWeek[a.lift] = a.prevAdd;
        log[a.at] = `${names[a.lift]}: holding (${a.why}; no set is added in a week that shows this much fatigue).`;
      }
      if (accAddAt >= 0) { setAdj.acc -= 1; log[accAddAt] = null; }
    }
    const suggestDeload = !lastWeek && all.length > 0;
    // Chronic signals mean the volume itself is above what this lifter recovers from: turn the dial
    // down for the blocks ahead, not just this week. At most one step per block, and not for a
    // single signal in the planned-overreach week. A readiness-only signal (two straight weeks in
    // the yellow zone, which starts under 50: all "OK" with slightly sore legs scores 53 and is a
    // normal day) moves it too; in simulation that is what keeps a fragile lifter's fatigue down.
    let volumeDial = P.volumeDial || 0, tmPct = state.settings.tmPct;
    if (chronic.length && (!readinessOnly || D.readinessMovesDial) && (P.dialMovesBlock || 0) < D.dialStepsPerBlock && (!lastWeek || chronic.length >= 2)) {
      P.macroDialDown = true;
      // The block's one step is used only when something can move: at the dial's floor a readiness-only week moves nothing, and used
      // to take the Training Max step from the real signal a week later.
      if (volumeDial > TUNE.dial.min || !readinessOnly) P.dialMovesBlock = (P.dialMovesBlock || 0) + 1;
      if (volumeDial > TUNE.dial.min) { const was = barbellSetsAtDial(state, volumeDial, setAdj); volumeDial -= 1; const now = barbellSetsAtDial(state, volumeDial, setAdj); log.push(lastWeek ? `Volume dial ${volumeDial > 0 ? '+' : ''}${volumeDial} from the next block, ${volumeDial < 0 ? 'until a clean Build block earns it back' : 'raise it by hand when you want it back'}.` : now === was ? `Volume dial ${volumeDial > 0 ? '+' : ''}${volumeDial}: the barbell sets are already at two per exercise, so a set comes off each accessory, ${volumeDial < 0 ? 'until a clean Build block earns it back' : 'raise it by hand when you want it back'}.` : `Volume dial ${volumeDial > 0 ? '+' : ''}${volumeDial}: ${was} -> ${now} barbell sets in next week's plan, ${volumeDial < 0 ? 'until a clean Build block earns it back' : 'raise it by hand when you want it back'}.`); }
      else if (tmPct > 0.85 && !readinessOnly) { tmPct = Math.round((tmPct - 0.025) * 1000) / 1000; log.push(`Volume is at its floor, so the Training Max drops to ${Math.round(tmPct * 1000) / 10}% of 1RM.`); }
    }
    for (const c of cutLines) {
      const now = weeklySetsWith(state, c.lift, { setAdj: setAdj[c.lift], week: P.week + 1, volumeDial });
      log[c.at] = lastWeek ? `${names[c.lift]}: flagged (${c.why}); next week is the deload.` // that week's count does not follow from this cut
        : now === c.was ? `${names[c.lift]}: already at the fewest sets${c.pct} (${c.why}).`
        : `${names[c.lift]}: ${c.was} -> ${now} sets next week${c.pct} (${c.why}).`;
    }
    if (all.length) P.blockClean = false;
    if (suggestDeload) log.push(`Fatigue is stacking up (${all.join(', ')}). Take the deload week now.`);
    return { setAdj, loadAdj, flags, log: log.filter(l => l != null), suggestDeload, reasons: all, volumeDial, tmPct };
  }

  function weeklySets(state, lift) { return weeklySetsWith(state, lift, null); }
  // All barbell working sets of next week at a given dial (for the log; the dial step is larger than "one set").
  function barbellSetsAtDial(state, dial, setAdj) {
    const P = JSON.parse(JSON.stringify(state.program)); P.volumeDial = dial; P.setAdj = Object.assign({}, setAdj); P.week = Math.min(P.week + 1, BLOCKS[P.blockIdx].weeks); P.special = null;
    const probe = Object.assign({}, state, { program: P });
    let n = 0;
    for (let d = 0; d < DAYS.length; d++) { P.dayIdx = d; P.easeBack = easeLeft(state.program, P.week, d); for (const e of buildSession(probe, 'full').exercises) if (e.lift) n += e.sets.filter(x => x.kind === 'work').length; }
    return n;
  }
  // Longest session left in this block (next week to its last accumulation week) that a change of
  // set counts from baseAdj to newAdj lengthens, in minutes of required work (optional slots are
  // left out: they are the lifter's choice, not the plan's). 0 when no session gets longer.
  function blockMaxMinutesWith(state, baseAdj, newAdj, fromWeek) {
    const P0 = state.program, block = BLOCKS[P0.blockIdx];
    const base = JSON.parse(JSON.stringify(P0)), P = JSON.parse(JSON.stringify(P0));
    base.setAdj = Object.assign({}, baseAdj); P.setAdj = Object.assign({}, newAdj); base.special = null; P.special = null; base.easeBack = 0; P.easeBack = 0;
    const probeBase = Object.assign({}, state, { program: base }), probe = Object.assign({}, state, { program: P });
    let m = 0;
    for (let w = fromWeek != null ? fromWeek : Math.min(P0.week + 1, block.weeks); w <= block.weeks; w++) {
      base.week = w; P.week = w;
      for (let d = 0; d < DAYS.length; d++) {
        base.dayIdx = d; P.dayIdx = d;
        const before = estimateMinutes(buildSession(probeBase, 'full'), true), after = estimateMinutes(buildSession(probe, 'full'), true);
        if (after > before) m = Math.max(m, after);
      }
    }
    return m;
  }

  // Longest session of the week (minutes) under a hypothetical adjustment: the time budget gate.
  // Longest session, in minutes, among the days that the hypothetical change actually lengthens
  // (a set added to the deadlift must not be blocked by a long bench day).
  // Count a week's working sets for a lift pattern, optionally under a hypothetical set adjustment
  // and week. Works on a copy of the program so nothing is left modified, whatever happens.
  function weeklySetsWith(state, lift, hypo) {
    const P0 = state.program;
    const P = JSON.parse(JSON.stringify(P0));
    if (hypo) {
      if (hypo.setAdj != null) P.setAdj = Object.assign({}, P.setAdj, { [lift]: hypo.setAdj });
      if (hypo.week != null) P.week = Math.min(hypo.week, BLOCKS[P.blockIdx].weeks);
      if (hypo.volumeDial != null) P.volumeDial = hypo.volumeDial;
      if (hypo.noSpecial) P.special = null;
    }
    const probe = Object.assign({}, state, { program: P });
    let n = 0;
    for (let d = 0; d < DAYS.length; d++) {
      P.dayIdx = d; P.easeBack = easeLeft(P0, P.week, d); // the second lifts may still be waiting for their set after a deficit
      const s = buildSession(probe, hypo && hypo.modeAhead && d >= P0.dayIdx ? hypo.modeAhead : 'full'); // modeAhead: how the days still to come this week will run (for display)
      for (const e of s.exercises) if (e.lift === lift && EX[e.ex].mult >= 0.8) n += e.sets.filter(x => x.kind === 'work').length;
    }
    return n;
  }

  // The most weekly sets a lift reaches, from a week to the block's last accumulation week, at a set
  // adjustment. The written sets step up through a block (Build week 3), so a count that fits next
  // week can still pass the phase ceiling later: an earned set and a block's starting count are both
  // held to the ceiling over the whole block (the deadlift reached 11 against 10 in Build B).
  function blockMaxSets(state, lift, adj, fromWeek) {
    const weeks = BLOCKS[state.program.blockIdx].weeks; let m = 0;
    for (let w = Math.min(fromWeek, weeks); w <= weeks; w++) m = Math.max(m, weeklySetsWith(state, lift, { setAdj: adj, week: w, noSpecial: true }));
    return m;
  }

  // ---------- End-of-meso: Training Max update ----------
  // Rep PRs (reps + RPE on the indicator sets) estimate the 1RM between tests (p.86); the test
  // week sets it directly.
  function mesoReview(state, mesoSessions, isTestBlock) {
    const log = [], upd = {};
    const names = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' };
    if (state.settings.autoCalibrate !== false && !isTestBlock) {
      const read = ['squat', 'bench', 'deadlift'].some(k => (state.lifts[k].rated || 0) > (state.lifts[k].ratedAtBlockStart || 0)); // a block with no RPE on any set was not read at all
      log.push(`${read ? 'Maxes calibrate every session, so no reset' : 'No set had an RPE this block, so the maxes were not read and stay'}: squat ${state.lifts.squat.oneRM}, bench ${state.lifts.bench.oneRM}, deadlift ${state.lifts.deadlift.oneRM}.`);
      return { oneRM: upd, log };
    }
    for (const lift of ['squat', 'bench', 'deadlift']) {
      let best = 0, clean = true, anyData = false, means = [], failW = Infinity, topW = 0, topMade = 0, topEasy = 0;
      for (const s of mesoSessions) {
        // A light session is left out, except in the test week: its singles are built the same in
        // every mode (buildSession), so a test logged as light is still the test.
        if (s && s.skipped && !s.isDeload && !s.isRest && DAYS[s.dayIdx] && DAYS[s.dayIdx].slots.some(q => q.role === 'primary' && q.tm === lift)) clean = false; // a skipped main-lift day is planned reps not done
        if (!s || s.skipped || s.isDeload || s.isRest || (s.mode === 'light' && !(isTestBlock && s.isTest))) continue;
        const reads = [];
        for (const e of s.exercises) {
          if (e.lift !== lift || !EX[e.ex] || EX[e.ex].mult !== 1 || e.role !== 'primary') continue; // an exercise id this version does not know is not read (it used to throw)
          if (e.cut > 0 || e.del > 0 || (e.sets || []).some(x => x.kind === 'work' && !x.done)) clean = false; // a set cut or left undone is a planned rep not done (guide: Training Max)
          for (const x of e.sets || []) {
            if (!x.done || x.kind === 'warm') continue;
            anyData = true;
            const reps = x.actualReps != null ? x.actualReps : x.reps;
            if (reps < x.reps) clean = false;
            const w = x.actualW != null ? x.actualW : x.w;
            if (isTestBlock && x.kind !== 'test') continue; // Peak sets and back-offs were read by calibration; the test is the singles
            if (isTestBlock && reps === 0 && w > 0) { failW = Math.min(failW, w); continue; } // a single that did not go up: the max is under it
            if (isTestBlock && reps >= 1 && w > topMade) topMade = w;
            const rpe = x.rpe != null ? x.rpe : null;
            if (isTestBlock && rpe != null && rpe < 7 && reps >= 1 && w > topEasy) topEasy = w;
            if (rpe == null || rpe < 7 || rpe > 10 || !(reps > 0) || reps > MAX_EVIDENCE_REPS || !(w > 0)) continue;
            const first0 = firstRating(e, (e.sets || []).find(y => y.kind === 'work' && y.done), w, reps);
            const read = e1rm(w, reps, x.kind === 'work' && x.rise > 0 && !missedSet(x) ? Math.max(4, freshRpe(rpe, x.rise, first0)) : rpe); // a later set is read with its expected rise allowed for, as calibration reads it
            if (!isTestBlock) reads.push(read);
            else if (w > topW || (w === topW && read > best)) { topW = w; best = read; } // the heaviest rated single: the best of several noisy readings runs high
          }
        }
        if (reads.length) means.push(reads.reduce((a, b) => a + b, 0) / reads.length);
      }
      // A block's estimate is the mean of its sessions' means. It was the single best reading of dozens (2026-12-23): in
      // simulation, calibration off, that and the bump below walked an honest lifter's maxes 7 to 12% over the truth in three macros.
      if (!isTestBlock && means.length) best = means.reduce((a, b) => a + b, 0) / means.length;
      if (!anyData) { log.push(`${names[lift]}: no data this block, 1RM held.`); continue; }
      const cur = state.lifts[lift].oneRM;
      const flagged = (state.program.flags || {})[lift] >= 2;
      const capUp = isTestBlock ? 1.12 : 1.05;
      let next = cur, how = '', bounds = null;
      const missCap = isTestBlock && failW < Infinity && failW > topMade && (best >= failW || (best === 0 && failW * 0.975 < cur)); // a failed lift is never evidence for a higher max
      if (missCap) best = Math.max(topMade, failW * 0.975); // a miss caps the estimate just under the missed weight, never under a weight he made
      const fromMiss = missCap && failW * 0.975 > topMade; // the number is then the miss's, not a single's
      if (isTestBlock && best > 0) best = Math.max(best, topMade);
      else if (isTestBlock && topMade > cur) best = topMade; // singles with no RPE prove a floor: they can raise the max, not lower it
      if (isTestBlock && topEasy > topW && best < cur && failW === Infinity) best = cur; // a heavier single felt easy: a lighter line cannot lower the max
      if (isTestBlock && best > 0) { next = Math.min(cur * capUp, Math.max(cur * 0.95, best)); bounds = [cur * capUp, cur * 0.95]; how = next >= cur ? (fromMiss ? (best > cur * capUp ? 'capped at +12%, under the single that did not go up' : 'just under the single that did not go up') : 'from your test single') : fromMiss ? (best < cur * 0.95 ? 'a missed test single, at most 5% down' : 'a missed test single') : 'test came in under the old max'; } // the reason names the miss only when the miss set the number
      else if (flagged && !(isTestBlock && state.settings.autoCalibrate !== false)) { next = cur * 0.975; how = 'flagged twice, easing off'; } // a calibration-off rule: with calibration on, the Peak weeks' flags already lowered the max. Ahead of the rise: the best single reading of a block that ended flagged twice is no reason to add weight
      else if (best >= cur * 1.01) { next = Math.min(best, cur * capUp); bounds = [cur * capUp, cur]; how = 'estimated from your logged sets'; }
      else if (clean && !flagged && !isTestBlock && !(best > 0 && best < cur * TUNE.calibrate.bumpAt)) { next = cur + (lift === 'bench' ? 2.5 : 5); how = 'clean block, small bump'; } // not when the block's own sets read under the max
      // The test's 12% up and 5% down (and the calibration-off 5% rise) hold through rounding, as in
      // calibrate: +12% on 365 is 408.8, so 407.5, not 410; -5% on 385 is 365.75, so 367.5, not 365.
      next = how ? Math.max(minMax(state), bounds ? capRound(next, cur, bounds[0], bounds[1]) : roundTo(next, 2.5)) : cur;
      if (isTestBlock && failW < Infinity && failW > topMade && next > cur && next >= failW) { next = Math.max(cur, floorTo(failW - 1e-6, 2.5)); how = 'just under the single that did not go up'; } // a rise never reaches a single that did not go up (rounding a reading just under the miss would land on it, and the one-step rise puts a max under 50 lb on it)
      // A test single you made (ticked, at least one rep, at any RPE or none) is a floor for the new max,
      // even past the 12% cap, and rounding never takes the max under it: it is then exactly that weight,
      // on the 2.5 lb grid or not. The caps still govern everything above it.
      if (isTestBlock && how && next < topMade) { next = topMade; if (next > cur) how = 'from your test single'; } // a rise is then the made single's; a drop it only softened keeps its own reason
      if (next !== cur) { upd[lift] = next; log.push(`${names[lift]} 1RM ${cur} -> ${next} (${how}).`); }
      else log.push(`${names[lift]} 1RM held at ${cur}.`);
    }
    return { oneRM: upd, log };
  }

  function minMax(state) { const b = state.settings.barWeight; return b > 0 ? b : 45; } // a 1RM under the empty bar is not a max
  function applyTM(state, lift, oneRM) {
    state.lifts[lift].oneRM = oneRM;
    state.lifts[lift].tm = roundTo(oneRM * state.settings.tmPct, 2.5);
    if (state.lifts[lift].blockStartRM == null) state.lifts[lift].blockStartRM = oneRM;
    if (state.lifts[lift].floorRM == null) state.lifts[lift].floorRM = oneRM;
    if (state.lifts[lift].beganRM == null) state.lifts[lift].beganRM = oneRM; // the max as this block began, for Program's "since this block began": blockStartRM moves whenever a replay starts anew (an early deload, any max set by hand)
    if (state.lifts[lift].ratedAtBlockStart == null && !(state.lifts[lift].rated > 0)) state.lifts[lift].ratedAtBlockStart = 0; // the first block's replay starts from no rated sessions, not from however many it has re-read
  }
  // The point a block replay (recalibrateBlock in the app) starts from: the maxes as they stand, and the
  // calibration's running counts cleared, so that re-reading the sessions after it lands exactly where
  // live calibration did. Two easy sessions in a row and one rise a week then count inside one window,
  // never across a block start, a deload taken early, a layoff restart or a max set by hand.
  function markReplayBase(state) {
    for (const k of ['squat', 'bench', 'deadlift']) { const L = state.lifts[k]; L.blockStartRM = L.oneRM; L.estAtBlockStart = L.est == null ? null : L.est; L.ratedAtBlockStart = L.rated || 0; L.upKey = null; L.dropKey = null; L.lbHits = 0; L.lbKey = null; L.easyRun = 0; L.easyKey = null; }
    for (const k of Object.keys(state.ratio || {})) state.ratio[k].base = state.ratio[k].f;
  }

  // ---------- Program position ----------
  function totalWeeks(block) { return block.weeks + (block.deload || block.test ? 1 : 0); }
  // Advance along the macro. Returns the next block index and sets the variant set; at the end of
  // the macro an easy week is queued (one week, two after a rough macro) before it starts again.
  function nextBlockIdx(state) {
    const P = state.program;
    if (P.nextBlockOverride != null) {
      const i = P.nextBlockOverride; P.nextBlockOverride = null;
      if (BLOCKS[i]) { // the block just run, chosen again, takes its other variation set (variations rotate once per block)
        P.variantSet = (i === P.blockIdx && P.variantSet === 'A' && BLOCKS[i].variationB) ? 'B' : 'A';
        const mp = MACRO.findIndex(m => m.block === BLOCKS[i].id && m.variant === P.variantSet); if (mp >= 0) P.macroPos = mp; return i; }
    }
    let pos = (Number.isInteger(P.macroPos) ? P.macroPos : -1) + 1;
    const endMacro = () => { const rough = (P.macroRough || 0) >= 2 || (P.stallRest || 0) >= 2; P.special = { type: 'rest', weeksLeft: rough ? 2 : 1, resumeDayIdx: 0, macroEnd: true }; P.macroRough = 0; P.stallRest = 0; };
    if (pos >= MACRO.length) { pos = 0; endMacro(); }
    if (MACRO[pos].block === 'peak' && state.settings.includePeak === false) { pos = 0; endMacro(); }
    P.macroPos = pos; P.variantSet = MACRO[pos].variant;
    return blockIndex(MACRO[pos].block);
  }
  // Returns {weekDone, mesoDone} so the app can run reviews.
  function advanceDay(state) {
    const P = clampProgram(state), block = BLOCKS[P.blockIdx];
    const res = { weekDone: false, mesoDone: false, restDone: false, dialUp: false };
    P.deloadOffer = null; // a deload begun (or a day of it skipped) is the answer
    if (P.easeBack > 0 && !P.special) P.easeBack -= 1; // one day of the pass back from a deficit is done (or skipped)
    P.dayIdx += 1;
    if (P.dayIdx < DAYS.length) return res;
    P.dayIdx = 0; res.weekDone = true;
    if (P.special && (P.special.type === 'rest' || P.special.type === 'deload')) {
      P.special.weeksLeft = (P.special.weeksLeft > 0 ? P.special.weeksLeft : 1) - 1;
      if (P.special.weeksLeft <= 0) { const back = P.special.resumeDayIdx; P.special = null; res.restDone = true; if (back > 0 && back < DAYS.length) P.dayIdx = back; }
      return res;
    }
    P.week += 1; P.layoffPct = 0;
    if (P.week === block.weeks + 1) P.deloadOffer = deloadOffer(state);
    if (P.week > totalWeeks(block)) endBlock(state, res);
    return res;
  }
  // The deload a recovered lifter may skip. The deloads come by the calendar, five light weeks in nineteen without the
  // Peak, whether or not there is fatigue to clear; a suggested deload is the same rule the other way round. Asked once,
  // as a block's last training week ends, and only on evidence from the lifts and the check-ins alike (TUNE.fresh).
  // Two deloads can go: the one between the two runs of a block (Build A to B, Strength A to B; the second run keeps its own, so at most eight training weeks pass without a light one),
  // and the one right before the easy week that ends a macro, which clears the same fatigue. Returns { to, ready } or null.
  function deloadOffer(state) {
    const P = state.program, S = state.settings, block = BLOCKS[P.blockIdx], T = TUNE.fresh, L3 = ['squat', 'bench', 'deadlift'];
    if (!block.deload || P.special || P.nextBlockOverride != null || S.autoCalibrate === false) return null; // with calibration off no max speaks for the lifts
    const next = MACRO[(P.macroPos || 0) + 1], last = !next || (next.block === 'peak' && S.includePeak === false);
    if (!last && (P.variantSet !== 'A' || next.block !== block.id)) return null;
    if (energyOf(state) === 'deficit' || P.blockDeficit || P.blockClean === false || (P.volumeDial || 0) < 0 || (P.cleanRun || 0) < T.cleanRun || L3.some(k => (P.flags || {})[k] > 0)) return null;
    const ran = (state.sessions || []).filter(s => s && !s.skipped && s.mesoCount === P.mesoCount && s.blockIdx === P.blockIdx && !s.isDeload && !s.isRest && (s.ts || 0) > (P.blockSince || 0));
    if (ran.some(s => s.mode === 'light' || (s.readiness && s.readiness.color === 'red'))) return null;
    const late = ran.filter(s => s.week >= block.weeks - 1), scores = late.filter(s => s.readiness && s.readiness.score != null).map(s => s.readiness.score);
    if (late.some(s => s.post && s.post.difficulty >= 3) || scores.length < T.checkins) return null;
    const ready = scores.reduce((a, b) => a + b, 0) / scores.length, held = L3.map(k => state.lifts[k].oneRM / (state.lifts[k].beganRM || state.lifts[k].oneRM));
    if (ready < T.ready || held.reduce((a, b) => a + b, 0) / 3 < T.held || Math.min(...held) < T.worst) return null;
    return { to: last ? 'easy' : 'next', ready: Math.floor(ready) };
  }
  // The offer taken: the block ends now, exactly as its deload's last day would end it. null when there is nothing to skip.
  function skipDeload(state) {
    const P = clampProgram(state), block = BLOCKS[P.blockIdx];
    if (!P.deloadOffer || P.special || P.week !== block.weeks + 1 || P.dayIdx !== 0 || !deloadOffer(state)) return null; // asked again: the next block, the Peak or the Eating setting may have changed since the offer
    const res = { weekDone: false, mesoDone: false, restDone: false, dialUp: false };
    P.deloadOffer = null; P.week = totalWeeks(block) + 1; endBlock(state, res);
    if (!P.special) P.straight = true; // this block's week 1 follows training, not a deload (weeklyReview)
    return res;
  }
  // A block is over: what it taught, the dial, the stall check at a macro's end, and the next block's start.
  function endBlock(state, res) {
    const P = state.program, block = BLOCKS[P.blockIdx];
    res.mesoDone = true;
    for (const k of ['squat', 'bench', 'deadlift']) if (((P.flags || {})[k] || 0) >= 2) state.lifts[k].macroWasFlagged = true;
    // The volume search, one step per run (p.322): a run that stayed clean and reached its
    // ceiling raises what the next run of this block starts from; a lift flagged twice lowers it.
    state.learned = state.learned || {};
    const prev = state.learned[block.id] || {};
    const l = {};
    for (const k of ['squat', 'bench', 'deadlift']) {
      const end = (P.setAdj || {})[k] || 0, flagged = ((P.flags || {})[k] || 0) >= 2, ceil = (P.runCeil || {})[k];
      const was = prev[k] || 0;
      l[k] = flagged ? Math.max(-1, Math.min(was, end) - 1) : (ceil != null && end >= ceil && P.blockClean !== false) ? Math.min(3, was + 1) : was;
    }
    // A block with a week reviewed in a deficit teaches nothing either way: the sets it held or lost there are
    // not what it tolerates fed, so the next run starts from what the last fed run learned.
    const fedBlock = !P.blockDeficit;
    if (!fedBlock) for (const k of ['squat', 'bench', 'deadlift']) l[k] = prev[k] || 0;
    if (!block.test && fedBlock) state.learned[block.id] = l; // the Peak block never learns or inherits set counts
    if (P.blockClean === false) P.macroRough = (P.macroRough || 0) + 1;
    // Only a block that was trained proves its volume is tolerated: with more than a day a week skipped it gives back no
    // set, no Training Max step, and counts toward no skipped deload. (A Build block skipped from end to end used to.)
    const skippedDays = (state.sessions || []).filter(s => s && s.skipped && s.mesoCount === P.mesoCount && s.blockIdx === P.blockIdx && !s.isDeload && !s.isRest && (s.ts || 0) > (P.blockSince || 0)).length, proven = fedBlock && skippedDays <= block.weeks;
    P.cleanRun = P.blockClean === false ? 0 : Math.min(9, (P.cleanRun || 0) + (proven && !block.test ? 1 : 0)); // clean blocks in a row (deloadOffer); a deficit's fewer sets or a Peak prove nothing either way
    // The dial is two-way: any clean block recovers a step below zero; stepping above zero needs a
    // clean block that was already adding sets on every lift.
    const dial = P.volumeDial || 0, chosen = state.settings.tmPctChosen;
    // The high-volume Build block is where the dial was lost, so only a clean Build earns it back
    // (a low-volume Strength block is clean for a fragile lifter almost every time). A Training
    // Max that was lowered at the dial's floor comes back first, one step per clean block.
    if (proven && P.blockClean !== false && !block.test && chosen && state.settings.tmPct < chosen - 1e-9) { // a clean block at a deficit's fewer sets proves nothing about the full plan: the Training Max and the dial wait for a fed one
      state.settings.tmPct = Math.min(chosen, Math.round((state.settings.tmPct + 0.025) * 1000) / 1000); res.tmUp = state.settings.tmPct;
      for (const k of ['squat', 'bench', 'deadlift']) applyTM(state, k, state.lifts[k].oneRM);
    } else if (proven && P.blockClean !== false && !block.test && dial < TUNE.dial.autoMax && (dial < 0 ? block.id === 'build' : ['squat', 'bench', 'deadlift'].every(k => l[k] >= 2))) {
      P.volumeDial = dial + 1; res.dialUp = true;
      if (dial >= 0) { for (const k of ['squat', 'bench', 'deadlift']) l[k] = Math.max(-1, l[k] - 1); state.learned[block.id] = l; }
    }
    // End of a macro: the silent stall check (same phase to same phase, one change per lift).
    const endingMacro = (P.macroPos || 0) >= MACRO.length - 1 || (MACRO[(P.macroPos || 0) + 1] && MACRO[(P.macroPos || 0) + 1].block === 'peak' && state.settings.includePeak === false);
    if (endingMacro && (P.mesoCount || 0) - (P.stallMeso != null ? P.stallMeso : -99) >= 3) { P.stallMeso = P.mesoCount || 0; res.stall = stallCheck(state); if (res.stall && res.stall.restWeeks) P.stallRest = res.stall.restWeeks; }
    if (endingMacro) P.macroDeficit = false;
    P.blockClean = true; P.dialMovesBlock = 0; P.lastAddWeek = {}; P.readinessLowWeeks = 0; P.blockDeficit = false; P.restarted = false; P.straight = false;
    P.week = 1; P.blockIdx = nextBlockIdx(state); P.mesoCount = (P.mesoCount || 0) + 1;
    for (const k of ['squat', 'bench', 'deadlift']) { const L = state.lifts[k]; if (L.oneRM < Math.max(0, ...(L.starts || [])) * TUNE.calibrate.blockFloor - 1e-9) L.starts = []; /* missed reps took it past the line: the record starts again here, or one missed rep would switch the guard off for good */ L.starts = (L.starts || []).slice(-4).concat(L.oneRM); L.floorRM = L.oneRM; L.beganRM = L.oneRM; } // starts: the maxes the last blocks began with, this one last
    markReplayBase(state);
    const nb = BLOCKS[P.blockIdx], start = nb.test ? {} : ((state.learned[nb.id]) || {});
    P.setAdj = { squat: start.squat || 0, bench: start.bench || 0, deadlift: start.deadlift || 0, acc: 0 };
    // Checked as a fed week runs them: a deficit does not run earned sets, so its own sessions would let any count
    // through, and the deficit ending mid-block would then run them past the ceiling or the time budget.
    const fed = fedView(state);
    if (!nb.test) for (const k of ['squat', 'bench', 'deadlift']) while (P.setAdj[k] > 0 && blockMaxSets(fed, k, P.setAdj[k], 1) > capFor(fed, k)) P.setAdj[k] -= 1; // a remembered count never starts a block past its phase ceiling
    const zero = { squat: 0, bench: 0, deadlift: 0, acc: 0 };
    for (let guard = 0; guard < 9 && blockMaxMinutesWith(fed, zero, P.setAdj, 1) > TUNE.sessionCapMin; guard++) { const k = ['squat', 'bench', 'deadlift'].filter(x => P.setAdj[x] > 0).sort((a, b) => P.setAdj[b] - P.setAdj[a])[0]; if (!k) break; P.setAdj[k] -= 1; }
    if (!nb.test) for (const k of ['squat', 'bench', 'deadlift']) if (P.setAdj[k]) {
      const written = weeklySetsWith(state, k, { setAdj: 0, week: 1, noSpecial: true }), now = weeklySetsWith(state, k, { setAdj: P.setAdj[k], week: 1, noSpecial: true });
      if (now !== written) (res.setLines = res.setLines || []).push(`${k[0].toUpperCase() + k.slice(1)}: starts ${nb.name} at ${now} sets a week, not ${written} (from how the last run went).`); // after a macro an easy week comes first, so "this block" would point at the wrong week
    }
    P.runCeil = {}; for (const k of ['squat', 'bench', 'deadlift']) P.runCeil[k] = nb.test ? 0 : Math.min(3, (start[k] || 0) + 1);
    P.loadAdj = { squat: 0, bench: 0, deadlift: 0 }; P.flags = { squat: 0, bench: 0, deadlift: 0 }; P.calibDrops = {}; P.fatigueBase = {}; P.chronicSince = 0; P.blockSince = 0; P.layoffPct = 0;
  }
  // Stall rule, run at the end of each macro. One macro under 1% is inside the noise of the reading
  // (it fires on about half of macros at normal progress), so it takes two in a row. Then a lift never
  // flagged twice needs more stimulus (its Build run starts one set higher, if a session has room and
  // the dial did not step down this macro); one flagged needs less (a set fewer and a 2-week easy block).
  function buildHasRoom(state, k) {
    const P = JSON.parse(JSON.stringify(state.program)); P.blockIdx = blockIndex('build'); P.special = null;
    const probe = Object.assign(fedView(state), { program: P }), zero = { squat: 0, bench: 0, deadlift: 0, acc: 0 };
    const cur = Object.assign({}, zero, (state.learned || {}).build || {}), want = Object.assign({}, cur, { [k]: (cur[k] || 0) + 1 });
    for (const v of ['A', 'B']) { P.variantSet = v; if (blockMaxMinutesWith(probe, zero, want, 1) > TUNE.sessionCapMin) return false; }
    return true;
  }
  function stallCheck(state) {
    const out = { lines: [], restWeeks: 0 };
    const names = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' };
    state.learned = state.learned || {};
    for (const k of ['squat', 'bench', 'deadlift']) {
      const L = state.lifts[k], est = L.est != null ? L.est : L.oneRM;
      const prev = L.macroEst, rated = (L.rated || 0) - (L.macroRated || 0);
      L.macroEst = est; L.macroRated = L.rated || 0;
      if (prev == null || !(prev > 0)) continue;
      if (state.program.macroDeficit) { L.stallRun = 0; continue; } // a macro with weeks in a deficit: holding a max there is the aim, not a stall, and neither more sets nor fewer would answer it
      if (rated < 4) { L.stallRun = 0; continue; } // too few sessions with an RPE to call it a stall (sets without RPEs never move the estimate)
      const gain = est / prev - 1;
      if (gain >= 0.01) { L.stallRun = 0; continue; }
      L.stallRun = (L.stallRun || 0) + 1;
      if (L.stallRun < 2) continue;
      L.stallRun = 0;
      const flagged = !!L.macroWasFlagged;
      if (flagged) {
        let less = false; for (const b of ['build', 'strength']) { const l = state.learned[b] = state.learned[b] || {}, was = l[k] || 0; l[k] = Math.max(-1, was - 1); if (l[k] < was) less = true; }
        out.restWeeks = 2;
        out.lines.push(`${names[k]} did not move for two macros and was flagged: ${less ? 'one set fewer per exercise next macro' : 'its sets are at their fewest already'}, two easy weeks first.`);
      } else if (state.program.macroDialDown) {
        continue; // recovery was already the limiter this macro: no more stimulus
      } else if (!buildHasRoom(state, k)) {
        out.lines.push(`${names[k]} did not move for two macros (${Math.round(prev)} to ${Math.round(est)}), but the session budget has no room for another set.`);
      } else {
        state.learned.build = state.learned.build || {};
        state.learned.build[k] = Math.min(3, (state.learned.build[k] || 0) + 1);
        out.lines.push(`${names[k]} did not move for two macros (${Math.round(prev)} to ${Math.round(est)}): its Build runs start one set higher.`);
      }
    }
    for (const k of ['squat', 'bench', 'deadlift']) state.lifts[k].macroWasFlagged = false;
    state.program.macroDialDown = false; state.program.macroDeficit = false;
    return out.lines.length ? out : null;
  }
  // Layoff: coming back after a gap. 7-13 days: repeat the current week 5% lighter with earned sets
  // cleared. 14-20: restart the block at week 1, maxes 2.5% lower, first week 2.5% lighter. 21-41:
  // restart the block (from Peak, the last Strength block) at week 1, maxes 5% lower, first week 5%
  // lighter. 42+: restart the macro at Build week 1 with maxes 10% lower. Returns the log lines.
  function layoffCut(days) { return days >= 42 ? 0.10 : days >= 21 ? 0.05 : days >= 14 ? 0.025 : 0; }
  // prior: the cut already taken for this same gap, when a tougher tier is accepted later.
  function layoffAdjust(state, days, prior) {
    const P = clampProgram(state), lines = [], had = prior > 0 && prior < 1 ? prior : 0;
    if (!(days >= 7)) return lines;
    const was = position(state); // before anything below changes the week
    P.deloadOffer = null; P.straight = false; P.chronicSince = Date.now(); P.blockSince = P.chronicSince; P.calibBaseTs = Date.now(); P.calibDrops = {}; P.fatigueBase = {}; P.readinessLowWeeks = 0; // blockSince: where the block-end review starts reading; an early deload or an easy week moves the fatigue window only
    for (const k of Object.keys(state.acc || {})) if (state.acc[k]) delete state.acc[k].goal; // after a week or more off the accessories start again from the bottom of their range
    const cut = (whole) => { const f = whole > had ? 1 - (1 - whole) / (1 - had) : 0; for (const k of ['squat', 'bench', 'deadlift']) if (state.lifts[k].oneRM > 0) { const v = Math.max(minMax(state), roundTo(state.lifts[k].oneRM * (1 - f), 2.5)); applyTM(state, k, v); state.lifts[k].blockStartRM = v; state.lifts[k].floorRM = v; state.lifts[k].beganRM = v; state.lifts[k].starts = []; state.lifts[k].est = null; } };
    P.pendingDeload = false; P.lightRestOfWeek = false; P.pushOn = false;
    if (!(days < 14 && (was.isDeload || was.rest))) P.special = null; // a short gap inside a light week keeps that week
    if (days < 14 && (was.isDeload || was.rest)) { lines.push(`${days} days off: this light week already covers it, so it runs as planned.`); }
    else if (days < 14 && was.isTest) { P.week = Math.max(1, BLOCKS[P.blockIdx].weeks); P.dayIdx = 0; P.layoffPct = -0.05; lines.push(`${days} days off before a test: one more heavy week first, 5% lighter, then the test.`); }
    else if (days < 14) {
      // The time off answers the flags, as a deload taken early does: a lift flagged twice had the week back ask for the deload again.
      for (const k of ['squat', 'bench', 'deadlift']) { P.setAdj[k] = Math.min(0, P.setAdj[k] || 0); P.flags[k] = Math.min(1, P.flags[k] || 0); }
      P.setAdj.acc = Math.min(0, P.setAdj.acc || 0); const midWeek = P.dayIdx > 0; P.dayIdx = 0; P.layoffPct = -0.05; if (P.easeBack > 0) P.easeBack = easeLength(P); // the week starts again, and so does the second lifts' wait
      lines.push(`${days} days off: ${midWeek ? 'this week starts again' : 'the coming week runs'} 5% lighter with earned sets cleared.`);
    } else if (days < 21) {
      P.week = 1; P.dayIdx = 0; P.setAdj = { squat: 0, bench: 0, deadlift: 0, acc: 0 }; P.flags = { squat: 0, bench: 0, deadlift: 0 }; P.layoffPct = -0.025; cut(0.025);
      lines.push(`${days} days off: the block restarts at week 1, maxes 2.5% lower and the first week 2.5% lighter.`);
    } else if (days < 42) {
      if (BLOCKS[P.blockIdx].test) { P.blockIdx = blockIndex('strength'); P.macroPos = MACRO.map(m => m.block).lastIndexOf('strength'); P.variantSet = MACRO[P.macroPos].variant; } // a test two weeks after a long break is too soon
      P.week = 1; P.dayIdx = 0; P.setAdj = { squat: 0, bench: 0, deadlift: 0, acc: 0 }; P.flags = { squat: 0, bench: 0, deadlift: 0 }; P.layoffPct = -0.05; cut(0.05);
      lines.push(`${days} days off: the ${BLOCKS[P.blockIdx].name} block restarts at week 1, maxes 5% lower and the first week 5% lighter.`);
    } else {
      P.week = 1; P.dayIdx = 0; P.macroPos = 0; P.variantSet = 'A'; P.blockIdx = blockIndex('build'); P.setAdj = { squat: 0, bench: 0, deadlift: 0, acc: 0 }; P.flags = { squat: 0, bench: 0, deadlift: 0 }; P.layoffPct = 0; P.macroRough = 0; P.stallRest = 0; cut(0.10); // a new macro: the abandoned one's rough blocks and stall break do not carry over
      lines.push(`${days} days off: starting again from Build week 1 with maxes 10% lower (sets this easy read them back slowly: raise them by hand if the weights feel light).`);
    }
    if (days >= 14) {
      const b = BLOCKS[P.blockIdx], start = b.test ? {} : ((state.learned || {})[b.id] || {});
      P.runCeil = {}; for (const k of ['squat', 'bench', 'deadlift']) { P.runCeil[k] = b.test ? 0 : Math.min(3, (start[k] || 0) + 1); P.setAdj[k] = Math.min(0, start[k] || 0); state.lifts[k].macroEst = null; state.lifts[k].stallRun = 0; } // a restart drops the earned sets, never a remembered cut
      P.loadAdj = { squat: 0, bench: 0, deadlift: 0 }; // as at any block start (calibration off: an earned jump would cancel the lighter first week)
      P.blockClean = true; P.dialMovesBlock = 0; P.lastAddWeek = {}; P.blockDeficit = false; P.easeBack = 0; P.restarted = true; // the block starts again: weeks run in a deficit before the break no longer mark it
    }
    markReplayBase(state);
    return lines;
  }
  // Named tuning presets for simulation sweeps (and nothing else).
  function applyTune(name) {
    const presets = {
      strictDeload: { deload: { redsBlock: 3, lightsBlock: 3, calibDropsLift: 2, readinessLow: 50 } },
      laxDeload: { deload: { redsBlock: 99, lightsBlock: 99, calibDropsLift: 99, calibDropPct: 9, readinessLow: 0, readinessAbs: 0, readinessVeryLow: 0 } }, // the readiness signal is the level under readinessAbs / readinessVeryLow now: readinessLow alone no longer switched it off
      gentleCorrection: { correction: { firstSetWeight: 0.35, firstSetHardWeight: 0.35, floor: 0.88 } },
      fullCorrection: { correction: { firstSetWeight: 1.0 } },
      noStop: { correction: { stopOver: 99 } },
      readyStrict: { readiness: { green: 65, yellow: 45 } },
      readyLax: { readiness: { green: 55, yellow: 30 } },
      noTrim: { trim: { load: 1 } },
      dialFree: { deload: { dialStepsPerBlock: 9 } },
      absOff: { deload: { readinessAbs: 0 } },
      abs45: { deload: { readinessAbs: 45 } },
      abs55: { deload: { readinessAbs: 55 } },
      abs50dial: { deload: { readinessAbs: 50, readinessMovesDial: true } },
      abs55dial: { deload: { readinessAbs: 55, readinessMovesDial: true } },
      abs50w1: { deload: { readinessAbs: 50, readinessWeeks: 1 } },
      readyMovesDial: { deload: { readinessMovesDial: true } },
      readyOld: { deload: { readinessLow: 55, readinessWeeks: 1 } },
      readyBoth: { deload: { readinessLow: 55, readinessWeeks: 1, readinessMovesDial: true, dialStepsPerBlock: 9 } },
      dropEasy: { calibrate: { downConfHigh: 0 } },
      noOnTarget: { review: { onTarget: 0 } },
      allowanceBoth: { calibrate: { allowance: 0 } },
    };
    const p = presets[name]; if (!p) return false;
    for (const k of Object.keys(p)) Object.assign(TUNE[k], p[k]);
    return true;
  }
  function startDeloadNow(state) {
    const P = clampProgram(state), block = BLOCKS[P.blockIdx];
    if (P.special) return false; // already in an easy or deload week
    P.pendingDeload = false; P.lightRestOfWeek = false; P.pushOn = false;
    if (block.deload) {
      if (P.week > block.weeks) return false; // already in the block's own deload
      P.blockClean = false; // a block that needed its deload early was not clean: it earns no step for the next run, the dial or the Training Max
      if (P.week === block.weeks) { P.week = block.weeks + 1; P.dayIdx = 0; P.chronicSince = Date.now(); P.calibBaseTs = Date.now(); P.calibDrops = {}; P.fatigueBase = {}; P.readinessLowWeeks = 0; markReplayBase(state); return true; } // one week left: deload, overreach, deload would be the result, so the planned deload comes now
      // Insert a deload week now; the block resumes at the same week afterwards (an unplanned
      // deload should cost a week, not the rest of the block). The chronic-fatigue window restarts.
      P.straight = false; P.special = { type: 'deload', weeksLeft: 1, resumeDayIdx: P.dayIdx > 0 ? P.dayIdx : 0 }; P.dayIdx = 0;
      for (const k of ['squat', 'bench', 'deadlift']) P.flags[k] = Math.min(1, (P.flags && P.flags[k]) || 0); // the deload answers the flags: a lift flagged twice resumes with one, so the same weeks cannot ask for a second deload
      P.chronicSince = Date.now(); P.calibBaseTs = Date.now(); P.calibDrops = {}; P.fatigueBase = {}; P.readinessLowWeeks = 0; // the replay starts here, from the maxes as they are now
      markReplayBase(state);
    }
    else startActiveRest(state, 1); // the Peak block has no deload week; an easy week stands in (never the test week)
    return true;
  }
  // An easy week inserted mid-week resumes the interrupted week at the same day afterwards.
  function startActiveRest(state, weeks) {
    const P = clampProgram(state);
    if (P.special) return false; // already in an easy or deload week
    P.pendingDeload = false; P.lightRestOfWeek = false; P.pushOn = false;
    P.deloadOffer = null; P.straight = false; P.special = { type: 'rest', weeksLeft: weeks > 0 ? Math.min(4, Math.round(weeks)) : 1, resumeDayIdx: P.dayIdx > 0 ? P.dayIdx : 0 };
    P.dayIdx = 0;
    // An easy week clears fatigue as an early deload does, so the days before it cannot ask for a deload after it: the
    // same fresh start of the fatigue window as startDeloadNow. Not in a test week (no review reads fatigue after it), nor before
    // this block has a session (an easy week chosen at setup: past sessions can still be logged). The block stays clean.
    if (!(BLOCKS[P.blockIdx].test && P.week > BLOCKS[P.blockIdx].weeks) && (state.sessions || []).some(s => s && !s.skipped && s.mesoCount === P.mesoCount && s.blockIdx === P.blockIdx)) {
      for (const k of ['squat', 'bench', 'deadlift']) P.flags[k] = Math.min(1, (P.flags && P.flags[k]) || 0);
      P.chronicSince = Date.now(); P.calibBaseTs = Date.now(); P.calibDrops = {}; P.fatigueBase = {}; P.readinessLowWeeks = 0;
      markReplayBase(state);
    }
    return true;
  }
  function positionLabel(state) {
    const { block, rest, isDeload, isTest, inserted } = position(state), P = state.program;
    const label = rest ? `${P.special.weeksLeft} wk left` : inserted ? `Deload, then week ${P.week}` : isDeload ? 'Deload' : isTest ? 'Test week' : `Week ${P.week} of ${block.weeks}`;
    return { block: rest ? { id: 'rest', name: 'Easy week' } : block, week: P.week, weeks: totalWeeks(block), isDeload, isTest, isRest: rest, inserted, day: DAYS[P.dayIdx], label };
  }

  // Double progression for self-loaded exercises.
  function accessoryProgress(state, exItem) {
    if (!exItem || exItem.load === 'bw' || !exItem.repRange) return null;
    const done = exItem.sets.filter(x => x.done);
    if (!done.length) return null;
    const ws = done.map(x => x.w).filter(v => v != null && v > 0);
    if (!ws.length) return null;
    const freq = {}; ws.forEach(v => { freq[v] = (freq[v] || 0) + 1; });
    const w = Number(Object.keys(freq).sort((a, b) => freq[b] - freq[a] || Number(b) - Number(a))[0]);
    const prev = exItem.prevW, confirmed = done.some(x => x.okW === w) || exItem.prevSuspect === w; // you kept it at the check, or it came up twice
    if (prev > 0 && !confirmed && Math.abs(w - prev) > 20 && (w > prev * 2 || w < prev / 2)) return { weight: prev, msg: 'kept', suspect: w };
    const bottom = exItem.repRange[0];
    const reps = done.filter(x => x.w === w).map(x => (x.actualReps != null ? x.actualReps : x.reps)); // only the sets at the weight progressed: a heavier set falling short says nothing about it
    const inc = exItem.load === 'db' ? (state.settings.dbIncrement > 0 ? state.settings.dbIncrement : 5) : 5;
    const top = Math.max(exItem.repRange[1], accTop(w, inc, bottom)); // for the weight lifted: a first weight, or one typed over the plan's, may ask for more reps than the range on the plan
    const planned = exItem.sets.filter(x => x.kind !== 'warm').length + (exItem.cut || 0) + (exItem.del || 0); // a set left undone, cut or removed is a set not made at the top
    const all = done.filter(x => x.kind !== 'warm').length >= planned, least = Math.min(...reps);
    if (all && reps.every(r => r >= top)) return { weight: w + inc, msg: `+${inc}`, goal: bottom };
    // One step down, at the reps that are as hard there as these were here, less two: fresh sets, not a repeat of a miss.
    // Three or more reps short is a wrong weight, not a bad day: straight to the one that is as hard at the bottom of the range.
    if (least < bottom) { const nw = Math.max(inc, bottom - least >= 3 ? Math.min(w - inc, floorTo(w * (1 + least / 30) / (1 + bottom / 30), inc)) : w - inc); return { weight: nw, msg: `-${Math.max(inc, w - nw)}`, goal: nw < w ? Math.max(bottom, Math.min(accTop(nw, inc, bottom) - 1, Math.floor(30 * (w / nw * (1 + least / 30) - 1) + 1e-9) - 2)) : bottom }; }
    // Next time's reps, from the weakest set: one more when every set was done as planned with something left; the same
    // when a set was rated 9, was left undone or was not lifted at this weight; one fewer after a set short of its plan or rated 9.5 or more.
    const at = done.filter(x => x.kind !== 'warm' && x.w === w), rpe = Math.max(0, ...at.map(x => (Number.isFinite(x.rpe) ? x.rpe : 0)));
    const short = at.some(x => (x.actualReps != null ? x.actualReps : x.reps) < x.reps), T = TUNE.accessory;
    const step = short || rpe >= T.easeAt ? -1 : rpe >= T.holdAt || !all || at.length < planned ? 0 : 1;
    return { weight: w, msg: 'hold', goal: Math.max(bottom, Math.min(top, least + step)) };
  }

  // Cardio is the lifter's own addition, logged by hand (no session plans or asks for it since 2026-12-15). Rough
  // kcal for easy BikeErg work; book guideline: keep extra cardio under ~1,500 kcal/week, low impact, and judge it
  // by whether the lifts keep improving (pp.351-353).
  function cardioKcal(minutes, watts) {
    const w = watts || 110; // an easy, conversational pace for most people
    return Math.round(minutes * w * 0.0143 * 4.2); // ~ W x 0.06 kcal/min at ~24% efficiency
  }

  function defaultState() {
    return {
      version: 1,
      settings: { units: 'lb', barWeight: 45, plates: [45, 35, 25, 10, 5, 2.5], increment: 5, dbIncrement: 5, tmPct: 0.9, deadliftStyle: 'conventional', squatStyle: 'lowbar', cardioWatts: 110, warmupSets: true, autoCalibrate: true, notify: false, days: ['Mon', 'Tue', 'Thu', 'Fri'], restPrimary: 180, restSecondary: 120, restAccessory: 90, age: null, includePeak: false, name: '', energy: '', energySince: null },
      lifts: { squat: { oneRM: 0, tm: 0 }, bench: { oneRM: 0, tm: 0 }, deadlift: { oneRM: 0, tm: 0 } },
      acc: {},
      program: { blockIdx: 0, week: 1, dayIdx: 0, mesoCount: 0, macroPos: 0, variantSet: 'A', setAdj: { squat: 0, bench: 0, deadlift: 0, acc: 0 }, runCeil: { squat: 1, bench: 1, deadlift: 1 }, loadAdj: { squat: 0, bench: 0, deadlift: 0 }, flags: { squat: 0, bench: 0, deadlift: 0 }, swaps: {}, special: null, nextBlockOverride: null, pendingDeload: false, lightRestOfWeek: false, startedAt: null, volumeDial: 0, blockClean: true, readinessBase: null, calibDrops: {}, fatigueBase: {}, chronicSince: 0, macroRough: 0, cleanRun: 0, deloadOffer: null, straight: false, restarted: false },
      learned: {},
      ratio: {},
      current: null,
      sessions: [],
      log: [],
      setupDone: false,
    };
  }

  root.Engine = { RM, pctForRTF, rtfForPct, e1rm, expectedRIR, plannedRPE, roundTo, floorTo, loadStep, barRound, loadRound, correctedLoad, openerWarm, plateLoad, EX, SWAPS, BLOCKS, MACRO, REST, TEST, CAPS, ACC_CAP, DAYS, MODES,
    readinessScore, sorenessFromGroups, buildSession, warmups, exerciseName, swapOptions, missedSet, liftCorrection, sessionEstimate, calibrate, fatigueAllowance, weeklyReview, weeklySets, mesoReview, applyTM, advanceDay, deloadOffer, skipDeload, startDeloadNow, startActiveRest,
    positionLabel, position, totalWeeks, accessoryProgress, accTop, cardioKcal, defaultState, estimateMinutes, minutesLeft, weeklySetsWith, clampProgram, MAX_EVIDENCE_REPS, TUNE, applyTune, CAPS_BY_BLOCK, capFor, layoffAdjust, layoffCut, stallCheck, markReplayBase, energyOf, setEnergy, setRise, freshRpe, firstAt, ratioOf, multOf, learnRatios, settleRatios, seedRatios, resetRatiosToBase };
})(typeof window !== 'undefined' ? window : globalThis);
