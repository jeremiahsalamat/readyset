// Variant hooks: patch the engine's tables/tuning before a run. sim3 does not load this file; a script
// requires it and calls applyVariant(E, st, name) from sim3.run()'s patch hook (or sim4's own path).
globalThis.applyVariant = function (E, st, name) {
  const B = E.BLOCKS;
  switch (name) {
    case 'baseline': break;
    case 'jt2like': // what buried him: ~double the volume, higher intensities, no caps to speak of
      for (const b of B) for (const k of ['primary', 'secondary']) b[k] = b[k].map(w => ({ ...w, sets: w.sets * 2, pct: Math.min(1.05, w.pct + 0.03) }));
      E.CAPS.squat = 30; E.CAPS.bench = 40; E.CAPS.deadlift = 24;
      for (const b of Object.values(E.CAPS_BY_BLOCK || {})) Object.assign(b, { squat: 30, bench: 40, deadlift: 24 }); // the review reads the per-block caps (capFor); CAPS alone no longer lifts them
      st.settings.autoCalibrate = false;
      break;
    case 'nocal': st.settings.autoCalibrate = false; break;
    case 'noreadiness': E.readinessScore = () => ({ score: 80, color: 'green' }); break;
    case 'nocorrection': E.liftCorrection = () => null; break;
    case 'lowstart': // one fewer set in every scheme
      for (const b of B) for (const k of ['primary', 'secondary']) b[k] = b[k].map(w => ({ ...w, sets: Math.max(2, w.sets - 1) }));
      break;
    case 'highstart':
      for (const b of B) for (const k of ['primary', 'secondary']) b[k] = b[k].map(w => ({ ...w, sets: w.sets + 1 }));
      break;
    default:
      if (E.TUNE && typeof E.applyTune === 'function') E.applyTune(name);
  }
};
