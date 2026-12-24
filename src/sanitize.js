/* ReadySet state sanitizer. Every state object that comes from outside the running page
   (localStorage, a pasted or chosen backup, the artifact store) passes through here before
   use. It rebuilds a fresh state from a whitelist of fields, coerces every value to its type and
   range, and drops anything unknown, so a corrupted or tampered backup can neither crash the page
   nor inject markup, and no prototype keys ever reach the live state. */
(function (root) {
  'use strict';
  const E = root.Engine;
  const LIFTS = ['squat', 'bench', 'deadlift'];
  const SLOT_KEYS = Object.keys(E.SWAPS);
  const BLOCK_IDS = E.BLOCKS.map(b => b.id).concat('rest');
  const own = (o, k) => o != null && typeof o === 'object' && Object.prototype.hasOwnProperty.call(o, k);
  const get = (o, k) => (own(o, k) ? o[k] : undefined);
  const isObj = (o) => o != null && typeof o === 'object' && !Array.isArray(o);
  function num(v, min, max, def) { const n = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; if (typeof n !== 'number' || !Number.isFinite(n)) return def; return Math.min(max, Math.max(min, n)); }
  function int(v, min, max, def) { const n = num(v, min, max, def); return n == null ? n : Math.round(n); }
  function bool(v) { return v === true; }
  function str(v, max, def) { if (typeof v !== 'string') return def == null ? '' : def; return v.length > max ? v.slice(0, max) : v; }
  function oneOf(v, list, def) { return list.includes(v) ? v : def; }
  function dateStr(v, def) { return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : def; }
  function idStr(v, def) { return typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v) && v !== '__proto__' ? v : def; } // ids key objects in app.js (ui.histOpen, made without a prototype); "__proto__" stays refused, as writing it on any ordinary object is a trap
  function numOrNull(v, min, max) { const n = num(v, min, max, null); return n; }

  function sanitizeSet(x) {
    if (!isObj(x)) return null;
    const kind = oneOf(get(x, 'kind'), ['warm', 'work', 'backoff', 'test', 'single'], 'work');
    const reps = int(get(x, 'reps'), 0, 50, 5);
    const out = {
      w: numOrNull(get(x, 'w'), 0, 2000), reps, pct: numOrNull(get(x, 'pct'), 0, 2), kind,
      ind: bool(get(x, 'ind')), plus: int(get(x, 'plus'), 0, 5, 0), rpeTarget: numOrNull(get(x, 'rpeTarget'), 1, 10), open: bool(get(x, 'open')),
      done: bool(get(x, 'done')), actualW: numOrNull(get(x, 'actualW'), 0, 2000), actualReps: numOrNull(get(x, 'actualReps'), 0, 50) == null ? null : int(get(x, 'actualReps'), 0, 50, null),
      rpe: numOrNull(get(x, 'rpe'), 4, 10), manualW: bool(get(x, 'manualW')), doneAt: numOrNull(get(x, 'doneAt'), 0, 4e12),
      carriedFrom: int(get(x, 'carriedFrom'), 0, 39, null),
      timerSrc: bool(get(x, 'timerSrc')), autoReps: bool(get(x, 'autoReps')), autoW: bool(get(x, 'autoW')),
      okW: numOrNull(get(x, 'okW'), 0, 2000), okR: numOrNull(get(x, 'okR'), 0, 50),
    };
    const rise = numOrNull(get(x, 'rise'), 0, 5); if (rise > 0 && kind === 'work') out.rise = Math.round(rise * 100) / 100; // the set-to-set rise this set's rating is read against (engine: TUNE.sustain)
    return out;
  }
  // A session, open or logged, keeps the name of what was lifted then (low-bar, sumo...: a style change applies from the next session), but only one of the
  // catalog's own names for that exercise: never free text.
  function knownName(exId, name) {
    if (typeof name !== 'string') return null;
    for (const sq of ['lowbar', 'highbar']) for (const dl of ['conventional', 'sumo']) if (E.exerciseName({ settings: { squatStyle: sq, deadliftStyle: dl } }, exId) === name) return name;
    return null;
  }
  function sanitizeExercise(e, state) {
    if (!isObj(e)) return null;
    const exId = get(e, 'ex');
    if (!own(E.EX, exId)) return null;
    const ex = E.EX[exId];
    const slotKey = oneOf(get(e, 'slotKey'), SLOT_KEYS, null);
    if (!slotKey) return null;
    const sets = (Array.isArray(get(e, 'sets')) ? get(e, 'sets') : []).slice(0, 40).map(sanitizeSet).filter(Boolean);
    const role = oneOf(get(e, 'role'), ['primary', 'secondary', 'accessory'], 'accessory');
    const lift = oneOf(get(e, 'lift'), LIFTS, null);
    const rr = get(e, 'repRange'), rrLo = Array.isArray(rr) ? int(rr[0], 1, 50, 10) : 0; // the lift is the catalog's own for that exercise; a rep range never runs backwards
    const out = {
      slotKey, ex: exId, name: knownName(exId, get(e, 'name')) || E.exerciseName(state, exId), role, lift: ex.tm && lift ? ex.tm : null, load: ex.load, optional: bool(get(e, 'optional')), cue: ex.cue || null, sets,
      rest: int(get(e, 'rest'), 15, 900, 90), pctTM: numOrNull(get(e, 'pctTM'), 0, 2), rpeTarget: numOrNull(get(e, 'rpeTarget'), 1, 10), plannedW: numOrNull(get(e, 'plannedW'), 0, 2000),
      target: numOrNull(get(e, 'target'), 0, 2000), est: numOrNull(get(e, 'est'), 0, 3000), hitFloor: bool(get(e, 'hitFloor')), cut: int(get(e, 'cut'), 0, 20, 0), autoCut: int(get(e, 'autoCut'), 0, 20, 0), del: int(get(e, 'del'), 0, 20, 0),
      repRange: Array.isArray(rr) && rr.length === 2 ? [rrLo, Math.max(rrLo, int(rr[1], 1, 50, 13))] : null,
      needsWeight: bool(get(e, 'needsWeight')), startHint: ex.startHint || null, adjNote: str(get(e, 'adjNote'), 240, null) || null, note: str(get(e, 'note'), 240, null) || null,
      autoStopped: bool(get(e, 'autoStopped')), overruled: bool(get(e, 'overruled')), fold: oneOf(get(e, 'fold'), ['open', 'closed'], undefined),
    };
    // The multiplier a variation was planned and read with, when the lifter's own ratio moved it off the catalog's.
    const R = E.TUNE.ratio, m = ex.tm ? numOrNull(get(e, 'mult'), ex.mult * R.min, ex.mult * R.max) : null;
    if (m != null && Math.abs(m - ex.mult) > 1e-6 && !String(exId).startsWith('comp_')) out.mult = Math.round(m * 10000) / 10000;
    return out;
  }
  // The check-in's answers stay with the session (History and the artifact store read them).
  function sanitizeReadiness(r) {
    const out = { score: int(get(r, 'score'), 0, 100, 50), color: oneOf(get(r, 'color'), ['green', 'yellow', 'red'], 'yellow') };
    const a = get(r, 'answers');
    if (isObj(a)) {
      const g = get(a, 'groups');
      out.answers = { sleep: int(get(a, 'sleep'), 1, 5, 3), energy: int(get(a, 'energy'), 1, 5, 3), motivation: int(get(a, 'motivation'), 1, 5, 3) };
      if (isObj(g)) out.answers.groups = { legs: int(get(g, 'legs'), 0, 4, 0), push: int(get(g, 'push'), 0, 4, 0), hinge: int(get(g, 'hinge'), 0, 4, 0) };
    }
    return out;
  }
  function sanitizeSession(s, state) {
    if (!isObj(s)) return null;
    const id = idStr(get(s, 'id'), null); if (!id) return null;
    const blockIdx = int(get(s, 'blockIdx'), 0, E.BLOCKS.length - 1, 0), dayIdx = int(get(s, 'dayIdx'), 0, E.DAYS.length - 1, 0);
    const blockId = oneOf(get(s, 'block'), BLOCK_IDS, E.BLOCKS[blockIdx].id);
    const r = get(s, 'readiness'), p = get(s, 'post'), c = get(s, 'cardio'), so = get(s, 'soreness');
    const out = {
      id, ts: num(get(s, 'ts'), 0, 4e12, 0), date: dateStr(get(s, 'date'), '2000-01-01'), skipped: bool(get(s, 'skipped')),
      mesoCount: int(get(s, 'mesoCount'), 0, 10000, 0), blockIdx, dayIdx, week: int(get(s, 'week'), 1, 12, 1),
      block: blockId, blockName: blockId === 'rest' ? 'Easy week' : E.BLOCKS[blockIdx].name, dayId: E.DAYS[dayIdx].id, dayName: E.DAYS[dayIdx].name,
      mode: oneOf(get(s, 'mode'), Object.keys(E.MODES), 'full'), isDeload: bool(get(s, 'isDeload')), isTest: bool(get(s, 'isTest')), isRest: bool(get(s, 'isRest')) || blockId === 'rest',
      readiness: isObj(r) ? sanitizeReadiness(r) : null,
      post: isObj(p) ? { difficulty: int(get(p, 'difficulty'), 0, 4, 0) } : null,
      cardio: isObj(c) ? { min: int(get(c, 'min'), 0, 600, 0), watts: numOrNull(get(c, 'watts'), 0, 2000), kcal: int(get(c, 'kcal'), 0, 10000, 0) } : null,
      durationMin: int(get(s, 'durationMin'), 0, 600, 0), notes: str(get(s, 'notes'), 1000), calibrated: bool(get(s, 'calibrated')), savedAt: numOrNull(get(s, 'savedAt'), 0, 4e12),
      skippedSlots: (Array.isArray(get(s, 'skippedSlots')) ? get(s, 'skippedSlots') : []).filter(k => SLOT_KEYS.includes(k)).slice(0, 10),
      soreness: isObj(so) ? { legs: int(get(so, 'legs'), 1, 4, 1), push: int(get(so, 'push'), 1, 4, 1), hinge: int(get(so, 'hinge'), 1, 4, 1) } : null,
      exercises: (Array.isArray(get(s, 'exercises')) ? get(s, 'exercises') : []).slice(0, 12).map(e => sanitizeExercise(e, state)).filter(Boolean),
      notesList: undefined,
    };
    delete out.notesList;
    const pn = get(s, 'planNotes');
    out.planNotes = Array.isArray(pn) ? pn.slice(0, 4).map(x => str(x, 200)).filter(Boolean) : [];
    if (get(s, 'backfill') === true) out.backfill = true;
    if (get(s, 'edited') === true) out.edited = true;
    if (get(s, 'forcedLight') === true) out.forcedLight = true;
    const en = oneOf(get(s, 'energy'), ['deficit', 'surplus'], null); if (en) out.energy = en; // the energy setting the session was planned under (none: maintenance)
    // What the calibration did with this session: the 1RM before and after per lift, and its lines.
    const cb = get(s, 'calib');
    if (isObj(cb)) {
      const o = {};
      for (const l of ['squat', 'bench', 'deadlift']) { const v = get(cb, l); if (Array.isArray(v) && v.length === 2) { const a = numOrNull(v[0], 1, 5000), b = numOrNull(v[1], 1, 5000); if (a != null && b != null) o[l] = [a, b]; } }
      if (Object.keys(o).length) out.calib = o;
    }
    const cl = get(s, 'calibLines');
    if (Array.isArray(cl)) { const L = cl.slice(0, 6).map(x => str(x, 300)).filter(Boolean); if (L.length) out.calibLines = L; }
    // 'cardio' was the bike step after lifting (removed 2026-12-15): a session an older build left there opens on the
    // step before it, rated and ready to save.
    const phase0 = oneOf(get(s, 'phase'), ['lift', 'post', 'cardio', 'edit'], null), phase = phase0 === 'cardio' ? 'post' : phase0;
    // pk: 1 marks a finished session stored compactly (appcore.js compactSession): a done set
    // without a weight or reps of its own was lifted as planned, so they come back as the plan's and
    // every reader sees what it saw before. Without the mark, a missing value stays missing.
    if (!phase && get(s, 'pk') === 1) for (const e of out.exercises) for (const x of e.sets) if (x.done) { if (x.actualW == null) x.actualW = x.w; if (x.actualReps == null) x.actualReps = x.reps; }
    if (!phase) for (const e of out.exercises) for (const x of e.sets) { x.autoW = false; if (!e.repRange) x.autoReps = false; } // only unticking in an open session reads these; an edit re-derives reps on rep-range sets
    if (phase) {
      out.phase = phase; if (phase !== 'edit') out.startedAt = num(get(s, 'startedAt'), 0, 4e12, Date.now()); // an edit has no clock: a start time made up on every load would differ from the bytes stored
      out.finishedAt = numOrNull(get(s, 'finishedAt'), 0, 4e12);
      out.estMinutes = int(get(s, 'estMinutes'), 0, 600, 0);
      out.setLightRest = bool(get(s, 'setLightRest'));
      out.lastEi = int(get(s, 'lastEi'), 0, 11, null);
      if (phase === 'edit') { out.editOf = idStr(get(s, 'editOf'), null); out.editDate = dateStr(get(s, 'editDate'), out.date); if (!out.editOf) return null; }
      if (phase === 'post' && !out.post) out.post = { difficulty: 0 };
    }
    return out;
  }
  // opts.trusted: true only for the device's own storage; anything pasted, shared or fetched is
  // untrusted and can never carry an undo snapshot.
  function sanitizeState(raw, opts) {
    const trusted = !!(opts && opts.trusted);
    const d = E.defaultState();
    if (!isObj(raw)) return d;
    const S = isObj(get(raw, 'settings')) ? get(raw, 'settings') : {};
    const s = d.settings;
    s.units = 'lb';
    s.barWeight = Math.round(num(get(S, 'barWeight'), 5, 100, 45) * 2) / 2;
    const PL = [55, 45, 35, 25, 15, 10, 5, 2.5, 1.25];
    const plates = Array.isArray(get(S, 'plates')) ? get(S, 'plates').map(Number).filter(p => PL.includes(p)) : [];
    s.plates = (plates.length ? Array.from(new Set(plates)) : [45, 35, 25, 10, 5, 2.5]).sort((a, b) => b - a);
    s.increment = Math.min(10, E.loadStep(s.plates)); // the correction step: one pair of the smallest plate, at most 10 (loads round to what the plates make)
    s.dbIncrement = oneOf(num(get(S, 'dbIncrement'), 1, 10, 5), [2.5, 5], 5);
    s.tmPct = oneOf(num(get(S, 'tmPct'), 0.5, 1, 0.9), [0.85, 0.875, 0.9, 0.925], 0.9);
    s.tmPctChosen = oneOf(num(get(S, 'tmPctChosen'), 0.5, 1, s.tmPct), [0.85, 0.875, 0.9, 0.925], s.tmPct); // the TM % the lifter picked; the program may lower tmPct and bring it back
    s.deadliftStyle = oneOf(get(S, 'deadliftStyle'), ['conventional', 'sumo'], 'conventional');
    s.squatStyle = oneOf(get(S, 'squatStyle'), ['lowbar', 'highbar'], 'lowbar');
    s.cardioWatts = int(get(S, 'cardioWatts'), 30, 600, 110);
    s.warmupSets = get(S, 'warmupSets') !== false;
    s.autoCalibrate = get(S, 'autoCalibrate') !== false;
    s.notify = bool(get(S, 'notify')); s.backupOffer = bool(get(S, 'backupOffer'));
    s.includePeak = get(S, 'includePeak') === true;
    const DAYS7 = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const days = Array.isArray(get(S, 'days')) ? get(S, 'days').filter(x => DAYS7.includes(x)) : [];
    s.days = days.length ? Array.from(new Set(days)) : ['Mon', 'Tue', 'Thu', 'Fri'];
    s.restPrimary = int(get(S, 'restPrimary'), 30, 600, 180); s.restSecondary = int(get(S, 'restSecondary'), 30, 600, 120); s.restAccessory = int(get(S, 'restAccessory'), 15, 600, 90);
    s.age = numOrNull(get(S, 'age'), 10, 100);
    s.name = str(get(S, 'name'), 40);
    s.energy = oneOf(get(S, 'energy'), ['deficit', 'surplus'], ''); // eating under or over maintenance ('' is maintenance, the plan as written): the engine's energy rules read it
    s.energySince = s.energy ? dateStr(get(S, 'energySince'), null) : null;

    const L = isObj(get(raw, 'lifts')) ? get(raw, 'lifts') : {};
    for (const k of LIFTS) {
      const src = isObj(get(L, k)) ? get(L, k) : {};
      const oneRM = num(get(src, 'oneRM'), 0, 2000, 0);
      d.lifts[k] = { oneRM, tm: oneRM ? E.roundTo(oneRM * s.tmPct, 2.5) : 0, est: numOrNull(get(src, 'est'), 0, 3000), estDate: dateStr(get(src, 'estDate'), null), blockStartRM: numOrNull(get(src, 'blockStartRM'), 0, 2000) || oneRM || null,
        estAtBlockStart: numOrNull(get(src, 'estAtBlockStart'), 0, 3000), upKey: str(get(src, 'upKey'), 20, null) || null, dropKey: str(get(src, 'dropKey'), 20, null) || null, macroEst: numOrNull(get(src, 'macroEst'), 0, 3000), macroWasFlagged: bool(get(src, 'macroWasFlagged')),
        beganRM: numOrNull(get(src, 'beganRM'), 0, 2000) || numOrNull(get(src, 'blockStartRM'), 0, 2000) || oneRM || null,
        starts: (Array.isArray(get(src, 'starts')) ? get(src, 'starts') : []).map(x => numOrNull(x, 1, 2000)).filter(x => x != null).slice(-5), // the maxes the last blocks began with (engine: calibrate's floor)
        floorRM: numOrNull(get(src, 'floorRM'), 0, 2000) || numOrNull(get(src, 'blockStartRM'), 0, 2000) || oneRM || null, lbHits: int(get(src, 'lbHits'), 0, 10, 0), lbKey: dateStr(get(src, 'lbKey'), null),
        stallRun: int(get(src, 'stallRun'), 0, 9, 0), rated: int(get(src, 'rated'), 0, 1e6, 0), macroRated: int(get(src, 'macroRated'), 0, 1e6, 0), easyRun: int(get(src, 'easyRun'), 0, 1000, 0), easyKey: dateStr(get(src, 'easyKey'), null), ratedAtBlockStart: int(get(src, 'ratedAtBlockStart'), 0, 1e6, null) };
    }
    const A = isObj(get(raw, 'acc')) ? get(raw, 'acc') : {};
    d.acc = {};
    for (const k of Object.keys(A)) if (own(E.EX, k) && isObj(A[k])) { const w = numOrNull(get(A[k], 'weight'), 0, 2000); if (w != null) { d.acc[k] = { weight: w, updated: dateStr(get(A[k], 'updated'), null) }; const su = numOrNull(get(A[k], 'suspect'), 0, 2000); if (su != null) d.acc[k].suspect = su; const rp = numOrNull(get(A[k], 'reps'), 1, 30); if (rp != null) d.acc[k].reps = Math.round(rp); const gl = numOrNull(get(A[k], 'goal'), 1, 40); if (gl != null && rp != null && gl > rp) d.acc[k].goal = Math.round(gl); } } // reps: the lower end of the rep range the weight was last progressed in; goal: the reps to aim for next time, when above it

    const P = isObj(get(raw, 'program')) ? get(raw, 'program') : {};
    const p = d.program;
    p.blockIdx = int(get(P, 'blockIdx'), 0, E.BLOCKS.length - 1, 0);
    p.week = int(get(P, 'week'), 1, E.totalWeeks(E.BLOCKS[p.blockIdx]), 1);
    p.dayIdx = int(get(P, 'dayIdx'), 0, E.DAYS.length - 1, 0);
    p.mesoCount = int(get(P, 'mesoCount'), 0, 10000, 0);
    const SA = isObj(get(P, 'setAdj')) ? get(P, 'setAdj') : {};
    p.setAdj = { squat: int(get(SA, 'squat'), -2, 3, 0), bench: int(get(SA, 'bench'), -2, 3, 0), deadlift: int(get(SA, 'deadlift'), -2, 3, 0), acc: int(get(SA, 'acc'), -1, 1, 0) };
    const LA = isObj(get(P, 'loadAdj')) ? get(P, 'loadAdj') : {};
    p.loadAdj = { squat: num(get(LA, 'squat'), -0.1, 0.05, 0), bench: num(get(LA, 'bench'), -0.1, 0.05, 0), deadlift: num(get(LA, 'deadlift'), -0.1, 0.05, 0) };
    const FL = isObj(get(P, 'flags')) ? get(P, 'flags') : {};
    p.flags = { squat: int(get(FL, 'squat'), 0, 9, 0), bench: int(get(FL, 'bench'), 0, 9, 0), deadlift: int(get(FL, 'deadlift'), 0, 9, 0) };
    const SW = isObj(get(P, 'swaps')) ? get(P, 'swaps') : {};
    p.swaps = {};
    for (const k of Object.keys(SW)) if (SLOT_KEYS.includes(k) && E.SWAPS[k].includes(SW[k])) p.swaps[k] = SW[k];
    const SP = get(P, 'special');
    p.special = isObj(SP) && (get(SP, 'type') === 'rest' || get(SP, 'type') === 'deload') ? Object.assign({ type: get(SP, 'type'), weeksLeft: int(get(SP, 'weeksLeft'), 1, 4, 1), resumeDayIdx: int(get(SP, 'resumeDayIdx'), 0, 3, 0) }, get(SP, 'macroEnd') === true ? { macroEnd: true } : {}) : null;
    const nbo = get(P, 'nextBlockOverride'); p.nextBlockOverride = nbo == null ? null : int(nbo, 0, E.BLOCKS.length - 1, null);
    p.pendingDeload = bool(get(P, 'pendingDeload')); p.lightRestOfWeek = bool(get(P, 'lightRestOfWeek')); p.pushOn = bool(get(P, 'pushOn'));
    p.volumeDial = int(get(P, 'volumeDial'), E.TUNE.dial.min, E.TUNE.dial.max, 0); p.blockClean = get(P, 'blockClean') !== false; p.readinessBase = numOrNull(get(P, 'readinessBase'), 0, 100);
    const CD = isObj(get(P, 'calibDrops')) ? get(P, 'calibDrops') : {};
    p.calibDrops = {}; for (const k of LIFTS) { const n = int(get(CD, k), 0, 50, 0); if (n) p.calibDrops[k] = n; }
    const FB = get(P, 'fatigueBase'); p.fatigueBase = {};
    if (isObj(FB)) { for (const k of LIFTS) { const n = numOrNull(get(FB, k), 0, 2000); if (n) p.fatigueBase[k] = n; } }
    const firstWeekFix = !isObj(FB) && p.mesoCount === 0 && p.blockIdx === 0 && p.week <= 2;
    p.blockSince = num(get(P, 'blockSince'), 0, 4e12, 0); p.chronicSince = num(get(P, 'chronicSince'), 0, 4e12, 0); p.calibBaseTs = num(get(P, 'calibBaseTs'), 0, 4e12, 0);
    p.macroPos = int(get(P, 'macroPos'), 0, E.MACRO.length - 1, 0);
    if (E.MACRO[p.macroPos].block !== E.BLOCKS[p.blockIdx].id) { const i = E.MACRO.findIndex(m => m.block === E.BLOCKS[p.blockIdx].id); p.macroPos = i >= 0 ? i : 0; }
    p.variantSet = oneOf(get(P, 'variantSet'), ['A', 'B'], 'A');
    const RC = isObj(get(P, 'runCeil')) ? get(P, 'runCeil') : {};
    p.runCeil = { squat: int(get(RC, 'squat'), 0, 3, 1), bench: int(get(RC, 'bench'), 0, 3, 1), deadlift: int(get(RC, 'deadlift'), 0, 3, 1) };
    p.macroRough = int(get(P, 'macroRough'), 0, 10, 0); p.cleanRun = int(get(P, 'cleanRun'), 0, 9, 0); p.restarted = bool(get(P, 'restarted')); p.straight = bool(get(P, 'straight'));
    const DO = get(P, 'deloadOffer'); // the deload this lifter may skip: only while that deload has not begun
    p.deloadOffer = isObj(DO) && !p.special && E.BLOCKS[p.blockIdx].deload && p.week === E.BLOCKS[p.blockIdx].weeks + 1 && p.dayIdx === 0 ? { to: oneOf(get(DO, 'to'), ['next', 'easy'], 'next'), ready: int(get(DO, 'ready'), 0, 100, 0) } : null;
    p.stallMeso = int(get(P, 'stallMeso'), 0, 100000, null);
    p.macroDialDown = bool(get(P, 'macroDialDown')); p.blockDeficit = bool(get(P, 'blockDeficit')); p.macroDeficit = bool(get(P, 'macroDeficit')); p.easeBack = int(get(P, 'easeBack'), 0, 3 * E.DAYS.length, 0); p.stallRest = int(get(P, 'stallRest'), 0, 2, 0); p.dialMovesBlock = int(get(P, 'dialMovesBlock'), 0, 20, 0); p.readinessLowWeeks = int(get(P, 'readinessLowWeeks'), 0, 20, 0);
    p.readinessHist = (Array.isArray(get(P, 'readinessHist')) ? get(P, 'readinessHist') : []).map(x => num(x, 0, 100, null)).filter(x => x != null).slice(-12);
    const LAW = isObj(get(P, 'lastAddWeek')) ? get(P, 'lastAddWeek') : {};
    p.lastAddWeek = {}; for (const k of LIFTS) { const n = int(get(LAW, k), 0, 12, null); if (n != null) p.lastAddWeek[k] = n; }
    p.layoffPct = num(get(P, 'layoffPct'), -0.1, 0, 0); p.layoffHandled = str(get(P, 'layoffHandled'), 64, null) || null;
    p.startedAt = dateStr(get(P, 'startedAt'), null);

    const LE = isObj(get(raw, 'learned')) ? get(raw, 'learned') : {};
    d.learned = {};
    for (const b of E.BLOCKS) if (isObj(get(LE, b.id))) { const o = get(LE, b.id); d.learned[b.id] = { squat: int(get(o, 'squat'), -1, 3, 0), bench: int(get(o, 'bench'), -1, 3, 0), deadlift: int(get(o, 'deadlift'), -1, 3, 0) }; }

    const sessions = Array.isArray(get(raw, 'sessions')) ? get(raw, 'sessions') : [];
    const seen = new Set();
    d.sessions = sessions.slice(-4000).map(x => sanitizeSession(x, d)).filter(x => x && !seen.has(x.id) && seen.add(x.id)).sort((a, b) => a.ts - b.ts).slice(-3000);
    const cur = sanitizeSession(get(raw, 'current'), d);
    d.current = cur && cur.phase ? cur : null;
    // One time only, for a program saved before fatigueBase existed: a drop charged in week 1 of the
    // first block was the starting number being corrected. It comes off the fatigue count; a drop in
    // week 2 stays. The set that reading removed comes back, unless the weekly rule would still cut
    // it (missed reps, a crushing session).
    const restored = [];
    if (firstWeekFix) {
      const first = d.sessions.filter(x => !x.skipped && !x.mesoCount && !x.blockIdx), wk1 = first.filter(x => x.week === 1);
      for (const k of LIFTS) {
        const n = p.calibDrops[k];
        if (!n || !(d.lifts[k].oneRM > 0) || !(d.lifts[k].blockStartRM > d.lifts[k].oneRM)) continue;
        const w2 = first.filter(x => x.week === 2 && x.calib && x.calib[k] && x.calib[k][1] < x.calib[k][0]);
        if (n - w2.length < 1) continue;
        p.fatigueBase[k] = w2.length ? w2[0].calib[k][0] : d.lifts[k].oneRM;
        if (w2.length) p.calibDrops[k] = w2.length; else delete p.calibDrops[k];
        if (p.week !== 2 || !wk1.length || p.setAdj[k] !== -1 || p.flags[k] !== 1) continue;
        let cuts = true;
        try {
          const zero = { squat: 0, bench: 0, deadlift: 0, acc: 0 };
          const probe = JSON.parse(JSON.stringify({ settings: d.settings, lifts: d.lifts, learned: d.learned, program: Object.assign({}, p, { week: 1, setAdj: zero, flags: zero }) }));
          cuts = E.weeklyReview(probe, wk1, wk1).setAdj[k] < 0;
        } catch (e) { /* keep the cut */ }
        if (!cuts) { p.setAdj[k] = 0; p.flags[k] = 0; restored.push(k); }
      }
    }
    // Each variation's own ratio (engine: TUNE.ratio). A state saved before they existed (an older backup, the first
    // open after the update) gets them read from its own log, once.
    const RT = get(raw, 'ratio');
    if (isObj(RT)) {
      const R = E.TUNE.ratio; d.ratio = {};
      for (const k of Object.keys(RT)) {
        if (!own(E.EX, k) || !E.EX[k].tm || k.startsWith('comp_') || !isObj(RT[k])) continue;
        const f = numOrNull(get(RT[k], 'f'), R.min, R.max); if (f == null) continue;
        const o = { f: Math.round(f * 1000) / 1000, n: int(get(RT[k], 'n'), 0, 1e6, 0), date: dateStr(get(RT[k], 'date'), null) };
        const b = numOrNull(get(RT[k], 'base'), R.min, R.max); if (b != null) o.base = Math.round(b * 1000) / 1000;
        d.ratio[k] = o;
      }
    } else if (s.autoCalibrate === false) d.ratio = {}; // calibration off: nothing is read from the sets, the ratios included
    else { try { E.seedRatios(d); } catch (e) { d.ratio = {}; } }
    d.log = (Array.isArray(get(raw, 'log')) ? get(raw, 'log') : []).slice(0, 300).filter(isObj).map(l => ({ date: dateStr(get(l, 'date'), '2000-01-01'), msg: str(get(l, 'msg'), 300) })).filter(l => l.msg);
    const LR = get(raw, 'lastReport');
    const liftName = { squat: 'Squat', bench: 'Bench', deadlift: 'Deadlift' };
    d.lastReport = isObj(LR) && Array.isArray(get(LR, 'lines')) ? { title: str(get(LR, 'title'), 100, 'Update') || 'Update', lines: get(LR, 'lines').slice(0, 30).map(l => str(l, 300)).filter(Boolean), sessionId: idStr(get(LR, 'sessionId'), null) } : null;
    if (restored.length) { // says so once: the next save stores fatigueBase, and this never runs again
      const t = new Date(), today = `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
      for (const k of restored) d.log.unshift({ date: today, msg: `${liftName[k]}: last week's set cut is undone; a first-week max correction is not fatigue.` });
      if (d.lastReport) d.lastReport.lines = d.lastReport.lines.map(l => { const k = restored.find(x => l.startsWith(`${liftName[x]}: -1 set`)); return k ? `${liftName[k]}: holding (felt harder; not counted in week 1).` : l; });
    }
    const U = trusted ? get(raw, 'undo') : null;
    if (isObj(U) && typeof get(U, 'snap') === 'string' && get(U, 'snap').length < 400000) {
      let ok = false; try { const sn = JSON.parse(get(U, 'snap')); ok = isObj(sn) && isObj(get(sn, 'program')); } catch (e) { ok = false; }
      d.undo = ok ? { label: str(get(U, 'label'), 100, 'Undo') || 'Undo', snap: get(U, 'snap'), removeSessionId: idStr(get(U, 'removeSessionId'), null), restoreSession: sanitizeSession(get(U, 'restoreSession'), d) } : null;
      if (d.undo && !d.undo.removeSessionId) delete d.undo.removeSessionId;
      if (d.undo && !d.undo.restoreSession) delete d.undo.restoreSession;
    } else d.undo = null;
    const T = get(raw, 'timer');
    d.timer = isObj(T) ? { end: num(get(T, 'end'), 0, 4e12, 0), total: int(get(T, 'total'), 1, 3600, 90), label: str(get(T, 'label'), 80), firedAt: num(get(T, 'firedAt'), 0, 4e12, 0) } : null;
    d.extraCardio = (Array.isArray(get(raw, 'extraCardio')) ? get(raw, 'extraCardio') : []).slice(-2000).filter(isObj).map(c => ({ date: dateStr(get(c, 'date'), '2000-01-01'), min: int(get(c, 'min'), 1, 600, 30), kcal: int(get(c, 'kcal'), 0, 10000, 0) }));
    // The claude.ai copy's deleted session ids (appcore.js noteDeleted): only there, only when any, and
    // only from this device or its own account (a backup never carries the list; a hand-made one cannot delete sessions).
    const DI = trusted ? get(raw, 'deletedIds') : null;
    if (Array.isArray(DI)) { const ids = Array.from(new Set(DI.slice(-1000).filter(x => idStr(x, null)))).slice(-300); if (ids.length) d.deletedIds = ids; }
    d.lastBackupAt = numOrNull(get(raw, 'lastBackupAt'), 0, 4e12);
    d.lastBackupKind = oneOf(get(raw, 'lastBackupKind'), ['clipboard', 'file', 'cloud', 'restore'], null);
    d.backupOffer = bool(get(raw, 'backupOffer'));
    d.migratedV2 = bool(get(raw, 'migratedV2'));
    d.setupDone = bool(get(raw, 'setupDone')) && LIFTS.every(k => d.lifts[k].oneRM > 0);
    d.updatedAt = num(get(raw, 'updatedAt'), 0, 4e12, 0);
    d.version = 2;
    return d;
  }
  root.Engine.sanitizeState = sanitizeState;
  root.Engine.sanitizeSession = sanitizeSession;
})(typeof window !== 'undefined' ? window : globalThis);
