// node dev/mutate.js [--ref HEAD] [--files src/app.js,...] [--jobs N] [--out FILE.tsv] [--only TEXT] [--root DIR]
// Mutation check of what changed in src/ since a commit: is every changed line held by a test?
// For each block of lines that differs from --ref (default HEAD, so: the uncommitted work) it makes mutants on a copy of
// src/ in the system's temp folder: "back" (the old lines put back), "line" (one old line put back, where a block
// changed line for line) and "flip" (the first === !== && || >= <= of a new line turned over). Each mutant runs under
// tests/app_behaviour.js (both blur models) and tests/app_units.js. A mutant no test fails on has "survived": the change
// has no test, or the mutant behaves the same. Nothing in the project is written; the copies are removed at the end.
// Blocks of comments only are skipped. Needs git and node, nothing else. Exit code 1 when a mutant survived.
const fs = require('fs'), os = require('os'), path = require('path'), cp = require('child_process');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 && process.argv[i + 1] != null ? process.argv[i + 1] : d; };
const ROOT = path.resolve(arg('root', path.join(__dirname, '..')));
const REF = arg('ref', 'HEAD'), JOBS = Math.max(1, Number(arg('jobs', Math.floor(os.cpus().length / 3))) || 1), ONLY = arg('only', '');
const FILES = arg('files', 'src/app.js,src/appcore.js,src/sanitize.js').split(',');
const RUNS = [['N', 'tests/app_behaviour.js', { BLUR_MODEL: '' }], ['W', 'tests/app_behaviour.js', { BLUR_MODEL: 'W' }], ['U', 'tests/app_units.js', {}]];
const FLIP = { '===': '!==', '!==': '===', '&&': '||', '||': '&&', '>=': '<', '<=': '>' };
const comment = (l) => /^\s*(\/\/|\/\*|\*|$)/.test(l);

function blocks(file) {
  const out = cp.execFileSync('git', ['-C', ROOT, 'diff', '-U0', '--no-color', REF, '--', file], { encoding: 'utf8', maxBuffer: 1 << 28 });
  const bs = []; let b = null;
  for (const l of out.split('\n')) {
    const m = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,(\d+))? @@/.exec(l);
    if (m) { b = { file, at: Number(m[1]), n: m[2] == null ? 1 : Number(m[2]), old: [], add: [] }; bs.push(b); }
    else if (b && l[0] === '-') b.old.push(l.slice(1)); else if (b && l[0] === '+') b.add.push(l.slice(1));
  }
  return bs;
}
function mutants() {
  const ms = [], skipped = [];
  for (const file of FILES) {
    const src = fs.readFileSync(path.join(ROOT, file), 'utf8').split('\n');
    for (const b of blocks(file)) {
      const where = `${file}:${b.n ? b.at : b.at + 1}`;
      if (b.old.concat(b.add).every(comment)) { skipped.push(where); continue; }
      const put = (from, n, lines, kind, show) => { const s = src.slice(); s.splice(from, n, ...lines); ms.push({ file, where, kind, show, text: s.join('\n') }); };
      const first = b.n ? b.at - 1 : b.at; // a block that only removed lines sits after line "at"
      put(first, b.n, b.old, 'back', (b.old[0] || '(the added lines removed)').trim());
      if (b.n > 1 && b.old.length === b.n) b.old.forEach((l, k) => { if (l !== b.add[k] && !(comment(l) && comment(b.add[k]))) put(first + k, 1, [l], 'line+' + k, l.trim()); });
      b.add.forEach((l, k) => { if (comment(l)) return; const m = /===|!==|&&|\|\||>=|<=/.exec(l); if (m) put(first + k, 1, [l.slice(0, m.index) + FLIP[m[0]] + l.slice(m.index + m[0].length)], 'flip+' + k, `${m[0]} -> ${FLIP[m[0]]} at col ${m.index + 1}: ${l.slice(Math.max(0, m.index - 50), m.index + 40).trim()}`); });
    }
  }
  return { ms, skipped };
}
function run(dir, [name, test, env]) {
  return new Promise((done) => {
    const c = cp.spawn(process.execPath, [path.join(ROOT, test), dir], { env: Object.assign({}, process.env, env, { ONLY }) }); let out = '';
    const t = setTimeout(() => { out += '\nFAIL timed out after 300 s'; c.kill(); }, 300e3);
    c.stdout.on('data', (d) => { out += d; }); c.stderr.on('data', (d) => { out += d; });
    c.on('close', (code) => { clearTimeout(t); const fail = out.split('\n').find(l => /^FAIL/.test(l)) || (code ? out.trim().split('\n').slice(-1)[0] : ''); done({ name, killed: code !== 0 || /^FAIL/m.test(out), fail, sum: (out.match(/\d+ checks, \d+ failures/) || [''])[0] }); });
  });
}
async function mutant(tmp, i, m) {
  const dir = path.join(tmp, 'm' + i); fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'src'))) fs.copyFileSync(path.join(ROOT, 'src', f), path.join(dir, 'src', f));
  if (m) fs.writeFileSync(path.join(dir, m.file), m.text);
  const rs = await Promise.all(RUNS.map(r => run(dir, r)));
  fs.rmSync(dir, { recursive: true, force: true });
  return rs;
}
(async () => {
  const { ms, skipped } = mutants(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'readyset-mutants-'));
  try {
    const clean = await mutant(tmp, 'clean', null);
    console.log(`unchanged copy: ${clean.map(r => `${r.name} ${r.sum}`).join('; ')}`);
    if (clean.some(r => r.killed)) { console.log('The tests fail before any mutant is made: fix that first.'); process.exitCode = 2; return; }
    console.log(`${ms.length} mutants of the lines that differ from ${REF} (${skipped.length} comment-only blocks skipped), ${JOBS} at a time`);
    const rows = []; let next = 0;
    await Promise.all(Array.from({ length: JOBS }, async () => { while (next < ms.length) { const i = next++, rs = await mutant(tmp, i, ms[i]); rows[i] = { m: ms[i], by: rs.filter(r => r.killed).map(r => r.name).join(''), fail: (rs.find(r => r.killed) || {}).fail || '' }; } }));
    const live = rows.filter(r => !r.by);
    for (const r of live) console.log(`SURVIVED ${r.m.where} ${r.m.kind}: ${r.m.show.slice(0, 200)}`);
    console.log(`${rows.length - live.length} of ${rows.length} mutants killed, ${live.length} survived`);
    const out = arg('out', '');
    if (out) fs.writeFileSync(out, rows.map(r => [r.m.where, r.m.kind, r.by || 'SURVIVED', r.m.show.slice(0, 200), r.fail.slice(0, 200)].join('\t')).join('\n') + '\n');
    process.exitCode = live.length ? 1 : 0;
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
})();
