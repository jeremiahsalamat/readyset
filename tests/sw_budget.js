// The service worker's promises, checked on the real docs/sw.js with stubbed caches and network:
// a return never waits on the network, offline works, updates arrive, fonts survive a build, and
// nothing but the real app is ever stored. Usage: node tests/sw_budget.js [path to sw.js]
const fs = require('fs'), path = require('path'), vm = require('vm');
const code = fs.readFileSync(process.argv[2] || path.join(__dirname, '..', 'docs', 'sw.js'), 'utf8');
const SCOPE = 'https://x.test/readyset/', IDX = SCOPE + 'index.html', CSS = 'https://fonts.googleapis.com/css2?f', WOFF = 'https://fonts.gstatic.com/s/a.woff2';
let fails = 0, checks = 0;
const ok = (c, m, extra) => { checks++; if (!c) { fails++; console.log('FAIL  ' + m + (extra != null ? '  [' + extra + ']' : '')); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const isPageUrl = u => u === IDX || u === SCOPE;
const appHtml = b => `${b}:<html><head><meta name="readyset-build" content="${b}"></head></html>\n`;
const net = () => ({ delay: 5, bodyDelay: 0, down: false, build: 'A', portal: false, n: 0, log: [] }); // log: each request's URL and cache mode
function worldCaches() {
  const stores = new Map(), key = r => (typeof r === 'string' ? new URL(r, SCOPE).href : r.url);
  const obj = n => ({
    match: async r => { const v = stores.get(n).get(key(r)); return v ? v.clone() : undefined; },
    put: async (r, res) => { if (C.putDelay) await sleep(C.putDelay); stores.get(n).set(key(r), res); }, // putDelay: a slow disk
    delete: async r => stores.get(n).delete(key(r)),
    addAll: async rs => { for (const q of rs) stores.get(n).set(key(q), await obj.fetch(q)); },
  });
  const C = { obj, stores, api: { open: async n => { if (!stores.has(n)) stores.set(n, new Map()); return obj(n); }, keys: async () => [...stores.keys()], delete: async n => stores.delete(n), match: async r => { for (const [n] of stores) { const m = await obj(n).match(r); if (m) return m; } } } };
  return C;
}
class Req { constructor(u, o = {}) { this.url = typeof u === 'string' ? new URL(u, SCOPE).href : u.url; this.mode = o.mode || (typeof u === 'object' ? u.mode : 'cors'); this.method = o.method || 'GET'; this.cache = o.cache || 'default'; } clone() { return this; } }
function startWorker(C, N, build, opts = {}) {
  const h = {}, timers = new Set(); // kill(): the worker dies (iOS ended it); its pending timers die with it
  const setT = (f, ms) => { const t = setTimeout(() => { timers.delete(t); f(); }, ms); timers.add(t); return t; }, clearT = t => { timers.delete(t); clearTimeout(t); };
  const Clock = opts.now ? Object.assign(function () { return new Date(...arguments); }, { now: opts.now }) : Date; // a frozen clock for exact deadlines
  const fetchStub = async q => {
    N.n++; const u = typeof q === 'string' ? q : q.url; N.log.push({ u, cache: typeof q === 'string' ? 'default' : q.cache }); await sleep(N.delay);
    if (N.down || (N.assetDown && !isPageUrl(u))) throw new TypeError('offline');
    if (N.bodyDelay) await sleep(N.bodyDelay);
    if (isPageUrl(u)) return new Response(N.portal ? '<html>Sign in to the gym wifi</html>' : N.cut ? appHtml(N.build).replace('</html>', '') : appHtml(N.build)); // cut: a page whose download stopped short
    if (N.opaque && u === CSS) return { type: 'opaque', ok: false, status: 0, clone() { return this; }, text: async () => '' }; // a no-cors stylesheet, as a real browser hands it over
    return new Response(N.build + ':' + u);
  };
  C.obj.fetch = fetchStub;
  const shown = [], seen = { skipped: 0, opened: 0, claimed: 0, closed: 0, waits: 0 };
  // opts.clients: the windows matchAll finds (after opts.matchDelay ms); opts.replaced: a newer worker is the active one.
  const me = {}, reg = { showNotification: async (t, o) => { shown.push(o); } }; if (opts.replaced) reg.active = {};
  const matchAll = async () => { if (opts.matchDelay) await sleep(opts.matchDelay); return opts.clients || []; };
  const ctx = { self: { location: new URL(SCOPE + 'sw.js'), addEventListener: (t, f) => { h[t] = f; }, skipWaiting: async () => { seen.skipped++; }, clients: { claim: async () => { seen.claimed++; }, matchAll, openWindow: async () => { seen.opened++; } }, registration: reg, serviceWorker: opts.replaced ? me : undefined }, caches: C.api, fetch: fetchStub, Request: Req, Response, URL, Set, Promise, setTimeout: setT, clearTimeout: clearT, console, JSON, Math, Date: Clock, String, location: { origin: new URL(SCOPE).origin } };
  vm.createContext(ctx); vm.runInContext(code.replace(/const BUILD = '[^']+'/, `const BUILD = '${build}'`), ctx);
  const life = async ev => { let p; h[ev]({ waitUntil: x => { p = x; } }); await p; };
  const req = async (u, mode, method) => {
    let r; const t0 = Date.now(), w = [];
    h.fetch({ request: new Req(u, { mode, method }), respondWith: x => { r = x; }, waitUntil: x => w.push(x) });
    let res; try { res = r ? await r : 'pass'; } catch (e) { res = undefined; }
    const ms = Date.now() - t0; let body = null;
    try { body = res && res !== 'pass' ? await res.clone().text() : null; } catch (e) { body = null; }
    if (res && res.type === 'error') body = null;
    return { ms, body, passed: !r, settle: () => Promise.all(w) }; // passed: the worker left it to the browser
  };
  const msg = (data) => new Promise(res => { let p = null; h.message({ data, waitUntil: x => { p = x; seen.waits++; } }); setTimeout(() => res(p), 0); });
  const click = async () => { let p; h.notificationclick({ notification: { close() { seen.closed++; } }, waitUntil: x => { p = x; } }); await p; };
  return { life, req, msg, click, shown, seen, kill: () => { timers.forEach(clearTimeout); timers.clear(); } };
}
(async () => {
  const C = worldCaches(), N = net(); let W = startWorker(C, N, 'b1'); await W.life('install'); await W.life('activate');
  // A19 C1P12-01: worker promises no check could fail (a mutation run over the built worker): these two, the folder URL
  // offline, a file or a page the cache lacks, a cached stylesheet on a slow network, a schedule's waitUntil, the banner closed.
  ok(N.log.length === 5 && N.log.every(q => q.cache === 'reload'), 'the install fetches the page and its assets past the HTTP cache', N.log.map(q => q.cache).join());
  ok(W.seen.claimed === 1, 'a new worker claims the open page', W.seen.claimed);
  const first = await W.req(CSS, 'no-cors'); await first.settle(); await W.req(WOFF, 'cors').then(r => r.settle());

  // A return never waits on the network, however slow, and a slow body cannot hold it either.
  N.delay = 300; { const r = await W.req(IDX, 'navigate'); ok(r.ms < 100 && /^A:/.test(r.body || ''), 'cached page served without waiting for a 300 ms network', r.ms + ' ms'); await r.settle(); }
  N.delay = 200; N.bodyDelay = 300; { const r = await W.req(IDX, 'navigate'); ok(r.ms < 100, 'a slow body does not hold the page', r.ms + ' ms'); await r.settle(); }
  N.delay = 5; N.bodyDelay = 0;
  { const r = await W.req(SCOPE, 'navigate'); ok(r.ms < 100 && /^A:/.test(r.body || ''), 'the folder URL gets the same page', r.ms + ' ms'); await r.settle(); }

  // Offline.
  N.down = true;
  { const r = await W.req(IDX, 'navigate'); ok(r.ms < 100 && /^A:/.test(r.body || ''), 'offline: page from cache', r.ms + ' ms'); await r.settle(); const d = await W.req(SCOPE, 'navigate'); ok(/^A:/.test(d.body || ''), 'offline: the folder URL gets the page from the cache too'); await d.settle(); const c = await W.req(CSS, 'no-cors'); ok(c.ms < 100 && c.body, 'offline: font CSS from cache', c.ms + ' ms'); }
  N.down = false;

  // A captive portal's page, or an error, is never stored as the app.
  N.portal = true; { const r = await W.req(IDX, 'navigate'); await r.settle(); const again = await W.req(IDX, 'navigate'); await again.settle(); ok(/^A:/.test(again.body || ''), 'a captive portal page never replaces the app', (again.body || '').slice(0, 30)); }
  N.portal = false;
  { const C3 = worldCaches(), N3 = net(); N3.portal = true; const W3 = startWorker(C3, N3, 'bx'); let failed = false; try { await W3.life('install'); } catch (e) { failed = true; } ok(failed, 'a worker cannot install from a captive portal page'); }

  // An update keeps the fonts, and installs the new page.
  N.build = 'B'; W = startWorker(C, N, 'b2'); await W.life('install'); await W.life('activate');
  ok(!!(await C.api.match(CSS)), 'fonts survive a new build');
  ok([...C.stores.keys()].filter(k => /^readyset-b/.test(k)).join() === 'readyset-b2', 'the old build cache is gone', [...C.stores.keys()].join());
  { const r = await W.req(IDX, 'navigate'); ok(/^B:/.test(r.body || ''), 'a new worker serves its own build'); await r.settle(); }
  N.down = true; { const c = await W.req(CSS, 'no-cors'); ok(!!c.body, 'offline right after an update: fonts still there'); } N.down = false;

  // Font misses: the stylesheet has a limit, font files do not.
  { const C2 = worldCaches(), N2 = net(); const W2 = startWorker(C2, N2, 'b1'); await W2.life('install'); await W2.life('activate'); N2.delay = 1600; const r = await W2.req(CSS, 'no-cors'); ok(r.ms < 1400, 'uncached font CSS on a slow network does not hold the page', r.ms + ' ms'); const f = await W2.req(WOFF, 'cors'); ok(f.body && f.ms >= 1500, 'an uncached font file is still delivered', f.ms + ' ms'); await f.settle(); await r.settle(); }
  { await sleep(20); N.n = 0; W = startWorker(C, N, 'b2'); const a = await W.req(WOFF, 'cors'); await a.settle(); ok(N.n === 0, 'restarted worker: font files need no request', N.n + ' requests'); }

  // The update path: the page's refresh, then a reload, gives the new build, from either URL.
  { N.build = 'C'; const f = await W.req(IDX, 'cors'); await f.settle(); ok(/^C:/.test(f.body || ''), 'the refresh fetch returns the new page'); N.delay = 300; const r = await W.req(IDX, 'navigate'); ok(/^C:/.test(r.body || ''), 'refresh then reload gives the new build', (r.body || '').slice(0, 1) + ' in ' + r.ms + ' ms'); ok(r.ms < 100, 'and at once', r.ms + ' ms'); await r.settle(); N.delay = 5; }
  { N.build = 'C2'; const f = await W.req(SCOPE, 'cors'); await f.settle(); const r = await W.req(IDX, 'navigate'); ok(/^C2:/.test(r.body || ''), 'refreshing the folder URL updates the same copy'); await r.settle(); }
  { N.down = true; const f = await W.req(IDX, 'cors'); ok(/^C2:/.test(f.body || ''), 'a refresh offline still answers from the copy', (f.body || '').slice(0, 3)); N.down = false; }
  // Each open refreshes the copy, so the next open is current: an old build can never stick.
  { N.build = 'D'; const r = await W.req(IDX, 'navigate'); await r.settle(); const again = await W.req(IDX, 'navigate'); ok(/^D:/.test(again.body || ''), 'an open refreshes the cache behind the scenes'); await again.settle(); }
  // The update check itself always sees the network.
  { const r = await W.req(SCOPE + 'version.txt', 'cors'); ok(r.body === null, 'version.txt is not answered by the worker'); }
  // Assets come from the cache with no wait.
  { N.delay = 300; const r = await W.req(SCOPE + 'icon-192.png', 'no-cors'); ok(r.ms < 100 && r.body, 'icons from the cache', r.ms + ' ms'); N.delay = 5; }
  // What the cache lacks comes from the network: a file never stored, and the page itself once iOS has cleared the cache (it is then kept again).
  { const r = await W.req(SCOPE + 'other.json', 'cors'); ok(r.body === N.build + ':' + SCOPE + 'other.json', 'a file the cache lacks comes from the network', r.body); }
  { C.stores.delete('readyset-b2'); const r = await W.req(IDX, 'navigate'); await r.settle(); ok(/^D:/.test(r.body || '') && (C.stores.get('readyset-b2') || new Map()).has(IDX), 'with its cache cleared the page comes from the network and is kept again', (r.body || '').slice(0, 2)); }

  // The rest-alert checks below each build their own worker, caches and network, and wait on real timers:
  // they run side by side (about 4 s one after another).
  const restWorker = async (C, opts) => { const W = startWorker(C || worldCaches(), net(), 'b4', opts); await W.life('install'); await W.life('activate'); return W; };
  const rest = async (C) => (await (await C.api.open('readyset-rest')).match('./__rest__')) || null;
  await Promise.all([
    // Rest alert: one banner per deadline, however many times it is told.
    async () => { const at = Date.now() + 30; const W4 = startWorker(worldCaches(), net(), 'b3'); await W4.life('install'); await W4.life('activate');
      await W4.msg({ type: 'rest-schedule', at, body: 'Next: Squat' }); await sleep(10);
      await Promise.all([W4.msg({ type: 'rest-due', at, body: 'Next: Squat' }), W4.msg({ type: 'rest-due', at, body: 'Next: Squat' })]); await sleep(80);
      await W4.msg({ type: 'rest-schedule', at, body: 'Next: Squat' }); await sleep(40);
      ok(W4.shown.length === 1, 'one banner per rest', W4.shown.length);
      ok(!W4.shown[0] || (W4.shown[0].tag === 'readyset-rest-' + at && !W4.shown[0].renotify), 'each rest has its own tag', JSON.stringify(W4.shown[0]));
      const late = Date.now() - 6000; await W4.msg({ type: 'rest-due', at: late }); await sleep(20); ok(W4.shown.length === 1, 'a rest over 5 s past gets no banner', W4.shown.length); },
    // Two 'due' messages at once while the disk is slow: the fired mark is not stored yet, so only the in-memory guard stops a second banner (A18 C1P9).
    async () => { const C = worldCaches(), W = await restWorker(C); C.putDelay = 30; const at = Date.now() - 10;
      await Promise.all([W.msg({ type: 'rest-due', at }), W.msg({ type: 'rest-due', at })]); await sleep(120);
      ok(W.shown.length === 1, 'two dues at once while the disk is slow: one banner', W.shown.length); },
    // A rest the page cancelled (it chimed on screen, or Done was tapped) never gets a banner from a late 'due'.
    // (A schedule's message promise settles only when its rest fires, so these do not await it.)
    async () => { const W = await restWorker(), at = Date.now() + 60; W.msg({ type: 'rest-schedule', at }); await sleep(5); await W.msg({ type: 'rest-cancel' }); await W.msg({ type: 'rest-due', at }); await sleep(90);
      ok(W.shown.length === 0, 'schedule, cancel, then due: no banner', W.shown.length);
      const at2 = Date.now() + 30; W.msg({ type: 'rest-schedule', at: at2 }); await sleep(90); ok(W.shown.length === 1, 'the next rest after a cancel still gets its banner', W.shown.length); },
    // iOS ends the worker mid-rest; the next one starts on a fetch (no install or activate) and picks the deadline up from disk.
    async () => { const C = worldCaches(), W = await restWorker(C), at = Date.now() + 120; W.msg({ type: 'rest-schedule', at, body: 'Next: Bench' }); await sleep(20); W.kill();
      const W2 = startWorker(C, net(), 'b4'); await W2.req(SCOPE + 'icon-192.png', 'no-cors'); await sleep(200);
      ok(W.shown.length === 0 && W2.shown.length === 1 && /Bench/.test(W2.shown[0].body), 'a worker restarted mid-rest re-arms on a fetch', W.shown.length + '/' + W2.shown.length); },
    // The 5 s limit, on a frozen clock: exactly 5 s late still gets the banner, a millisecond more does not.
    async () => { const T = 1.9e12, W = await restWorker(null, { now: () => T }); await W.msg({ type: 'rest-due', at: T - 5000 }); await sleep(20); ok(W.shown.length === 1, 'a rest exactly 5 s past still gets its banner', W.shown.length);
      await W.msg({ type: 'rest-due', at: T - 5001 }); await sleep(20); ok(W.shown.length === 1, 'and 5.001 s past gets none', W.shown.length); },
    // A schedule that arrives after its own deadline: a moment late fires once, far too late fires never and leaves nothing armed.
    async () => { const W = await restWorker(), at = Date.now() - 1000; W.msg({ type: 'rest-schedule', at }); await sleep(40); W.msg({ type: 'rest-schedule', at }); await sleep(40);
      ok(W.shown.length === 1, 'a schedule 1 s past its deadline fires once', W.shown.length); },
    async () => { const C = worldCaches(), W = await restWorker(C), at = Date.now() - 10000; W.msg({ type: 'rest-schedule', at }); await sleep(40);
      const left = await (await C.api.open('readyset-rest')).match('./__rest__');
      ok(W.shown.length === 0 && !left, 'a schedule 10 s past its deadline: no banner, nothing kept', W.shown.length + (left ? ' kept' : '')); },

    // ---- A16-C1P10-03: promises above that no check could fail (mutation probes on the worker) ----
    // Install: a cut-off page is not the app; the page goes in last, so a cache that has it is complete; the new worker takes over at once.
    async () => { const C = worldCaches(), N = net(); N.cut = true; let failed = false; try { await startWorker(C, N, 'bt').life('install'); } catch (e) { failed = true; } ok(failed, 'a page cut off before </html> is never installed'); },
    async () => { const C = worldCaches(), N = net(); N.assetDown = true; let failed = false; try { await startWorker(C, N, 'bu').life('install'); } catch (e) { failed = true; }
      ok(failed && !(C.stores.get('readyset-bu') || new Map()).has(IDX), 'an icon failing mid-install leaves no page in that cache'); },
    async () => { const W = startWorker(worldCaches(), net(), 'bv'); await W.life('install'); ok(W.seen.skipped === 1, 'a new worker skips waiting', W.seen.skipped); },
    // Fetch: other origins and non-GET requests are the browser's; the page request skips the HTTP cache; the stylesheet is refreshed once per worker.
    async () => { const C = worldCaches(), N = net(), W = startWorker(C, N, 'bw'); await W.life('install'); await W.life('activate'); N.n = 0; N.log = [];
      const o = await W.req('https://elsewhere.test/x.js', 'cors'); ok(o.passed && N.n === 0, 'another origin is left to the browser', N.n);
      const p = await W.req(IDX, 'cors', 'POST'); ok(p.passed, 'a POST is left to the browser');
      const r = await W.req(IDX, 'navigate'); await r.settle(); ok(N.log.length === 1 && N.log[0].cache === 'no-cache', 'the page refresh skips the HTTP cache', JSON.stringify(N.log));
      N.opaque = true; const c = await W.req(CSS, 'no-cors'); await c.settle(); ok(C.stores.get('readyset-fonts').has(CSS), 'an opaque (no-cors) stylesheet is kept');
      N.opaque = false; const W2 = startWorker(C, N, 'bw'); N.n = 0; N.delay = 300; const c2 = await W2.req(CSS, 'no-cors'); await c2.settle(); N.delay = 5; const c3 = await W2.req(CSS, 'no-cors'); await c3.settle();
      ok(c2.ms < 100 && N.n === 1, 'a new worker answers the stylesheet from the cache and refreshes it once', c2.ms + ' ms, ' + N.n + ' requests');
      // The page's refresh before an update reload answers only once the new copy is stored.
      C.putDelay = 60; N.build = 'E'; const f = await W.req(IDX, 'cors'); const kept = await (await C.api.open('readyset-bw')).match(IDX); C.putDelay = 0;
      ok(/^E:/.test(f.body || '') && kept && /^E:/.test(await kept.text()), 'the refresh answers only after the new copy is kept'); await f.settle(); },
    // Activate: the rest deadline outlives a build and the new worker arms it with no fetch; another app's caches on the same origin are left alone.
    async () => { const C = worldCaches(), W = await restWorker(C), at = Date.now() + 150; W.msg({ type: 'rest-schedule', at, body: 'Next: Row' }); await sleep(20); W.kill();
      await C.api.open('other-app-v1');
      const W2 = startWorker(C, net(), 'b5'); await W2.life('install'); await W2.life('activate'); await sleep(250);
      ok(W2.shown.length === 1 && /Row/.test(W2.shown[0].body), 'an update mid-rest keeps the deadline and the new worker posts it', W2.shown.length);
      ok(C.stores.has('other-app-v1'), 'an update deletes only ReadySet caches', [...C.stores.keys()].join()); },
    // The fired mark on disk: a worker started later, told the rest is due, stays quiet, even after the page re-sent the schedule.
    async () => { const C = worldCaches(), W = await restWorker(C), at = Date.now() + 30; W.msg({ type: 'rest-schedule', at }); await sleep(80); W.msg({ type: 'rest-schedule', at }); await sleep(20); W.kill();
      const W2 = startWorker(C, net(), 'b4'); await W2.msg({ type: 'rest-due', at }); await sleep(30);
      ok(W.shown.length === 1 && W2.shown.length === 0, 'a banner already posted is not posted again by the next worker', W.shown.length + '/' + W2.shown.length); },
    // A deadline replaced on disk (a newer rest) is not posted by the worker still holding the old one.
    async () => { const C = worldCaches(), W1 = await restWorker(C), W2 = startWorker(C, net(), 'b4'), at1 = Date.now() + 60, at2 = Date.now() + 120;
      W1.msg({ type: 'rest-schedule', at: at1 }); await sleep(15); W2.msg({ type: 'rest-schedule', at: at2 }); await sleep(180);
      ok(W1.shown.length === 0 && W2.shown.length === 1, 'a replaced deadline gets no banner', W1.shown.length + '/' + W2.shown.length); },
    // On screen the page chimes; a worker that has been replaced leaves the banner to the new one; a page saying it is hidden still gets one.
    async () => { const W = await restWorker(null, { clients: [{ visibilityState: 'visible' }] }), at = Date.now() + 30; W.msg({ type: 'rest-schedule', at }); await sleep(80); ok(W.shown.length === 0, 'no banner while the page is on screen', W.shown.length);
      await W.msg({ type: 'rest-due', at: Date.now() - 10 }); await sleep(20); ok(W.shown.length === 1, 'a due from a page that is hidden still posts', W.shown.length); },
    async () => { const W = await restWorker(null, { replaced: true }), at = Date.now() + 30; W.msg({ type: 'rest-schedule', at }); await sleep(80); ok(W.shown.length === 0, 'a replaced worker posts nothing', W.shown.length); },
    // A cancel clears the disk: a worker restarted later does not re-arm it. A deadline already past at a restart is left to the page.
    async () => { const C = worldCaches(), W = await restWorker(C), at = Date.now() + 100; W.msg({ type: 'rest-schedule', at }); await sleep(10); await W.msg({ type: 'rest-cancel' }); W.kill();
      const W2 = startWorker(C, net(), 'b4'); await W2.req(SCOPE + 'icon-192.png', 'no-cors'); await sleep(160); ok(W2.shown.length === 0 && !(await rest(C)), 'a cancelled rest is not re-armed by a restarted worker', W2.shown.length); },
    async () => { const C = worldCaches(), W = await restWorker(C); W.kill(); await (await C.api.open('readyset-rest')).put('./__rest__', new Response(JSON.stringify({ at: Date.now() - 1000, body: 'x' })));
      const W2 = startWorker(C, net(), 'b4'); await W2.req(SCOPE + 'icon-192.png', 'no-cors'); await sleep(40); ok(W2.shown.length === 0, 'a worker restarted after the deadline does not post it from a fetch', W2.shown.length); },
    // A replaced schedule lets the earlier one's wait end at once (the worker is not held for a rest that is gone).
    async () => { const W = await restWorker(); const p1 = W.msg({ type: 'rest-schedule', at: Date.now() + 10000 }); await sleep(10); W.msg({ type: 'rest-schedule', at: Date.now() + 40 });
      ok(await Promise.race([p1.then(() => 'settled'), sleep(150).then(() => 'held')]) === 'settled', 'a replaced schedule settles its wait'); await sleep(60); },
    // A schedule hands the worker a wait that lasts until its rest: without it iOS may end the worker before the deadline.
    async () => { const W = await restWorker(); W.msg({ type: 'rest-schedule', at: Date.now() + 40 }); await sleep(10); ok(W.seen.waits === 1, 'a schedule keeps the worker awake until its rest (waitUntil)', W.seen.waits); await sleep(60); },
    // Tapping the banner focuses the open app instead of opening a second one.
    async () => { const C = worldCaches(); let focused = 0; const W = startWorker(C, net(), 'b4', { clients: [{ focus: async () => { focused++; } }] }); await W.click(); ok(focused === 1 && W.seen.opened === 0 && W.seen.closed === 1, 'a banner tap closes the banner and focuses the open app', focused + '/' + W.seen.opened + '/' + W.seen.closed);
      const W2 = startWorker(C, net(), 'b4'); await W2.click(); ok(W2.seen.opened === 1, 'with no window open it opens one'); },
    // A cancel that lands while the worker is still checking for a visible page wins (A16-C1P10-01).
    async () => { const C = worldCaches(), W = await restWorker(C, { matchDelay: 40 }), at = Date.now() + 20; W.msg({ type: 'rest-schedule', at }); await sleep(40); await W.msg({ type: 'rest-cancel' }); await sleep(80);
      ok(W.shown.length === 0 && !(await rest(C)), 'a cancel during the visibility check: no banner, nothing kept', W.shown.length); },
    // The same for a worker that picked the deadline up from disk after a restart (it never saw the schedule).
    async () => { const C = worldCaches(), W = await restWorker(C), at = Date.now() + 60; W.msg({ type: 'rest-schedule', at }); await sleep(10); W.kill();
      const W2 = startWorker(C, net(), 'b4', { matchDelay: 40 }); await W2.req(SCOPE + 'icon-192.png', 'no-cors'); await sleep(70); await W2.msg({ type: 'rest-cancel' }); await sleep(60);
      ok(W2.shown.length === 0, 'a restarted worker: a cancel during the visibility check still wins', W2.shown.length); },
    // A banner's text is capped, whoever sent it.
    async () => { const W = await restWorker(); await W.msg({ type: 'rest-due', at: Date.now() - 10, body: 'x'.repeat(200) }); await sleep(20); ok(W.shown.length === 1 && W.shown[0].body.length === 80, 'a long banner text is cut to 80 characters', W.shown[0] && W.shown[0].body.length); },
    // Alerts turned off and on again mid-rest: the same deadline, cancelled then scheduled again, still gets its banner.
    async () => { const W = await restWorker(), at = Date.now() + 60; W.msg({ type: 'rest-schedule', at }); await sleep(5); await W.msg({ type: 'rest-cancel' }); W.msg({ type: 'rest-schedule', at }); await sleep(110);
      ok(W.shown.length === 1, 'a deadline cancelled and scheduled again still gets its banner', W.shown.length); },

  ].map(f => f()));

  console.log(`${checks} checks, ${fails} failures`);
  process.exit(fails ? 1 : 0);
})();
