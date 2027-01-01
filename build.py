"""Assemble ReadySet from src/ into:
  readyset.html      - page body for publishing as a claude.ai Artifact (no html/head/body wrapper)
  docs/index.html    - standalone installable web app (any static host, or open locally)
  docs/manifest.webmanifest, docs/sw.js, docs/icon-*.png
Run: python build.py
"""
import os, struct, zlib, math
from operator import add

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, 'src')
DIST = os.path.join(ROOT, 'docs')
os.makedirs(DIST, exist_ok=True)

def read(name):
    with open(os.path.join(SRC, name), encoding='utf-8', newline='') as f:
        return f.read().replace('\r\n', '\n')

# What ships leaves out the sources' comments, indentation and blank lines (about a quarter of
# the text, a third of its gzip): src/ keeps them for reading. Nothing else changes, so a line that
# starts inside a template literal or a string (whose spaces are text) is kept exactly as written.
# The scan below knows JS strings, templates with ${} nesting, comments and regex literals; when it
# cannot follow a file it stops the build rather than guess. tests/static_checks.js parses each
# source and its built script and compares the two syntax trees, and runs this scan on hard cases.
def strip_js(src, name):
    lines, out, i, n = src.split('\n'), [], 0, 0
    starts = [0]        # where each line begins in src
    for x in lines: starts.append(starts[-1] + len(x) + 1)
    stack = []          # 'tpl' while in a template's text, a brace count while in its ${ }
    last = ''           # the previous token: decides whether a / starts a regex
    parens = []         # per open (: whether it is the condition of if/while/for/with, after which a / starts a regex
    kw = ''             # the previous token, when it is one of those keywords
    in_block = False    # inside a /* */ that runs past the end of a line
    ENDS_EXPR = ('id', ')', ']')
    KEYWORDS_BEFORE_EXPR = {'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await'}
    def fail(why): raise SystemExit('build check failed: %s line %d: %s (the comment stripper cannot follow it)' % (name, n + 1, why))
    skip_to = -1        # a full-line /* */ comment: drop lines up to this one
    for n, line in enumerate(lines):
        if n <= skip_to: continue
        starts_in_code = not in_block and (not stack or stack[-1] != 'tpl')
        if starts_in_code:
            s = line.lstrip(' \t')
            if s == '' or s.startswith('//'): continue
            if s.startswith('/*'):
                end = src.find('*/', starts[n] + len(line) - len(s) + 2)  # + 2: in /*/ the * opens, it does not close
                if end < 0: fail('a /* comment never closes')
                close = src.count('\n', 0, end)
                if lines[close][end - starts[close] + 2:].strip() == '' and lines[close].count('*/') == 1:
                    skip_to = close
                    continue
            line = s
        out.append(line)
        j, L = 0, len(line)
        while j < L:
            c = line[j]
            if in_block:
                k = line.find('*/', j)
                if k < 0: j = L; break
                in_block, j = False, k + 2; continue
            if stack and stack[-1] == 'tpl':
                if c == '\\': j += 2; continue
                if c == '`': stack.pop(); last = 'id'; j += 1; continue
                if c == '$' and line[j + 1:j + 2] == '{': stack.append(0); last = '('; j += 2; continue
                j += 1; continue
            if c in ' \t': j += 1; continue
            if c in '\'"':
                k = j + 1
                while k < L and line[k] != c:
                    k += 2 if line[k] == '\\' else 1
                if k >= L:
                    if line.endswith('\\'): fail('a string continued onto the next line')
                    fail('a string never closes on its line')
                last, j = 'id', k + 1; continue
            if c == '`': stack.append('tpl'); j += 1; continue
            if c == '/':
                nx = line[j + 1:j + 2]
                if nx == '/': out[-1] = line[:j].rstrip(); break  # a comment after code goes too; the line's end stays, so nothing joins
                if nx == '*': in_block, j = True, j + 2; continue
                if last in ENDS_EXPR: last, j = 'op', j + 1; continue
                k, cls = j + 1, False
                while k < L and (cls or line[k] != '/'):
                    if line[k] == '\\': k += 1
                    elif line[k] == '[': cls = True
                    elif line[k] == ']': cls = False
                    k += 1
                if k >= L: fail('a regex never closes on its line')
                k += 1
                while k < L and (line[k].isalnum() or line[k] == '_'): k += 1
                last, j = 'id', k; continue
            if c.isalnum() or c in '_$' or ord(c) > 127:
                k = j
                while k < L and (line[k].isalnum() or line[k] in '_$' or ord(line[k]) > 127): k += 1
                word = line[j:k]
                last = 'op' if word in KEYWORDS_BEFORE_EXPR else 'id'
                kw = word if word in ('if', 'while', 'for', 'with') or (word == 'await' and kw == 'for') else ''
                j = k; continue
            if c == '{':
                if stack: stack[-1] += 1
            elif c == '}':
                if stack:
                    if stack[-1] == 0: stack.pop(); j += 1; continue  # back into the template's text
                    stack[-1] -= 1
            elif c == '(':
                parens.append(kw)
            elif c == ')' and parens and parens.pop():
                last, kw, j = 'op', '', j + 1; continue  # if (a) /re/.test(s): a statement starts, so a / is a regex
            last = c if c in ')]' else 'op'
            kw = ''
            j += 1
    if stack or in_block: fail('the file ends inside a template or comment')
    return '\n'.join(out) + '\n'

def strip_css(src):
    # Comments go (strings are kept as they are), then indentation, trailing spaces and blank lines.
    t = _re_css.sub(lambda m: m.group(1) or ' ', src)
    return '\n'.join(l.strip() for l in t.split('\n') if l.strip()) + '\n'
import re as _re_mod
_re_css = _re_mod.compile(r'("(?:\\.|[^"\\\n])*"|\'(?:\\.|[^\'\\\n])*\')|/\*.*?\*/', _re_mod.S)

css, body, engine, sanitize, appcore, app = read('styles.css'), read('body.html'), read('engine.js'), read('sanitize.js'), read('appcore.js'), read('app.js')
css, engine, sanitize, appcore, app = strip_css(css), strip_js(engine, 'engine.js'), strip_js(sanitize, 'sanitize.js'), strip_js(appcore, 'appcore.js'), strip_js(app, 'app.js')
FONTS = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700&family=Barlow:wght@400;500;600&display=swap">'

head_common = (
    '<title>ReadySet</title>\n'
    '<meta name="claude:viewport-fit-sides" content="cover">\n'
    + FONTS + '\n<style>\n' + css + '\n</style>\n'
)
inline_scripts = ['\n' + engine + '\n', '\n' + sanitize + '\n', '\n' + appcore + '\n', '\n' + app + '\n']
scripts = ''.join('<script>' + x + '</script>\n' for x in inline_scripts)

# 1) Artifact page: content only; the publisher wraps it in its own skeleton. The home-screen
#    icon is published next to the page (icon-180.png) and the link tags are hoisted into <head>
#    at runtime so Safari's Add to Home Screen finds them.
icon_tags = (
    '<link rel="apple-touch-icon" href="icon-180.png">\n'
    '<link rel="icon" type="image/png" href="icon-180.png">\n'
    '<meta name="apple-mobile-web-app-title" content="ReadySet">\n'
    '<meta name="apple-mobile-web-app-capable" content="yes">\n'
    '<meta name="apple-mobile-web-app-status-bar-style" content="black">\n'
    '<script>(function(){try{var h=document.head;["link[rel=apple-touch-icon]","link[rel=icon]","meta[name=apple-mobile-web-app-title]","meta[name=apple-mobile-web-app-capable]","meta[name=apple-mobile-web-app-status-bar-style]"].forEach(function(s){var e=document.querySelector("body "+s);if(e&&h)h.appendChild(e);});}catch(e){}})();</script>\n'
)
artifact = head_common + icon_tags + body + scripts  # written at the end, once every check has passed

# 2) Standalone PWA.
sw_reg_js = """
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).catch(() => {}); });
}
"""
sw_reg = '<script>' + sw_reg_js + '</script>\n'
import hashlib, base64
def sha(x): return "'sha256-" + base64.b64encode(hashlib.sha256(x.encode('utf-8')).digest()).decode() + "'"
script_hashes = ' '.join(sha(x) for x in inline_scripts + [sw_reg_js])
# Every inline script is hashed, so an injected <script> or on* attribute cannot run. Styles keep
# 'unsafe-inline' for the few style="" attributes (no script risk). Network: Google Fonts only.
csp = ("default-src 'self'; script-src " + script_hashes + "; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
       "font-src https://fonts.gstatic.com; img-src 'self'; connect-src 'self'; "
       "manifest-src 'self'; worker-src 'self'; child-src 'self'; base-uri 'none'; form-action 'none'; object-src 'none'; frame-src 'none'")

index = (
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
    '<meta http-equiv="Content-Security-Policy" content="' + csp + '">\n'
    '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
    '<meta name="apple-mobile-web-app-capable" content="yes">\n'
    '<meta name="mobile-web-app-capable" content="yes">\n'
    # Solid status bar: iOS places the app below it. With 'black-translucent' some iOS versions size
    # the app as screen minus status bar but draw it from the top edge, leaving that much unusable
    # space under the tab bar. Either way the layout only ever uses the height iOS reports.
    '<meta name="apple-mobile-web-app-status-bar-style" content="black">\n'
    '<meta name="apple-mobile-web-app-title" content="ReadySet">\n'
    '<meta name="theme-color" content="#0f1216" media="(prefers-color-scheme: dark)">\n'
    '<meta name="theme-color" content="#eceef1" media="(prefers-color-scheme: light)">\n'
    '<link rel="manifest" href="./manifest.webmanifest">\n'
    '<link rel="apple-touch-icon" href="./icon-180.png">\n'
    '<link rel="icon" href="./icon-192.png">\n'
    '<meta name="readyset-build" content="__BUILD__">\n'
    '<meta name="readyset-built" content="__BUILT__">\n'
    + head_common +
    '</head>\n<body>\n' + body + scripts + sw_reg + '</body>\n</html>\n'
)
manifest = ('{"name":"ReadySet","short_name":"ReadySet","start_url":"./index.html","scope":"./","display":"standalone",'
            '"background_color":"#0f1216","theme_color":"#d9530e",'
            '"icons":[{"src":"icon-192.png","sizes":"192x192","type":"image/png"},{"src":"icon-512.png","sizes":"512x512","type":"image/png"}]}')

SW_TEMPLATE = """const CACHE = 'readyset-' + BUILD;
const PAGE = './index.html', ASSETS = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png'];
const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'], FONT_CACHE = 'readyset-fonts'; // fonts outlive a build: every update used to wipe them
const fontsSeen = new Set();
// Only the real app is ever stored: a captive portal's page at the gym answers 200 too.
const isApp = html => html.includes('<meta name="readyset-build"') && html.trimEnd().endsWith('</html>');
const keepPage = html => caches.open(CACHE).then(c => c.put(PAGE, new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } })));
self.addEventListener('install', e => { e.waitUntil((async () => {
  const r = await fetch(new Request(PAGE, { cache: 'reload' }));
  const html = r.ok ? await r.text() : '';
  if (!isApp(html)) throw new Error('not the app');
  const c = await caches.open(CACHE);
  await c.addAll(ASSETS.map(a => new Request(a, { cache: 'reload' })));
  await keepPage(html); // last: a cache that has the page is complete
  await self.skipWaiting();
})()); });
// Only ReadySet's own old caches go: username.github.io is one origin for every Pages project of the account.
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('readyset-') && k !== CACHE && k !== REST_CACHE && k !== FONT_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()).then(restLoad).then(r => { if (r && !r.fired) restArm(r); })); });
// Rest-timer alert. iOS freezes this worker with the page soon after ReadySet leaves the screen,
// so a banner can only go out in the first seconds after you switch away; on screen, the page chimes
// instead. The worker is the only one that posts a banner, once per deadline: a page awake in the
// background only tells it the rest is due. The deadline is kept on disk, so a restarted worker (or
// the next build's) still has it. Thawed more than 5 s late means you are back and the page says so.
// iOS ignores notification tags, so two showNotification calls are always two banners.
const REST_CACHE = 'readyset-rest', REST_KEY = './__rest__';
let restTimer = null, restDone = null, restShown = 0, restAt = 0, restOff = 0; // restOff: the deadline the page cancelled (a late 'due' for it is stale)
const restSave = r => caches.open(REST_CACHE).then(c => (r ? c.put(REST_KEY, new Response(JSON.stringify(r))) : c.delete(REST_KEY))).catch(() => {});
const restLoad = () => caches.open(REST_CACHE).then(c => c.match(REST_KEY)).then(m => (m ? m.json() : null)).catch(() => null);
function restArm(r) {
  if (restTimer) { clearTimeout(restTimer); restTimer = null; }
  if (restDone) { restDone(); restDone = null; } // the replaced rest's waitUntil settles
  if (!r) return Promise.resolve();
  restAt = r.at; // a deadline re-armed from disk is the one a cancel means too
  return new Promise(res => { restDone = res; restTimer = setTimeout(() => { restTimer = null; restDone = null; restFire(r).then(res, res); }, Math.max(0, r.at - Date.now())); });
}
async function restFire(r, handed) { // handed: the hidden page says this rest is due
  const cur = await restLoad();
  if (cur && cur.at === r.at && cur.fired) return;
  if (!handed && (!cur || cur.at !== r.at)) return; // cancelled or replaced meanwhile
  if (Date.now() - r.at > 5000) return restSave(null);
  if (!handed) { const cs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); if (cs.some(c => c.visibilityState === 'visible')) return; } // on screen: the page chimes
  if (self.serviceWorker && self.registration.active && self.registration.active !== self.serviceWorker) return; // a replaced worker: the new one has the deadline
  if (restOff === r.at) return; // cancelled while the lines above waited (Done, or the page back on screen)
  if (restShown === r.at) return; restShown = r.at; // no await between the check and the set
  await restSave({ at: r.at, fired: 1 });
  await self.registration.showNotification('Rest done', { body: String(r.body || 'Next set').slice(0, 80), tag: 'readyset-rest-' + r.at });
}
self.addEventListener('message', e => {
  const m = e.data || {};
  let p = null;
  if (m.type === 'rest-schedule' && m.at) { const r = { at: +m.at, body: String(m.body || 'Next set').slice(0, 80) }; restAt = r.at; restOff = 0; if (restShown !== r.at) p = restSave(r).then(() => restArm(r)); }
  else if (m.type === 'rest-due' && m.at) { if (+m.at !== restOff) { restArm(null); p = restFire({ at: +m.at, body: m.body }, true); } }
  else if (m.type === 'rest-cancel') { restOff = restAt; restAt = 0; p = restSave(null).then(() => restArm(null)); }
  if (p && e.waitUntil) { try { e.waitUntil(p); } catch (err) { /* some browsers refuse long waits */ } }
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(cs => { const c = cs.find(x => 'focus' in x); return c ? c.focus() : self.clients.openWindow('./'); }));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (FONT_HOSTS.includes(url.host)) {
    // Fonts: cache first, so the app keeps its type offline; fetch to refresh in the background.
    const css = url.host === 'fonts.googleapis.com', fresh = css && !fontsSeen.has(e.request.url); fontsSeen.add(e.request.url); // font files are versioned by URL: only the stylesheet is refreshed
    e.respondWith(caches.open(FONT_CACHE).then(c => c.match(e.request).then(m => {
      if (m && !fresh) return m;
      const net = fetch(e.request).then(r => { if (r && (r.ok || r.type === 'opaque')) return c.put(e.request, r.clone()).then(() => r, () => r); return r; }).catch(() => m);
      e.waitUntil(net.catch(() => {}));
      if (m) return m;
      if (!css) return net; // font files never block the page: let them finish and swap in
      return Promise.race([net, new Promise(res => setTimeout(() => res(Response.error()), 1200))]); // a stylesheet holds back the scripts, so it gets a limit; system fonts for this open
    })));
    return;
  }
  if (url.origin !== location.origin) return; // never cache or serve other origins
  if (!restTimer) e.waitUntil(restLoad().then(r => { if (r && !r.fired && r.at > Date.now()) restArm(r); })); // a worker restarted mid-rest picks the deadline back up
  if (url.pathname.endsWith('/version.txt')) return; // the update check must see the network or fail, never a cached copy
  // The app is served from the cache at once: when iOS has discarded the page, a return must not
  // wait on the gym's signal. Each open refreshes the copy in the background, and the page's own
  // check of version.txt handles a new build (it refreshes this copy, then reloads when safe). The
  // network request skips the browser's HTTP cache, which GitHub Pages lets keep a copy for 10 minutes.
  const dir = new URL('./', self.location).pathname, isPage = e.request.mode === 'navigate' || url.pathname === dir || url.pathname === dir + 'index.html';
  const stored = () => caches.open(CACHE).then(c => c.match(isPage ? PAGE : e.request));
  if (!isPage) { e.respondWith(stored().then(m => m || fetch(e.request))); return; }
  const net = fetch(new Request(url.origin + url.pathname, { cache: 'no-cache', credentials: 'same-origin' }));
  const kept = net.then(r => (r.ok ? r.clone().text().then(h => (isApp(h) ? keepPage(h) : null)) : null)).catch(() => {});
  e.waitUntil(kept);
  if (e.request.mode === 'navigate') e.respondWith(stored().then(m => m || net).catch(() => net));
  else e.respondWith(kept.then(() => net).catch(() => stored())); // the page refreshing the copy before an update reload
});
"""

# 3) Icons: a loaded barbell (sleeves, collars, three plates a side) in cream on a warm orange
#    ground, full-bleed (iOS and Android apply their own corner masks). Rendered with 3x
#    supersampling so the edges are smooth, written as a raw PNG (no image libraries needed).
def png(size):
    SS = 3
    N = size * SS
    bg_top, bg_bot = (237, 104, 46), (206, 74, 14)
    cream, shade = (255, 245, 233), (246, 220, 196)
    def rrect(x0, y0, x1, y1, r):
        return (x0 * N, y0 * N, x1 * N, y1 * N, r * N)
    # Geometry in unit coordinates (mirrored for the right side).
    bar_h = 0.040
    shapes = []  # (rect, color), painted in order
    shapes.append((rrect(0.055, 0.5 - 0.028, 0.945, 0.5 + 0.028, 0.02), shade))   # sleeves (slightly thicker)
    shapes.append((rrect(0.30, 0.5 - bar_h / 2, 0.70, 0.5 + bar_h / 2, 0.015), cream))  # shaft
    plates = [(0.240, 0.312, 0.235), (0.168, 0.228, 0.185), (0.112, 0.156, 0.135)]  # (x0, x1, half-height)
    for x0, x1, hh in plates:
        shapes.append((rrect(x0, 0.5 - hh, x1, 0.5 + hh, 0.012), cream))
        shapes.append((rrect(1 - x1, 0.5 - hh, 1 - x0, 0.5 + hh, 0.012), cream))
    shapes.append((rrect(0.318, 0.5 - 0.055, 0.342, 0.5 + 0.055, 0.008), shade))  # collars
    shapes.append((rrect(0.658, 0.5 - 0.055, 0.682, 0.5 + 0.055, 0.008), shade))
    def inside(px, py, rect):
        x0, y0, x1, y1, r = rect
        if px < x0 or px > x1 or py < y0 or py > y1: return False
        cx = min(max(px, x0 + r), x1 - r); cy = min(max(py, y0 + r), y1 - r)
        return (px - cx) ** 2 + (py - cy) ** 2 <= r * r
    # Sample k of a row sits at px = k + 0.5. Between x0 + r and x1 - r the test above does not depend
    # on px, so that stretch is painted at once and only the corners are tested sample by sample: the
    # same pixels as testing every sample, in an eighth of the time (2.6 s of a 2.7 s build before).
    def paint(chan, py, rect, col):
        x0, y0, x1, y1, r = rect
        if py < y0 or py > y1: return
        lo, hi = max(0, math.floor(x0 - 0.5)), min(N - 1, math.ceil(x1 - 0.5))
        a = lo
        while a <= hi and a + 0.5 < x0 + r: a += 1
        b = hi
        while b >= a and b + 0.5 > x1 - r: b -= 1
        if b >= a and inside(a + 0.5, py, rect):
            for ch in range(3): chan[ch][a:b + 1] = [col[ch]] * (b + 1 - a)
        for k in list(range(lo, a)) + list(range(b + 1, hi + 1)):
            if inside(k + 0.5, py, rect):
                for ch in range(3): chan[ch][k] = col[ch]
    rows = []
    for y in range(size):
        acc = [[0] * N for _ in range(3)]  # per colour channel, per sample column: the SS rows' sum
        for sy in range(SS):
            py = y * SS + sy + 0.5
            t = py / N
            bg = tuple(int(bg_top[i] + (bg_bot[i] - bg_top[i]) * t) for i in range(3))
            chan = [[bg[ch]] * N for ch in range(3)]
            for rect, col in shapes: paint(chan, py, rect, col)
            acc = [list(map(add, acc[ch], chan[ch])) for ch in range(3)]
        row = bytearray(1 + 3 * size)
        for ch in range(3):
            s = acc[ch]
            row[1 + ch::3] = bytes(sum(g) // (SS * SS) for g in zip(*(s[i::SS] for i in range(SS))))
        rows.append(bytes(row))
    raw = b''.join(rows)
    def chunk(t, d): return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    return data

# zlib builds differ (Python 3.14 on Windows ships zlib-ng): the same pixels can compress to other
# bytes. An icon file already built with the same header and pixels is kept as it is, so a build on
# another Python changes neither the icons nor the build id (which would reload every phone).
def keep_icon(path, data):
    try:
        with open(path, 'rb') as f: old = f.read()
        n = struct.unpack('>I', old[33:37])[0]
        pixels = lambda b: zlib.decompress(b[41:41 + struct.unpack('>I', b[33:37])[0]])
        if (old[:33] == data[:33] and old[37:41] == b'IDAT' and old[41 + n + 4:] == data[-12:]
                and zlib.crc32(old[37:41 + n]) & 0xffffffff == struct.unpack('>I', old[41 + n:45 + n])[0] and pixels(old) == pixels(data)):
            return old
    except (OSError, struct.error, zlib.error):
        pass
    return data
icons = {s: keep_icon(os.path.join(DIST, f'icon-{s}.png'), png(s)) for s in (180, 192, 512)}

# The build id covers everything a phone could be running: page, worker, manifest and icons (a new
# id is what makes the worker fetch its assets again). An unchanged build keeps its id, so phones
# only reload for real changes.
build_id = hashlib.sha256((index + SW_TEMPLATE + manifest).encode('utf-8') + b''.join(icons[s] for s in sorted(icons))).hexdigest()[:12]
# The day this id was first built, for the answer of "Check for updates". It is no part of the id, and a rebuild that
# gives the same id keeps the day it has: a date alone must never reload the phones or change a file.
import datetime, re as _re
def built_on(path):
    try:
        old = open(path, encoding='utf-8').read()
    except OSError:
        old = ''
    m = _re.search(r'<meta name="readyset-build" content="([^"]*)">\n<meta name="readyset-built" content="(\d{4}-\d\d-\d\d)">', old)
    return m.group(2) if m and m.group(1) == build_id else datetime.date.today().isoformat()
index = index.replace('__BUILD__', build_id).replace('__BUILT__', built_on(os.path.join(DIST, 'index.html')))

# Self-checks, before anything is written: a build that fails one leaves the last good files in
# place (a page whose scripts the CSP blocks is a blank app on the phone). Explicit checks, not
# assert: python -O strips asserts, and the build would then write a page that fails them.
def check(ok, why):
    if not ok:
        raise SystemExit('build check failed: ' + why)
# Every inline script must hash to a value in its CSP, byte for byte.
_html = index.encode('utf-8')
_csp = _re.search(rb'Content-Security-Policy" content="([^"]*)"', _html).group(1).decode()
check(len(_re.findall(rb'<script[\s>]', _html)) == len(_re.findall(rb'<script>', _html)), 'a script tag with attributes: the CSP allows only hashed inline scripts')
for _m in _re.finditer(rb'<script>(.*?)</script>', _html, _re.S):
    _h = "'sha256-" + base64.b64encode(hashlib.sha256(_m.group(1)).digest()).decode() + "'"
    check(_h in _csp, 'CSP hash mismatch for an inline script (line endings?)')
check(b'\r' not in _html and '\r' not in artifact, 'CR found in an output')
# A size budget: this file is downloaded once per update and parsed on every reopen.
import gzip as _gzip
check(len(_html) < 450 * 1024 and len(_gzip.compress(_html)) < 135 * 1024, 'docs/index.html is over its size budget')

def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(text)
for s in icons:
    with open(os.path.join(DIST, f'icon-{s}.png'), 'wb') as f: f.write(icons[s])
write(os.path.join(ROOT, 'readyset.html'), artifact)
write(os.path.join(DIST, 'manifest.webmanifest'), manifest)
write(os.path.join(DIST, 'sw.js'), "const BUILD = '" + build_id + "';\n" + SW_TEMPLATE)
write(os.path.join(DIST, 'index.html'), index)
write(os.path.join(DIST, 'version.txt'), build_id + '\n')  # last: phones look here for a new build

print('built readyset.html (%d KB) and docs/index.html (%d KB)' % (os.path.getsize(os.path.join(ROOT, 'readyset.html')) // 1024, os.path.getsize(os.path.join(DIST, 'index.html')) // 1024))
