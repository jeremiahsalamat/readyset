// The fake page of tests/app_behaviour.js (everything before its first test) as a module, for the random walkers beside this file.
// RS_ROOT: another project root to run (a copy with older sources). BLUR_MODEL=W as in the tests.
const fs = require('fs'), path = require('path'), Module = require('module');
const root = path.resolve(process.env.RS_ROOT || path.join(__dirname, '..', '..')), file = path.join(__dirname, '..', '..', 'tests', 'app_behaviour.js');
const src = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), end = src.indexOf('const TESTS = [];'), arg = "path.resolve(process.argv[2] || path.join(__dirname, '..'))";
if (end < 0 || !src.includes(arg)) throw new Error('tests/app_behaviour.js changed its shape: see dev/walk/harness.js');
const m = new Module(file); m.filename = file; m.paths = module.paths;
m._compile(src.slice(0, end).replace(arg, JSON.stringify(root)) + '\nmodule.exports = { World, READER, E, seed, checkin, start, cur, workIdx, doneBtn, logSet, finish, skipDay, openBackfill, iso, clone, canon, KEY, decode };', file);
module.exports = m.exports;
