// Behavioural tests for src/app.js (A14-C1-22). The real engine.js, sanitize.js, appcore.js and
// app.js run in a node vm context per window, on a small fake DOM built from the HTML app.js draws,
// with a localStorage shared by the windows of one origin (and the storage events a browser sends
// between them), a sessionStorage per tab, and one manual clock for Date, timers and
// performance.now. Each test drives the app as a person does: it clicks the buttons the app drew,
// types into its fields, and reads back what the app stored. Nothing in app.js is changed or
// exported for this; no dependencies.
// Covered: finishing a session and the reviews after it (completeSession, afterSession), a session
// logged after the fact in a test week (A14-C1-01) and in a two-red week (A14-R1-01), editing and
// deleting a logged session and its Undo, two windows (a window that is behind never writes, the
// same time with other bytes is newer, no takeover, account pushes while behind (A14-C5-03), an
// update download pending (A14-R4-04), a save made while a window waits for the account, a window
// that changed nothing writes nothing (A14-H-01), and a repair made on load is still saved), "Fix it"
// and the carried "Use" on the typo check (A14-C1-12, A14-C2-09), focus into and out of the sheets
// (A14-C2-10), when a backup counts (A14-C1-26), restoring the copy set aside after an error
// (A14-C1-20), the update and save bars keeping the sets under the finger (A15-C1-01), the two-tap skip
// (A15-C1-03), the set rows' button labels (A15-C1-05) and no two session buttons alike (A15-R1-06), and
// the taps ignored just after a tick opens the RPE sheet (A15-R1-01) or a set is deleted (A15-C2-01), with
// trusted clicks (trustedTap): only those reach the double-tap guard and the quiet windows; "Remove sets" held under the finger
// (A15-C2-03), named check-in answer groups (A15-C2-05), the tick putting its fill-ins back when the typo check stops it
// (A15-C2-06), a value the typo check would question neither saved nor used while it is only typed, tested the iPhone's
// way: type() sends input only, with no blur and no change event, then a trustedTap (A15-R2-01), and asked about before
// any other tap acts, never dropped without a word, while the rest bar's click and an open sheet are left alone
// (A15-R3-01, A15-C4-01); the tab bar and the rest bar by touch (fastTap: the app's own fast tap) and the row's own RPE
// button ask first too (A15-R4-01), each under both models of a blur made by script (page.blurChange: model N sends no
// change, model W sends it when the field was edited; BLUR_MODEL=W runs every page under W); a sane typed value is
// committed before another session button acts, so it carries as on a desktop (decision 15); the storage-full bar's
// text (A14, A15); the plates under a weight field (A15-R3-04), "Earlier" and "Later" held under the finger, the
// details keeping their height and the row its layout while you step (A15-R2-02, A15-R3-02, A15-C4-02), and the rest bar naming the next exercise after a
// fatigue stop (A15-R2-04) and this one again when cut sets come back (A15-R3-03), and sets cut after a missed opener coming back as
// planned (C1P1-01), a delete saved without its Undo copy saying so (C1P4-01), and the first tick after a reload not
// packing the logged sessions again (C1P4-02), History rows with ids such as "constructor" loading closed (R1-01); the row's own tick asking once about a typed slip, under both models
// (A16-C1P5-01), and Start over, Deload now, Easy week, the layoff choice, a pasted restore and the bike, read back from
// storage (A16-C1P5-03); on the session screen: "Enter the weight first" keeping nothing it read (A16-C1P6-01), the rest bar after
// a skip (A16-C1P6-02), a sane value carried after a touch on the rest bar or a tab (A16-C1P6-03), sets restored on a new max after a
// missed opener (A16-C1P6-04), a logged session holding what a reload gives (A16-C1P6-05), the tapped control held still when leaving a
// field adds a note and when a check answer ticks (A16-C1P6-07, -08; layoutStub), the warm-up rows' names (A16-C1P6-10); around the sessions (A16-C1P7-*): setup asking again for a number it would
// not keep, a stale Undo, History's week names, Program's week plan, and the mutation map's units in the views; the data paths
// (A16-C2P1-map): a backup's contents, kind, name and the count since it, the log cap, the restore question, file and text limits, the
// account copy's writes, the recovery card, a #tab address, the one-time re-read, setup over a missed read, accessories after a
// full and a light day, the easy-week and stall reports, an edited bike time and the chart details; the Peak block played in the
// app (A16-C2P2): no correction over the plan, a max changed mid-test, the test week's end and the easy week, a top single typed
// under the bar offering Fix it (A16-C2P2-02), and a weight then its reps typed within the save pause both kept when the page
// closes (A16-C2P2-01); the click dispatcher and
// field handlers (A16-C2P3-map): what each button stores or draws at once, and no case running on into the next; the session
// and view rules (A16-C2P4-map): setup's defaults, the Today cards, the check-in's light-week and two-red rules, a past session
// dated today, an older Undo, the rest bar's next exercise, Undo delete and carried weights, Restore, a delete and its Undo never
// cutting (C2P4-01), and two Settings fields mid-session; an untick never cutting, and bringing back sets cut on its own set
// (A16-R2-02), and Program's folded macro card naming an easy week (A16-R2-01); the note under an exercise naming what is so: typed
// weights kept, the stop's reason, a cut of your own (A17-C1P5-01/02); the gaps audit 17's mutation probes found (A17-C1P10-*): the
// two-red rule's week, fatigue reset, last day and a third red discarded, a yellow check-in, the soreness stored, push-on ending, the
// light ceiling, no re-aim in a past or test week, the note's next sets, a past session before a max reset, a skipped deload day, an
// emptied review, the Training Max down at the dial floor and back, a stop kept while missed reps are retyped, and the readiness
// average rounded down (C1P10-01); the plan's own weight typed over a corrected one carrying (A18-C1P5-01) and the rest bar after a swap
// that follows a warm-up (A18-C1P5-02); History's week before across a clock change (A18-C1P7-01), an edit keeping an accessory's first weight (A18-C1P7-02) and a half-answered check-in kept over a reload onto another window's save (A18-C1P8-01); the gaps package 10's mutation run found (A18-C1P10-M1..M6); the app shell (A19-P11-01..06): the keyboard focus kept on a button that redraws the screen, two buttons worked from the keyboard one after the other, Tab kept inside an open sheet, a refused save stored when the copy set aside is removed, the copy-failed message on the claude.ai copy, and the frame guard letting only that copy through. A click on a disabled control is dropped, as in a browser, and so is one into inert content: a step that uses what is in a folded card opens the card by its header first, a select takes only an option it has, a number field only a number, and a clock that never settles fails the test (A19 C1P13-01..03). A run that stops inside a test fails (C1P5-04). The charts (A19-C2P1): the last value's label beside a ring on the chart's edge (C1P14-05), and a week started again after a layoff drawn as two readiness points, a week carried on after one as one (R1-01).
// Run: node tests/app_behaviour.js [project root]   (from the project folder; no build needed)
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.resolve(process.argv[2] || path.join(__dirname, '..'));
const readSrc = (f) => fs.readFileSync(path.join(ROOT, 'src', f), 'utf8').replace(/\r\n/g, '\n');
const CODE = ['engine.js', 'sanitize.js', 'appcore.js', 'app.js'].map(f => new vm.Script(readSrc(f), { filename: path.join(ROOT, 'src', f) }));
const BODY = readSrc('body.html');
const KEY = 'readyset.v1';

let checks = 0, fails = 0, current = '';
function expect(cond, msg, ctx) { checks++; if (!cond) { fails++; console.log('FAIL', current + ': ' + msg, ctx !== undefined ? JSON.stringify(ctx).slice(0, 400) : ''); } }
const clone = (x) => JSON.parse(JSON.stringify(x));
const canon = (x) => JSON.stringify(x, (k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v).sort().reduce((o, key) => { o[key] = v[key]; return o; }, {}) : v));

// ---------- A small DOM: enough of it for what app.js draws and reads ----------
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s) => (s.indexOf('&') < 0 ? s : s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => (e[0] === '#' ? String.fromCodePoint(/^#x/i.test(e) ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()] != null ? ENT[e.toLowerCase()] : m)));
const escText = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const kebab = (k) => String(k).replace(/[A-Z]/g, c => '-' + c.toLowerCase());
class Listeners {
  constructor() { this.ls = {}; }
  add(type, fn, opt) { if (typeof fn !== 'function') return; const capture = opt === true || !!(opt && opt.capture); (this.ls[type] = this.ls[type] || []).push({ fn, capture, once: !!(opt && opt.once) }); }
  remove(type, fn, opt) { const capture = opt === true || !!(opt && opt.capture), l = this.ls[type]; if (!l) return; const i = l.findIndex(x => x.fn === fn && x.capture === capture); if (i >= 0) l.splice(i, 1); }
}
class Node {
  constructor(doc) { this.ownerDocument = doc; this.parentNode = null; this.childNodes = []; this._l = new Listeners(); }
  addEventListener(t, f, o) { this._l.add(t, f, o); }
  removeEventListener(t, f, o) { this._l.remove(t, f, o); }
  get firstChild() { return this.childNodes[0] || null; }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
  get nextSibling() { const p = this.parentNode; if (!p) return null; return p.childNodes[p.childNodes.indexOf(this) + 1] || null; }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === this.ownerDocument; }
}
class Text extends Node {
  constructor(doc, t) { super(doc); this.nodeType = 3; this.data = String(t); }
  get textContent() { return this.data; } set textContent(v) { this.data = String(v); }
}
function makeStyle() {
  const props = {};
  const api = { setProperty(k, v) { props[k] = String(v); }, removeProperty(k) { delete props[k]; }, getPropertyValue(k) { return props[k] || ''; } };
  return new Proxy(api, { get(t, k) { return k in t ? t[k] : (props[k] != null ? props[k] : ''); }, set(t, k, v) { props[k] = String(v); return true; } });
}
const mkCtx = () => new Proxy({}, { get(t, k) { if (k === 'measureText') return () => ({ width: 10 }); return k in t ? t[k] : () => {}; }, set(t, k, v) { t[k] = v; return true; } });
const CTX2D = mkCtx();
// History's volume charts (canvas ids c-vol-...) draw on a context of their own, so a spy on CTX2D still sees only
// the 1RM and readiness charts it was written for; the volume tests spy on this one.
const CTX2D_VOL = mkCtx();
class Element extends Node {
  constructor(doc, tag) { super(doc); this.nodeType = 1; this.tagName = String(tag).toUpperCase(); this.attrs = new Map(); this.style = makeStyle(); this.scrollTop = 0; this.scrollLeft = 0; this.clientWidth = 320; this.clientHeight = 600; this.offsetWidth = 0; this.offsetHeight = 0; }
  getAttribute(n) { n = String(n).toLowerCase(); return this.attrs.has(n) ? this.attrs.get(n) : null; }
  setAttribute(n, v) { this.attrs.set(String(n).toLowerCase(), String(v)); }
  removeAttribute(n) { this.attrs.delete(String(n).toLowerCase()); }
  hasAttribute(n) { return this.attrs.has(String(n).toLowerCase()); }
  get id() { return this.getAttribute('id') || ''; } set id(v) { this.setAttribute('id', v); }
  get className() { return this.getAttribute('class') || ''; } set className(v) { this.setAttribute('class', v); }
  _cls() { return (this.getAttribute('class') || '').split(/\s+/).filter(Boolean); }
  get classList() {
    const el = this;
    return {
      contains: (c) => el._cls().includes(c),
      add: (...cs) => { const l = el._cls(); for (const c of cs) if (!l.includes(c)) l.push(c); el.setAttribute('class', l.join(' ')); },
      remove: (...cs) => { el.setAttribute('class', el._cls().filter(c => !cs.includes(c)).join(' ')); },
      toggle: (c, force) => { const has = el._cls().includes(c), on = force === undefined ? !has : !!force; if (on && !has) el.classList.add(c); if (!on && has) el.classList.remove(c); return on; },
    };
  }
  get dataset() {
    const el = this;
    return this._ds || (this._ds = new Proxy({}, {
      get: (t, k) => (typeof k === 'string' && el.hasAttribute('data-' + kebab(k)) ? el.getAttribute('data-' + kebab(k)) : undefined),
      set: (t, k, v) => { el.setAttribute('data-' + kebab(k), v); return true; },
      deleteProperty: (t, k) => { el.removeAttribute('data-' + kebab(k)); return true; },
      has: (t, k) => el.hasAttribute('data-' + kebab(k)),
    }));
  }
  get hidden() { return this.hasAttribute('hidden'); } set hidden(v) { if (v) this.setAttribute('hidden', ''); else this.removeAttribute('hidden'); }
  get open() { return this.hasAttribute('open'); } set open(v) { if (v) this.setAttribute('open', ''); else this.removeAttribute('open'); }
  get content() { return this.getAttribute('content') || ''; }
  get disabled() { return this.hasAttribute('disabled'); }
  get type() { return this.getAttribute('type') || (this.tagName === 'INPUT' ? 'text' : ''); }
  get checked() { return this._checked != null ? this._checked : this.hasAttribute('checked'); } set checked(v) { this._checked = !!v; }
  get value() {
    if (this._value != null) return this._value;
    if (this.tagName === 'TEXTAREA') return this.textContent;
    if (this.tagName === 'SELECT') { const os = this.querySelectorAll('option'), o = os.find(x => x.hasAttribute('selected')) || os[0]; return o ? o.value : ''; }
    if (this.tagName === 'OPTION') return this.hasAttribute('value') ? this.getAttribute('value') : this.textContent;
    return this.getAttribute('value') || '';
  }
  set value(v) { this._value = String(v); }
  get validity() { return { badInput: !!this._badInput }; }
  get children() { return this.childNodes.filter(n => n.nodeType === 1); }
  get firstElementChild() { return this.children[0] || null; }
  get nextElementSibling() { const p = this.parentNode; if (!p) return null; const s = p.childNodes; for (let i = s.indexOf(this) + 1; i < s.length; i++) if (s[i].nodeType === 1) return s[i]; return null; }
  get parentElement() { return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null; }
  appendChild(n) { if (n.parentNode) n.parentNode.removeChild(n); n.parentNode = this; this.childNodes.push(n); this.ownerDocument.page.noteAdded(n); return n; }
  insertBefore(n, ref) { if (!ref) return this.appendChild(n); if (n.parentNode) n.parentNode.removeChild(n); const i = this.childNodes.indexOf(ref); n.parentNode = this; this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, n); this.ownerDocument.page.noteAdded(n); return n; }
  removeChild(n) { const i = this.childNodes.indexOf(n); if (i >= 0) this.childNodes.splice(i, 1); n.parentNode = null; return n; }
  prepend(n) { return this.insertBefore(n, this.firstChild); }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  replaceWith(n) { const p = this.parentNode; if (!p) return; p.insertBefore(n, this); p.removeChild(this); }
  insertAdjacentElement(where, el) { if (where === 'afterend' && this.parentNode) this.parentNode.insertBefore(el, this.nextSibling); else if (where === 'beforeend') this.appendChild(el); else if (where === 'afterbegin') this.insertBefore(el, this.firstChild); else if (where === 'beforebegin' && this.parentNode) this.parentNode.insertBefore(el, this); return el; }
  contains(n) { for (let x = n; x; x = x.parentNode) if (x === this) return true; return false; }
  get textContent() { return this.childNodes.map(n => n.textContent).join(''); }
  set textContent(v) { for (const c of this.childNodes) c.parentNode = null; this.childNodes = []; if (String(v) !== '') this.appendChild(new Text(this.ownerDocument, v)); }
  get innerText() { return this.textContent; }
  get innerHTML() { return this.childNodes.map(serialize).join(''); }
  set innerHTML(html) { for (const c of this.childNodes) c.parentNode = null; this.childNodes = []; parseInto(this.ownerDocument, this, String(html)); }
  querySelectorAll(sel) { const groups = parseSel(sel), out = []; const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType !== 1) continue; if (matchGroups(c, groups, this)) out.push(c); walk(c); } }; walk(this); return out; }
  querySelector(sel) { const groups = parseSel(sel); let hit = null; const walk = (n) => { for (const c of n.childNodes) { if (hit || c.nodeType !== 1) continue; if (matchGroups(c, groups, this)) { hit = c; return; } walk(c); } }; walk(this); return hit; }
  matches(sel) { return matchGroups(this, parseSel(sel), null); }
  closest(sel) { const g = parseSel(sel); for (let n = this; n && n.nodeType === 1; n = n.parentNode) if (matchGroups(n, g, null)) return n; return null; }
  getBoundingClientRect() { return { top: 0, bottom: 0, left: 0, right: 0, width: 0, height: 0, x: 0, y: 0 }; }
  getContext() { return /^c-vol/.test(this.getAttribute('id') || '') ? CTX2D_VOL : CTX2D; }
  select() {} setSelectionRange() {}
  focus(opts) { const d = this.ownerDocument; if (!this.isConnected || this.closest('[inert]')) return; d.page.focusLog.push({ el: this, opts: opts || null }); const prev = d.activeElement; if (prev === this) return; if (prev && prev !== d.body) prev.leaving(); d._active = null; if (prev && prev !== d.body) d.page.fire(prev, 'focusout', { relatedTarget: this }); d._active = this; this._atFocus = this.value; d.page.fire(this, 'focusin', {}); }
  blur() { const d = this.ownerDocument; if (d._active !== this) return; this.leaving(); if (d._active !== this) return; d._active = null; d.page.fire(this, 'focusout', {}); }
  // D28: model N (the default) sends no change when the focus leaves; model W sends it first when the value was edited.
  leaving() { const d = this.ownerDocument; if (d.page.blurChange && this.tagName === 'INPUT' && this._atFocus !== undefined && this.value !== this._atFocus) { this._atFocus = this.value; d.page.fire(this, 'change', {}); } }
  click() { this.ownerDocument.page.fire(this, 'click', {}); }
}
function serialize(n) {
  if (n.nodeType === 3) return escText(n.data);
  const tag = n.tagName.toLowerCase(), at = [...n.attrs].map(([k, v]) => ` ${k}="${escText(v).replace(/"/g, '&quot;')}"`).join('');
  return VOID.has(tag) ? `<${tag}${at}>` : `<${tag}${at}>${n.childNodes.map(serialize).join('')}</${tag}>`;
}
const RE_TAG = /[A-Za-z][\w-]*/y, RE_ATTR = /[^\s=>\/]+/y, RE_UNQ = /[^\s>]+/y;
function parseInto(doc, parent, html) {
  const stack = [parent], n = html.length, top = () => stack[stack.length - 1], ws = (c) => c === ' ' || c === '\n' || c === '\t' || c === '\r';
  let i = 0;
  while (i < n) {
    const lt = html.indexOf('<', i);
    if (lt !== i) { const end = lt < 0 ? n : lt; top().appendChild(new Text(doc, decode(html.slice(i, end)))); i = end; continue; }
    if (html.startsWith('<!--', i)) { const e = html.indexOf('-->', i + 4); i = e < 0 ? n : e + 3; continue; }
    if (html[i + 1] === '!') { i = html.indexOf('>', i) + 1 || n; continue; }
    if (html[i + 1] === '/') { const e = html.indexOf('>', i), name = html.slice(i + 2, e).trim().toUpperCase(); for (let k = stack.length - 1; k > 0; k--) if (stack[k].tagName === name) { stack.length = k; break; } i = e < 0 ? n : e + 1; continue; }
    RE_TAG.lastIndex = i + 1; const m = RE_TAG.exec(html);
    if (!m) { top().appendChild(new Text(doc, '<')); i++; continue; }
    const el = new Element(doc, m[0]); let j = i + 1 + m[0].length, selfClose = false;
    while (j < n) {
      while (j < n && ws(html[j])) j++;
      if (html[j] === '>') { j++; break; }
      if (html[j] === '/' && html[j + 1] === '>') { selfClose = true; j += 2; break; }
      RE_ATTR.lastIndex = j; const am = RE_ATTR.exec(html); if (!am) { j++; continue; }
      j += am[0].length; while (j < n && ws(html[j])) j++;
      let val = '';
      if (html[j] === '=') {
        j++; while (j < n && ws(html[j])) j++;
        const q = html[j];
        if (q === '"' || q === "'") { const e = html.indexOf(q, j + 1); val = html.slice(j + 1, e); j = e + 1; } else { RE_UNQ.lastIndex = j; const u = RE_UNQ.exec(html); val = u ? u[0] : ''; j += val.length; }
      }
      el.attrs.set(am[0].toLowerCase(), decode(val));
    }
    top().appendChild(el);
    const t = el.tagName;
    if (t === 'TEXTAREA' || t === 'SCRIPT' || t === 'STYLE') { const close = html.toLowerCase().indexOf('</' + t.toLowerCase(), j), raw = html.slice(j, close < 0 ? n : close); if (raw) el.appendChild(new Text(doc, t === 'TEXTAREA' ? decode(raw) : raw)); i = close < 0 ? n : html.indexOf('>', close) + 1; continue; }
    if (!selfClose && !VOID.has(t.toLowerCase())) stack.push(el);
    i = j;
  }
}
// Selectors: tag, #id, .class, [attr], [attr="v"], :not(...), :scope, descendant and child combinators, lists.
const SEL = new Map();
function parseSel(sel) {
  if (SEL.has(sel)) return SEL.get(sel);
  const s = String(sel).trim(), groups = []; let cur = [], comp = null, comb = null, i = 0;
  const C = () => (comp = comp || { tag: null, id: null, cls: [], attrs: [], not: [], scope: false });
  const flush = () => { if (comp) { cur.push({ comb, c: comp }); comp = null; comb = null; } };
  while (i < s.length) {
    const ch = s[i];
    if (ch === ',') { flush(); groups.push(cur); cur = []; i++; continue; }
    if (/\s|>/.test(ch)) { let j = i, child = false; while (j < s.length && /\s|>/.test(s[j])) { if (s[j] === '>') child = true; j++; } if (comp && s[j] !== ',' && j < s.length) { flush(); comb = child ? '>' : ' '; } i = j; continue; }
    let m;
    if (ch === '#') { m = /^#([\w-]+)/.exec(s.slice(i)); C().id = m[1]; i += m[0].length; continue; }
    if (ch === '.') { m = /^\.([\w-]+)/.exec(s.slice(i)); C().cls.push(m[1]); i += m[0].length; continue; }
    if (ch === '[') { m = /^\[\s*([\w-]+)\s*(?:(\*?=)\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+)))?\s*\]/.exec(s.slice(i)); if (!m) throw new Error('selector not supported: ' + sel); C().attrs.push({ n: m[1].toLowerCase(), op: m[2] || null, v: m[3] != null ? m[3] : m[4] != null ? m[4] : m[5] }); i += m[0].length; continue; }
    if (s.startsWith(':scope', i)) { C().scope = true; i += 6; continue; }
    if (s.startsWith(':not(', i)) { let d = 1, j = i + 5; while (j < s.length && d) { if (s[j] === '(') d++; else if (s[j] === ')') d--; j++; } C().not.push(parseSel(s.slice(i + 5, j - 1))); i = j; continue; }
    if (ch === '*') { C(); i++; continue; }
    m = /^[\w-]+/.exec(s.slice(i)); if (!m) throw new Error('selector not supported: ' + sel);
    C().tag = m[0].toUpperCase(); i += m[0].length;
  }
  flush(); groups.push(cur);
  SEL.set(sel, groups);
  return groups;
}
function matchComp(el, c, scope) {
  if (c.scope && el !== scope) return false;
  if (c.tag && el.tagName !== c.tag) return false;
  if (c.id && el.getAttribute('id') !== c.id) return false;
  if (c.cls.length) { const l = el._cls(); for (const k of c.cls) if (!l.includes(k)) return false; }
  for (const a of c.attrs) { const v = el.getAttribute(a.n); if (v == null || (a.op === '=' && v !== a.v) || (a.op === '*=' && !v.includes(a.v))) return false; }
  for (const g of c.not) if (matchGroups(el, g, scope)) return false;
  return true;
}
function matchParts(el, parts, k, scope) {
  if (!matchComp(el, parts[k].c, scope)) return false;
  if (k === 0) return true;
  if (parts[k].comb === '>') { const p = el.parentNode; return !!p && p.nodeType === 1 && matchParts(p, parts, k - 1, scope); }
  for (let p = el.parentNode; p && p.nodeType === 1; p = p.parentNode) if (matchParts(p, parts, k - 1, scope)) return true;
  return false;
}
function matchGroups(el, groups, scope) { return groups.some(parts => parts.length && matchParts(el, parts, parts.length - 1, scope)); }
class Document extends Node {
  constructor(page) {
    super(null); this.ownerDocument = this; this.page = page; this.nodeType = 9; this._active = null;
    const html = new Element(this, 'html'); html.parentNode = this; this.childNodes = [html]; this.documentElement = html;
    this.head = new Element(this, 'head'); this.body = new Element(this, 'body');
    html.childNodes = [this.head, this.body]; this.head.parentNode = html; this.body.parentNode = html;
  }
  get activeElement() { const a = this._active; return a && a.isConnected ? a : this.body; }
  get visibilityState() { return this.page.visible ? 'visible' : 'hidden'; }
  get hidden() { return !this.page.visible; }
  get scrollingElement() { return this.documentElement; }
  querySelector(s) { return this.documentElement.matches(s) ? this.documentElement : this.documentElement.querySelector(s); }
  querySelectorAll(s) { return (this.documentElement.matches(s) ? [this.documentElement] : []).concat(this.documentElement.querySelectorAll(s)); }
  getElementById(id) { const walk = (n) => { for (const c of n.childNodes) { if (c.nodeType !== 1) continue; if (c.getAttribute('id') === id) return c; const r = walk(c); if (r) return r; } return null; }; return walk(this); }
  createElement(t) { return new Element(this, t); }
  createTextNode(t) { return new Text(this, t); }
  execCommand() { return false; }
  elementFromPoint() { return null; }
}

// ---------- The world: one clock, one origin's localStorage, tabs and the pages loaded in them ----------
const T0 = new Date(2026, 10, 16, 9, 0, 0).getTime(); // a Monday morning, the phone's local time
const BOOT = new vm.Script('(function (g) { g.window = g; g.self = g; g.top = g; g.parent = g; const RD = g.Date, now = g.__now; class D extends RD { constructor(...a) { if (a.length) super(...a); else super(now()); } static now() { return now(); } } g.Date = D; })(this);');
const drain = () => new Promise(r => setImmediate(r)); // every microtask queued so far, and the ones they queue, run first
let WORLDS = [];
class World {
  constructor() { this.now = T0; this.perf = 5000; this.step = 50; this.seq = 0; this.tasks = []; this.tabs = []; this.pages = []; this.local = new Map(); WORLDS.push(this); }
  timer(page, fn, ms, args, repeat) { const id = ++this.seq, d = Math.max(0, Number(ms) || 0); this.tasks.push({ id, at: this.now + d, seq: id, fn: () => fn(...(args || [])), page, every: repeat ? Math.max(1, d) : 0 }); return id; }
  clear(id) { const i = this.tasks.findIndex(t => t.id === id); if (i >= 0) this.tasks.splice(i, 1); }
  storageFor(page) {
    const w = this;
    return {
      getItem: (k) => (w.local.has(String(k)) ? w.local.get(String(k)) : null),
      setItem: (k, v) => w.write(page, String(k), String(v)),
      removeItem: (k) => w.write(page, String(k), null),
      key: (i) => [...w.local.keys()][i] || null,
      get length() { return w.local.size; },
    };
  }
  write(page, k, v) {
    if (!page.alive) return;
    const old = this.local.has(k) ? this.local.get(k) : null;
    if (v == null) this.local.delete(k); else this.local.set(k, v);
    page.writes.push({ k, at: this.now });
    if (old === v) return; // a browser sends no event for a value that did not change
    for (const t of this.tabs) { const p = t.page; if (p && p !== page && p.alive) this.timer(p, () => { p.storageEvents++; p.fire(p.win, 'storage', { key: k, oldValue: old, newValue: v, bubbles: false }); }, 0); }
  }
  async run(until) {
    for (let guard = 0; guard < 200000; guard++) {
      if (guard === 199999) throw new Error('the clock took 200000 steps without settling: a timer that re-arms itself, or days jumped over a running interval'); // it used to stop here in silence, the timers left unrun (C1P13-03)
      await drain();
      let reloaded = false;
      for (const t of this.tabs) if (t.page && t.page.alive && t.page.reloadAsked) { t.reload(); reloaded = true; }
      if (reloaded) continue;
      let best = null;
      for (const t of this.tasks) if (t.at <= until && (!best || t.at < best.at || (t.at === best.at && t.seq < best.seq))) best = t;
      if (!best) break;
      this.tasks.splice(this.tasks.indexOf(best), 1);
      if (best.at > this.now) { this.perf += best.at - this.now; this.now = best.at; }
      if (best.page && !best.page.alive) continue;
      if (best.every) { best.at += best.every; best.seq = ++this.seq; this.tasks.push(best); }
      best.page.guard(best.fn);
    }
    if (until > this.now) { this.perf += until - this.now; this.now = until; }
  }
  settle() { return this.run(this.now); }
  advance(ms) { return this.run(this.now + ms); }
  raw() { return this.local.get(KEY) || null; }
  stored() { const r = this.raw(); return r ? READER.Engine.sanitizeState(JSON.parse(r), { trusted: true }) : null; }
  tab(name, opts) { const t = new Tab(this, name, opts || {}); this.tabs.push(t); return t; }
}
class Tab {
  constructor(world, name, opts) { this.world = world; this.name = name; this.opts = opts; this.session = memStore(); this.loads = 0; this.visible = opts.visible !== false; this.page = null; }
  async open() { this.page = new Page(this); await this.world.settle(); return this.page; }
  reload() { const old = this.page; old.unload(); this.page = new Page(this); }
}
function memStore() { const m = new Map(); return { getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null), setItem: (k, v) => { m.set(String(k), String(v)); }, removeItem: (k) => { m.delete(String(k)); }, clear: () => m.clear(), get length() { return m.size; } }; }
class Page {
  constructor(tab) {
    const w = this.world = tab.world, page = this, o = tab.opts;
    this.tab = tab; w.pages.push(this); this.load = ++tab.loads; this.name = tab.name + (this.load > 1 ? ' (load ' + this.load + ')' : '');
    this.alive = true; this.visible = tab.visible; this.reloadAsked = false;
    this.blurChange = process.env.BLUR_MODEL === 'W';
    this.toasts = []; this.errors = []; this.focusLog = []; this.writes = []; this.storageEvents = 0; this.downloads = []; this.blobUrls = 0;
    this.doc = new Document(this);
    if (o.build) { const m = new Element(this.doc, 'meta'); m.setAttribute('name', 'readyset-build'); m.setAttribute('content', o.build); this.doc.head.appendChild(m); }
    if (o.built != null) { const m = new Element(this.doc, 'meta'); m.setAttribute('name', 'readyset-built'); m.setAttribute('content', o.built); this.doc.head.appendChild(m); }
    this.doc.body.innerHTML = BODY;
    this.winL = new Listeners();
    const win = {
      __now: () => w.now,
      console: { log() {}, warn() {}, info() {}, debug() {}, error: (...a) => page.errors.push(new Error('console.error: ' + a.join(' '))) },
      setTimeout: (fn, ms, ...a) => w.timer(page, fn, ms, a, false), clearTimeout: (id) => w.clear(id),
      setInterval: (fn, ms, ...a) => w.timer(page, fn, ms, a, true), clearInterval: (id) => w.clear(id),
      requestAnimationFrame: (fn) => w.timer(page, () => fn(w.perf), 16, [], false), cancelAnimationFrame: (id) => w.clear(id),
      queueMicrotask: (fn) => queueMicrotask(() => { if (page.alive) page.guard(fn); }),
      document: this.doc, localStorage: w.storageFor(this), sessionStorage: tab.session,
      location: { hash: '', protocol: o.protocol || 'file:', pathname: '/readyset/index.html', origin: 'http://localhost', href: 'http://localhost/readyset/index.html', reload: () => { page.reloadAsked = true; } },
      navigator: Object.assign({ userAgent: 'app_behaviour' }, o.navigator ? o.navigator(page) : {}),
      performance: { now: () => w.perf, getEntriesByType: () => [] },
      screen: { width: 393, height: 852 }, innerWidth: 393, innerHeight: 852, scrollX: 0, scrollY: 0, scrollTo() {}, devicePixelRatio: 1,
      matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
      getComputedStyle: () => ({ getPropertyValue: () => '', paddingTop: '0px', paddingBottom: '0px' }),
      addEventListener: (t, f, op) => page.winL.add(t, f, op), removeEventListener: (t, f, op) => page.winL.remove(t, f, op),
      URL: { createObjectURL: () => { page.blobUrls++; return 'blob:readyset/' + page.blobUrls; }, revokeObjectURL() {} },
      Blob, File,
      fetch: o.fetch ? (u, init) => o.fetch(String(u), init, page) : () => Promise.reject(new TypeError('offline')),
      AbortSignal: {},
    };
    if (o.claude) win.claude = o.claude(page);
    if (o.picker) win.showSaveFilePicker = (opt) => o.picker(opt, page);
    if (o.globals) Object.assign(win, o.globals(page)); // browser objects a test stands in for (Notification)
    this.win = win;
    vm.createContext(win);
    BOOT.runInContext(win);
    for (const s of CODE) s.runInContext(win);
  }
  guard(fn) { try { fn(); } catch (e) { this.errors.push(e); } }
  noteAdded(n) { if (n.nodeType === 1 && n.classList.contains('toast')) this.toasts.push(n.textContent); if (n.nodeType === 1 && n.tagName === 'A' && (n.download || n.hasAttribute('download'))) this.downloads.push(n.download || n.getAttribute('download')); }
  fire(target, type, props) {
    // A browser sends no click to a disabled control or anything inside one, from a tap or from el.click() (C1P10).
    if (type === 'click' && target && target.closest && target.closest('button[disabled], input[disabled], select[disabled], textarea[disabled]')) return { type, target, defaultPrevented: false, dropped: true };
    // Nor into inert content (the body of a folded card): the tap never arrives (C1P13-01).
    if (type === 'click' && target && target.closest && target.closest('[inert]')) return { type, target, defaultPrevented: false, dropped: true };
    const ev = Object.assign({ type, target, isTrusted: false, bubbles: true, defaultPrevented: false, timeStamp: this.world.perf, clientX: 0, clientY: 0 }, props);
    if (type === 'change' && target && target.tagName === 'INPUT') target._atFocus = target.value;
    let stop = false; ev.preventDefault = () => { ev.defaultPrevented = true; }; ev.stopPropagation = () => { stop = true; }; ev.stopImmediatePropagation = ev.stopPropagation;
    const chain = [];
    if (target === this.win) chain.push(this.winL);
    else { for (let n = target; n; n = n.parentNode) chain.push(n._l); if (target.isConnected) chain.push(this.winL); }
    const call = (L, capture, cur) => { const l = L.ls[type]; if (!l) return; for (const x of l.slice()) { if (stop) return; if (x.capture !== capture) continue; if (x.once) L.remove(type, x.fn, x.capture); ev.currentTarget = cur; this.guard(() => x.fn.call(cur, ev)); } };
    for (let k = chain.length - 1; k > 0 && !stop; k--) call(chain[k], true, k === chain.length - 1 && target !== this.win ? this.win : null);
    call(chain[0], true, target); if (!stop) call(chain[0], false, target);
    if (ev.bubbles) for (let k = 1; k < chain.length && !stop; k++) call(chain[k], false, null);
    // The browser's own default actions the app relies on: a tap on a summary opens its row.
    if (type === 'click' && !ev.defaultPrevented && target.closest) { const sm = target.closest('summary'), d = sm && sm.parentElement; if (d && d.tagName === 'DETAILS') { d.open = !d.open; this.world.timer(this, () => this.fire(d, 'toggle', { bubbles: false }), 0); } }
    return ev;
  }
  unload() { this.fire(this.win, 'pagehide', { bubbles: false }); if (this.visible) { this.visible = false; this.fire(this.doc, 'visibilitychange', {}); } this.alive = false; this.world.tasks = this.world.tasks.filter(t => t.page !== this); }
  $(sel) { return this.doc.querySelector(sel); }
  $$(sel) { return this.doc.querySelectorAll(sel); }
  el(x) { const e = typeof x === 'string' ? this.$(x) : x; if (!e) throw new Error(`${this.name}: nothing matches ${x}`); return e; }
  sheet() { return this.$('#overlay .sheet'); }
  get active() { return this.doc.activeElement; }
  // The element a step acts on, reached as a person reaches it: a folded card is opened by its header first (its body is
  // inert and unseen until then), and what is still inert after that takes no tap and no key (C1P13-01).
  async reach(x) {
    let e = this.el(x); const sec = e.closest('.fold.closed');
    if (sec && e.closest('.fold-body')) { this.el(sec.querySelector('.fold-head')).click(); await this.world.settle(); if (typeof x === 'string') e = this.el(x); }
    if (e.closest('[inert]')) throw new Error(`${this.name}: ${typeof x === 'string' ? x : e.tagName} is inside inert content: nothing reaches it`);
    return e;
  }
  // What a browser would not take: an option the select does not have, or text in a number field (it reads as empty) (C1P13-02).
  fits(e, v) {
    if (e.tagName === 'SELECT' && !e.querySelectorAll('option').some(o => o.value === String(v))) throw new Error(`${this.name}: ${e.id || 'the select'} has no option "${v}"`);
    if (e.type === 'number' && String(v) !== '' && !isFinite(Number(v))) throw new Error(`${this.name}: "${v}" is not a number: the number field ${e.id} would read as empty`);
  }
  async click(x) { await this.world.advance(this.world.step); (await this.reach(x)).click(); await this.world.settle(); }
  async tap(x) { await this.world.advance(this.world.step); const e = await this.reach(x); this.fire(e, 'pointerdown', { isTrusted: true }); e.click(); await this.world.settle(); } // a real tap: pointerdown first (trusted), then the click
  // A tap the browser vouches for (isTrusted), at a place on the screen, `after` ms from now: the only kind the
  // app's guards see (the double-tap guard and the quiet window after the screen changes under the finger).
  async trustedTap(x, at, after) { await this.world.advance(after != null ? after : this.world.step); const e = await this.reach(x); this.fire(e, 'pointerdown', { isTrusted: true, clientX: at[0], clientY: at[1] }); this.fire(e, 'click', { isTrusted: true, clientX: at[0], clientY: at[1], timeStamp: this.world.perf }); await this.world.settle(); }
  async type(x, v) { await this.world.advance(this.world.step); const e = await this.reach(x); this.fits(e, v); e.focus(); e.value = v; this.fire(e, 'input', {}); await this.world.settle(); }
  async change(x, v, keepFocus) { await this.world.advance(this.world.step); const e = await this.reach(x); this.fits(e, v); e.focus(); e.value = v; this.fire(e, 'input', {}); this.fire(e, 'change', {}); if (!keepFocus) e.blur(); await this.world.settle(); }
  async blur() { const a = this.doc._active; if (a) a.blur(); await this.world.settle(); }
  async show(on) { this.visible = on; this.tab.visible = on; this.fire(this.doc, 'visibilitychange', {}); await this.world.settle(); }
  focusAs(x) { this.el(x).focus(); this.focusLog.pop(); }
  async fastTap(x, at, after) { await this.world.advance(after != null ? after : this.world.step); const b = await this.reach(x), efp = this.doc.elementFromPoint; this.doc.elementFromPoint = () => b; this.fire(b, 'touchstart', { touches: [{ clientX: at[0], clientY: at[1] }] }); const ev = this.fire(b, 'touchend', { changedTouches: [{ clientX: at[0], clientY: at[1] }], touches: [] }); this.doc.elementFromPoint = efp; await this.world.settle(); return ev.defaultPrevented; }
  toasted(re) { return this.toasts.some(t => (re instanceof RegExp ? re.test(t) : t === re)); }
}
const READER = (() => { const c = { console }; vm.createContext(c); new vm.Script('this.window = this;').runInContext(c); for (const s of CODE.slice(0, 3)) s.runInContext(c); return c; })();
const E = READER.Engine;

// ---------- Fixtures and the steps of a session ----------
// A program as stored on the phone: 365 / 255 / 425, Peak on, then whatever the test needs.
function seed(world, program, settings, extra, mod) {
  const st = E.sanitizeState(Object.assign({ lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, setupDone: true, migratedV2: true, settings: Object.assign({ includePeak: true }, settings || {}), program: Object.assign({ startedAt: '2026-09-01' }, program || {}) }, extra || {}), { trusted: true });
  if (mod) mod(st);
  st.updatedAt = world.now - 60000;
  world.local.set(KEY, JSON.stringify(st));
  return st;
}
async function checkin(p, color) {
  await p.click('[data-action="checkin"]');
  const sore = color === 'red' ? 4 : 1, v = color === 'red' ? 1 : 5;
  for (const g of ['legs', 'push', 'hinge']) { const b = p.$(`[data-action="ci"][data-k="g:${g}"][data-v="${sore}"]`); if (b) await p.click(b); }
  for (const k of ['sleep', 'energy', 'motivation']) await p.click(`[data-action="ci"][data-k="${k}"][data-v="${v}"]`);
  await p.click('[data-action="ci-submit"]');
}
async function start(p, color, mode) { await checkin(p, color || 'green'); if (mode) { const c = p.$(`[data-action="ci-choice"][data-v="${mode}"]`); if (c) await p.click(c); } await p.click('[data-action="start-session"]'); }
const cur = (w) => w.stored().current;
const workIdx = (ex) => ex.sets.map((x, i) => (x.kind === 'work' ? i : -1)).filter(i => i >= 0);
const doneBtn = (ei, si) => `#main button[data-action="done"][data-ei="${ei}"][data-si="${si}"]`;
async function logSet(p, ei, si, o) {
  o = o || {};
  if (o.w != null) await p.change(`#w-${ei}-${si}`, String(o.w));
  if (o.r != null) await p.change(`#r-${ei}-${si}`, String(o.r));
  await p.click(doneBtn(ei, si));
  const sh = p.sheet();
  if (sh && sh.querySelector('.rpegrid')) await p.click(sh.querySelector(`[data-action="rpe-pick"][data-v="${o.rpe != null ? o.rpe : 'skip'}"]`));
}
async function finish(p, diff) {
  await p.click('[data-action="finish-lifting"]');
  if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]');
  await p.click(`[data-action="post-diff"][data-v="${diff || 2}"]`);
  await p.click('[data-action="post-next"]');
}
async function skipDay(p) { await p.click('[data-action="skip-session"]'); await p.click('[data-action="skip-session"]'); }
async function openBackfill(p, mode) { await p.click('[data-action="backfill-open"]'); if (mode && p.$('#bf-mode')) await p.change('#bf-mode', mode); await p.click('[data-action="backfill-start"]'); }
const iso = (t) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

const TESTS = [];
function test(name, fn) { TESTS.push({ name, fn }); }

// ---------- 1. Finishing a session, the week review and the block end ----------
test('completeSession and afterSession', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  await start(p, 'green');
  let c = cur(w);
  expect(c && c.phase === 'lift' && c.dayIdx === 0 && c.mode === 'full', 'a green check-in opens the planned session', c && { phase: c.phase, mode: c.mode });
  const sq = c.exercises[0], wi = workIdx(sq);
  for (const si of wi) await logSet(p, 0, si, { rpe: sq.sets[si].rpeTarget });
  expect(!!p.$('#timer'), 'a ticked set starts the rest bar');
  c = cur(w);
  expect(wi.every(si => c.exercises[0].sets[si].done && c.exercises[0].sets[si].rpe === sq.sets[si].rpeTarget), 'each tick and rating is stored at once', c.exercises[0].sets.map(x => [x.done, x.rpe]));
  await finish(p, 2);
  const st = w.stored(), s = st.sessions[st.sessions.length - 1];
  expect(!st.current && st.sessions.length === 1, 'Save session stores the session and closes it', { current: !!st.current, n: st.sessions.length });
  expect(s && s.dayIdx === 0 && !s.phase && s.savedAt > 0 && s.post.difficulty === 2 && !s.cardio, 'the stored session: its day, no phase, saved time, difficulty, and no cardio on it', s && { dayIdx: s.dayIdx, phase: s.phase, post: s.post, cardio: s.cardio });
  expect(wi.every(si => s.exercises[0].sets[si].done && s.exercises[0].sets[si].actualReps === sq.sets[si].reps && s.exercises[0].sets[si].rpe === sq.sets[si].rpeTarget), 'its sets, as logged', s.exercises[0].sets.map(x => [x.done, x.actualReps, x.rpe]));
  expect(s.calibrated === true && s.calib && Array.isArray(s.calib.squat), 'the session was read by the calibration', s.calib);
  expect(st.program.dayIdx === 1 && st.program.week === 1, 'the plan moves to the next day', st.program);
  expect(!p.$('#timer') && !st.timer, 'the rest bar is gone after the session');
  await skipDay(p); await skipDay(p);
  expect(w.stored().program.dayIdx === 3, 'two skipped days move it on too', w.stored().program.dayIdx);
  await start(p, 'green'); await finish(p, 2);
  const st2 = w.stored();
  expect(st2.program.week === 2 && st2.program.dayIdx === 0, 'the last day of the week moves to week 2', st2.program);
  expect(st2.lastReport && st2.lastReport.title === 'Week 1 review', 'and runs the week review', st2.lastReport && st2.lastReport.title);
  expect(st2.sessions.length === 4 && st2.sessions.filter(x => x.skipped).length === 2, 'two sessions and two skips are on record', st2.sessions.map(x => !!x.skipped));
  // The block end: the last day of the Build deload.
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 5, dayIdx: 3, macroPos: 0, variantSet: 'A' });
  const q = await w2.tab('A').open();
  await start(q, 'green'); await finish(q, 1);
  const st3 = w2.stored();
  expect(st3.lastReport && st3.lastReport.title === 'Build block complete', 'the last day of a block runs the block-end review', st3.lastReport && st3.lastReport.title);
  expect(st3.lastReport.lines.some(l => /^Next up: Build block/.test(l)) && st3.program.blockIdx === 0 && st3.program.macroPos === 1 && st3.program.variantSet === 'B' && st3.program.week === 1, 'and moves to the next block of the macro', { lines: st3.lastReport.lines, P: st3.program });
  // A past session dated before a skip that is already on record goes in time order.
  const w3 = new World(); seed(w3, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const r = await w3.tab('A').open();
  await skipDay(r);
  await r.click('[data-action="backfill-open"]'); await r.change('#bf-date', iso(w3.now - 2 * 864e5)); await r.click('[data-action="backfill-start"]'); await finish(r, 2);
  const st4 = w3.stored(), ts = JSON.parse(w3.raw()).sessions.map(x => x.ts); // as written (a reload sorts them, the open page does not)
  expect(st4.sessions.length === 2 && st4.sessions[0].backfill && st4.sessions[1].skipped && ts[0] < ts[1], 'the log stays in time order', st4.sessions.map(x => [x.date, !!x.skipped]));
  expect(st4.undo && /^Logged Bench day for /.test(st4.undo.label) && st4.program.dayIdx === 2, 'a past session moves the plan on and can be undone', st4.undo && st4.undo.label);
  await r.click('[data-action="undo"]');
  const st5 = w3.stored();
  expect(st5.sessions.length === 1 && st5.sessions[0].skipped && st5.program.dayIdx === 1, 'Undo takes the past session back off', st5.sessions.map(x => !!x.skipped));
});

// ---------- 2. A14-C1-01: a test logged after the fact keeps its result ----------
test('backfill in a test week (C1-01)', async () => {
  const w = new World(); seed(w, { blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4 });
  const A = w.tab('A');
  // A past session whose mode came back as "light": the old screen offered it, and a reload restores it.
  A.session.setItem('rs-ui', JSON.stringify({ checkin: null, backfill: { date: iso(w.now - 864e5), mode: 'light' } }));
  const p = await A.open();
  expect(!!p.$('[data-action="backfill-start"]'), 'the past-session card is back after the reload');
  expect(!p.$('#bf-mode'), 'a test week offers no mode for a past session', !!p.$('#bf-mode'));
  if (p.$('#bf-mode')) await p.change('#bf-mode', 'light');
  await p.click('[data-action="backfill-start"]');
  const c = cur(w), sq = c.exercises[0], top = sq.sets.findIndex(x => x.open);
  expect(c.backfill && c.isTest && c.mode === 'full', 'the past test session is logged as planned, not light', { backfill: c.backfill, isTest: c.isTest, mode: c.mode });
  expect(top >= 0, 'the test day has its top single');
  await logSet(p, 0, top, { w: 385, rpe: 9 });
  await finish(p, 2);
  const s = w.stored().sessions[0];
  expect(s.backfill && s.isTest && s.mode === 'full' && s.exercises[0].sets[top].done && s.exercises[0].sets[top].actualW === 385, 'stored: a full test session with the 385 single', { mode: s.mode, set: s.exercises[0].sets[top] });
  await skipDay(p); await skipDay(p); await skipDay(p);
  const st = w.stored();
  expect(st.lastReport && /Peak & Test block complete/.test(st.lastReport.title), 'the test week ends with the block review', st.lastReport && st.lastReport.title);
  expect(st.lifts.squat.oneRM >= 385, 'the test single sets the squat max', st.lifts.squat.oneRM);
  expect(st.lastReport.lines.some(l => /^Squat 1RM 365 -> /.test(l)) && !st.lastReport.lines.some(l => /Squat: no data this block/.test(l)), 'the review says so', st.lastReport.lines);
});

// ---------- 3. A14-R1-01: a past light day in a two-red week is that one bad week ----------
test('backfill in a two-red week (R1-01)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  await start(p, 'red', 'light'); await finish(p, 3);
  w.now += 864e5;
  await start(p, 'red', 'light');
  expect(w.stored().program.lightRestOfWeek === true, 'the second red check-in makes the rest of the week light');
  await finish(p, 3);
  w.now += 2 * 864e5;
  await p.click('[data-action="backfill-open"]');
  expect(p.$('#bf-mode') && p.$('#bf-mode').value === 'light', 'a past session in that week defaults to light', p.$('#bf-mode') && p.$('#bf-mode').value);
  await p.change('#bf-date', iso(w.now - 864e5)); await p.click('[data-action="backfill-start"]'); await finish(p, 3);
  await openBackfill(p, 'light'); await finish(p, 3);
  const st = w.stored(), [a, b, c, d] = st.sessions;
  expect(st.sessions.length === 4 && c.backfill && d.backfill && c.mode === 'light' && d.mode === 'light', 'two days logged after the fact, light', st.sessions.map(x => [x.mode, !!x.backfill]));
  expect(c.forcedLight === true && d.forcedLight === true, 'both are marked as forced light by the two-red rule', [c.forcedLight, d.forcedLight]);
  expect(!a.forcedLight && !b.forcedLight, 'the two red days themselves were chosen light, not forced');
  expect(st.lastReport && st.lastReport.title === 'Week 2 review' && st.lastReport.lines.some(l => /two red check-ins this week/.test(l)), 'the week review names the two red check-ins', st.lastReport);
  expect(!st.lastReport.lines.some(l => /light sessions this block/.test(l)) && (st.program.volumeDial || 0) === 0, 'and does not read them as chronic fatigue (the dial stays)', { lines: st.lastReport.lines, dial: st.program.volumeDial });
  // The same week lived: a check-in after the two reds runs light and is marked the same way.
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
  const q = await w2.tab('A').open();
  await start(q, 'red', 'light'); await finish(q, 3); await start(q, 'red', 'light'); await finish(q, 3);
  await start(q, 'green'); await finish(q, 2);
  const live = w2.stored().sessions[2];
  expect(live.mode === 'light' && live.forcedLight === true && !live.backfill, 'a live day after two reds is forced light too', { mode: live.mode, forced: live.forcedLight });
  // The second red day discarded instead: the light rest of the week goes with it.
  const w3 = new World(); seed(w3, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
  const r = await w3.tab('A').open();
  await start(r, 'red', 'light'); await finish(r, 3); await start(r, 'red', 'light');
  expect(w3.stored().program.lightRestOfWeek === true, 'the second red day is open: the week runs light');
  await r.click('[data-action="abandon"]'); await r.click('[data-action="abandon-confirm"]');
  const st3 = w3.stored();
  expect(!st3.current && st3.program.lightRestOfWeek === false && !st3.log.some(l => /Second red check-in/.test(l.msg)), 'discarding it takes the light week and its log line back', { light: st3.program.lightRestOfWeek, log: st3.log.map(l => l.msg) });
});

// ---------- 4. Edit, delete and Undo ----------
test('edit, delete and Undo restore exactly', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, mesoCount: 1 }, null, null, (st) => { for (const l of ['squat', 'bench', 'deadlift']) st.lifts[l].ratedAtBlockStart = 0; }); // the block began with a block change, as every block after the first does
  const p = await w.tab('A').open();
  await start(p, 'green');
  const sq = cur(w).exercises[0], wi = workIdx(sq);
  for (const si of wi) await logSet(p, 0, si, { rpe: 7.5 });
  await finish(p, 2);
  w.now += 864e5;
  await start(p, 'green');
  const bp = cur(w).exercises[0];
  for (const si of workIdx(bp)) await logSet(p, 0, si, { rpe: 7.5 });
  await finish(p, 2);
  await p.click('[data-action="dismiss-report"]');
  const before = w.stored(), id = before.sessions[0].id;
  const pick = (s) => canon({ program: s.program, lifts: s.lifts, learned: s.learned, acc: s.acc, lastReport: s.lastReport, log: s.log, sessions: s.sessions, settings: s.settings, current: s.current });
  // Edit: one set of the squat day was really two reps short.
  await p.click('#tabbar [data-view="history"]');
  await openRow(p, id);
  await p.click(`[data-action="edit-session"][data-id="${id}"]`);
  expect(cur(w) && cur(w).phase === 'edit' && cur(w).editOf === id, 'Edit opens the logged session', cur(w) && cur(w).phase);
  const si = wi[wi.length - 1];
  await p.change(`#r-0-${si}`, String(sq.sets[si].reps - 2));
  await p.click('[data-action="edit-save"]');
  const ed = w.stored(), es = ed.sessions.find(x => x.id === id);
  expect(!ed.current && es.edited && es.exercises[0].sets[si].actualReps === sq.sets[si].reps - 2, 'the edit is stored', es && es.exercises[0].sets[si]);
  expect(ed.lastReport && ed.lastReport.title === 'Session edited' && ed.undo, 'it is explained and can be undone', ed.lastReport && ed.lastReport.title);
  expect(ed.lastReport.lines.some(l => /^Maxes re-read from this block's 2 sessions/.test(l)) && ed.lifts.squat.est !== before.lifts.squat.est, 'the edit re-read the block', ed.lastReport.lines);
  await p.click('[data-action="undo"]');
  const back = w.stored();
  expect(pick(back) === pick(before), 'Undo puts everything back as it was before the edit', diffKeys(before, back));
  expect(!back.undo && p.toasted(/^Undone: Edited/), 'and says so');
  // Delete.
  await openRow(p, id);
  await p.click(`[data-action="delete-session"][data-id="${id}"]`);
  await p.click(`[data-action="delete-session"][data-id="${id}"][data-sure="1"]`);
  const del = w.stored();
  expect(del.sessions.length === 1 && !del.sessions.some(x => x.id === id), 'Delete removes the session', del.sessions.map(x => x.id));
  expect(del.lastReport && del.lastReport.title === 'Session deleted', 'and re-reads the block');
  await p.click('[data-action="undo"]');
  const back2 = w.stored();
  expect(pick(back2) === pick(before), 'Undo puts the deleted session and the maxes back exactly', diffKeys(before, back2));
});
// A session's date moved to before the last max reset no longer counts, so the block is re-read
// without it; the max it had lowered comes back (C1P2-04).
test('an edit that moves a session out of the block re-reads the block without it (C1P2-04)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, mesoCount: 1, calibBaseTs: w.now - 1000 }, null, null, (st) => { for (const l of ['squat', 'bench', 'deadlift']) st.lifts[l].ratedAtBlockStart = 0; });
  const p = await w.tab('A').open();
  await start(p, 'green');
  const sq = cur(w).exercises[0];
  for (const si of workIdx(sq)) { if (!p.$(doneBtn(0, si))) break; await logSet(p, 0, si, { rpe: 10 }); } // the fatigue stop may cut the last sets
  await finish(p, 2);
  const logged = w.stored(), id = logged.sessions[0].id;
  expect(logged.lifts.squat.oneRM < 365, 'RPE 10 on every squat set lowers the max', logged.lifts.squat.oneRM);
  await p.click('#tabbar [data-view="history"]');
  await openRow(p, id);
  await p.click(`[data-action="edit-session"][data-id="${id}"]`);
  await p.change('#edit-date', iso(w.now - 2 * 864e5));
  await p.click('[data-action="edit-save"]');
  const ed = w.stored();
  expect(ed.sessions[0].ts < ed.program.calibBaseTs, 'the session now predates the max reset', [ed.sessions[0].ts, ed.program.calibBaseTs]);
  expect(ed.lifts.squat.oneRM === 365 && ed.lastReport.lines.some(l => /^Maxes re-read from this block's 0 sessions: Squat \d/.test(l)), 'the block is re-read without it, and the max comes back', { rm: ed.lifts.squat.oneRM, lines: ed.lastReport.lines });
  await p.click('[data-action="undo"]');
  const back = w.stored();
  expect(back.lifts.squat.oneRM === logged.lifts.squat.oneRM && back.sessions[0].date === logged.sessions[0].date, 'Undo puts the session and the lowered max back', { rm: back.lifts.squat.oneRM });
});
async function openRow(p, id) { const d = p.el(`.session-item[data-id="${id}"]`); if (!d.open) await p.click(d.querySelector(':scope > summary')); }
function diffKeys(a, b) { const out = []; for (const k of ['program', 'lifts', 'learned', 'acc', 'lastReport', 'log', 'sessions', 'settings', 'current']) if (canon(a[k]) !== canon(b[k])) out.push(k); return out; }

// ---------- 5. Two windows ----------
async function twoWindows(opts) {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, null, opts && opts.extra);
  const A = w.tab('A', opts && opts.tab), B = w.tab('B', opts && opts.tab);
  const a = await A.open();
  await start(a, 'green');
  const b = await B.open();
  return { w, A, B, a, b, sq: cur(w).exercises[0] };
}
const writesOf = (p) => p.writes.filter(x => x.k === KEY).length;
test('two windows: a window that is behind never writes, and reloads when used', async () => {
  const { w, A, B, a, b, sq } = await twoWindows();
  const wi = workIdx(sq);
  await logSet(b, 0, wi[0]);
  const bytes = w.raw();
  expect(cur(w).exercises[0].sets[wi[0]].done, 'window B ticked a set');
  expect(a.toasted('Changed in another ReadySet window. This one reloads when you use it.'), 'window A is told it is behind', a.toasts);
  const aw = writesOf(a);
  await a.click(doneBtn(0, wi[1])); // a scripted click: the handler runs, the save must not
  if (a.sheet()) await a.click('#overlay [data-action="rpe-pick"][data-v="skip"]');
  if (a.$('[data-action="timer-stop"]')) await a.click('[data-action="timer-stop"]');
  await a.click(`button[data-action="ex-fold"][data-ei="0"]`);
  await a.type('#sess-notes', 'abc'); await w.advance(1000);
  a.fire(a.win, 'pagehide', { bubbles: false }); await w.settle();
  expect(writesOf(a) === aw && w.raw() === bytes, 'nothing the behind window does is written: tick, rest bar, fold, notes, closing', { writes: writesOf(a) - aw, same: w.raw() === bytes });
  expect(!a.$$('button').some(x => /Finish here|take over/i.test(x.textContent)) && !a.$('[data-action*="takeover"]'), 'no takeover is offered');
  a.fire(a.$('#main'), 'pointerdown', { isTrusted: false }); a.fire(a.doc.body, 'keydown', { isTrusted: false, key: 'Enter' }); await w.settle();
  expect(A.loads === 1, 'a scripted pointer or key event does not reload it', A.loads);
  await a.tap('#main [data-action="ex-fold"][data-ei="0"]');
  expect(A.loads === 2 && A.page !== a && A.page.alive, 'the first real tap reloads it', A.loads);
  const a2 = A.page;
  expect(a2.toasted('Reloaded with the changes from your other ReadySet window.'), 'and says why', a2.toasts);
  expect(a2.$(doneBtn(0, wi[0])) && a2.$(doneBtn(0, wi[0])).getAttribute('aria-label').startsWith('Undo set:') && a2.$(doneBtn(0, wi[1])).getAttribute('aria-label').startsWith('Set done:'), 'the reloaded window shows B\'s set, and its own tick was not kept');
  expect(w.raw() === bytes && b.storageEvents === 0 && B.loads === 1, 'the reload wrote nothing, and B was never disturbed', { same: w.raw() === bytes, bEvents: b.storageEvents });
  expect(writesOf(a) === aw, 'the old page wrote nothing on its way out');
});
test('two windows: the same time with other bytes is newer; older copies and own bytes are not', async () => {
  const { w, a, b, sq } = await twoWindows();
  const t0 = JSON.parse(w.raw()).updatedAt;
  await b.type('#sess-notes', 'knee fine'); await w.advance(500);
  const raw = JSON.parse(w.raw());
  expect(raw.updatedAt === t0 && raw.current.notes === 'knee fine', 'typed notes are saved without moving the time', { t0, t: raw.updatedAt, notes: raw.current.notes });
  expect(a.toasted(/^Changed in another ReadySet window/), 'a window holding the same time but other bytes is behind', a.toasts);
  await a.click(doneBtn(0, workIdx(sq)[0])); if (a.sheet()) await a.click('#overlay [data-action="rpe-pick"][data-v="skip"]');
  expect(JSON.parse(w.raw()).current.notes === 'knee fine', 'so its next tick cannot put the empty notes back');
  // A lone window and the events it may still get.
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w2.tab('A').open(); await start(p, 'green');
  const wi = workIdx(cur(w2).exercises[0]);
  const ev = (newValue, key) => { p.fire(p.win, 'storage', { key: key || KEY, newValue, bubbles: false }); };
  const older = JSON.parse(w2.raw()); older.updatedAt -= 1000; older.current.notes = 'old';
  ev(w2.raw()); ev('{"updatedAt": 99999999999999}', 'readyset.folds'); ev(JSON.stringify(older)); ev(null); // in that order: after another window's bytes, its own are no longer known
  await w2.settle();
  const n = writesOf(p);
  await logSet(p, 0, wi[0]);
  expect(writesOf(p) > n && cur(w2).exercises[0].sets[wi[0]].done && !p.toasted(/^Changed in another/), 'an older copy, its own bytes, a removal or another key leave the window in step: its tick is written', { writes: writesOf(p) - n });
});
test('two windows: a window with no session reloads at once; a hidden one when it comes back', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'), B = w.tab('B');
  const a = await A.open(), b = await B.open();
  await checkin(b, 'green'); // the check-in's answers are saved
  expect(A.loads === 2 && writesOf(a) === 0, 'a window with no session open reloads at once and writes nothing', { loads: A.loads, writes: writesOf(a) });
  await b.click('[data-action="start-session"]');
  expect(A.loads === 3, 'and again when the session starts', A.loads);
  // B (which started the session) goes to the back; A, reloaded onto it, logs a set.
  await b.show(false);
  expect(writesOf(b) === 2, 'going to the back with nothing new writes nothing', writesOf(b));
  const a3 = A.page; await logSet(a3, 0, workIdx(cur(w).exercises[0])[0]);
  expect(B.loads === 1 && !b.toasts.length && cur(w).exercises[0].sets.some(x => x.done), 'a hidden window with the session open waits, quietly', { loads: B.loads, toasts: b.toasts });
  const n = writesOf(b);
  await b.show(true);
  expect(B.loads === 2 && B.page.toasted('Reloaded with the changes from your other ReadySet window.') && writesOf(b) === n, 'coming back to the front reloads it, writing nothing', { loads: B.loads });
  expect(B.page.$$('#main button[data-action="done"]').some(x => x.getAttribute('aria-label').startsWith('Undo set:')), 'and it shows the set logged in the other window');
});
test('A18-C1P8-01: a window reloaded onto another window\'s save keeps a half-answered check-in and a past session being set up', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'), B = w.tab('B'); await A.open(); await B.open(); await w.advance(2000);
  const a = A.page, b = B.page, loads = A.loads;
  await a.click('[data-action="checkin"]'); const pick = a.$$('[data-action="ci"]')[1]; const k = pick.dataset.k, v = pick.dataset.v; await a.click(pick);
  await b.click('#tabbar [data-view="settings"]'); await b.click(b.$('[data-action="set-day"]'));
  const a2 = A.page, on = a2.$(`[data-action="ci"][data-k="${k}"][data-v="${v}"]`);
  expect(A.loads === loads + 1 && !!a2.$('[data-action="ci-submit"]'), 'A reloads onto the newer data with its check-in still open', { loads: A.loads });
  expect(on && on.getAttribute('aria-pressed') === 'true', 'and the answer already picked', on && on.getAttribute('aria-pressed'));
  await a2.click('[data-action="ci-cancel"]'); await a2.click('[data-action="backfill-open"]');
  await b.click(b.$('[data-action="set-day"]'));
  expect(A.loads === loads + 2 && !!A.page.$('[data-action="backfill-start"]'), 'a past session being set up is kept the same way', { loads: A.loads });
});
test('two windows: no account push from a window that is behind (C5-03)', async () => {
  const docs = new Map(), log = [];
  const acct = (page) => ({ use: async (what) => (what !== 'db' ? null : {
    doc: (p) => ({ get: async () => ({ exists: docs.has(p), data: () => clone(docs.get(p)) }), set: async (v) => { log.push({ op: 'set', path: p, page: page.tab.name, at: page.world.now }); docs.set(p, clone(v)); }, delete: async () => { log.push({ op: 'del', path: p, page: page.tab.name }); docs.delete(p); } }),
    collection: (name) => ({ limit: () => ({ get: async () => ({ docs: [...docs.entries()].filter(([k]) => k.startsWith(name + '/')).map(([, v]) => ({ data: () => clone(v) })) }) }) }),
  }) });
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A', { claude: acct }), B = w.tab('B', { claude: acct });
  const a = await A.open();
  await skipDay(a); await start(a, 'green'); await w.advance(2000);
  const b = await B.open(); await w.advance(2000);
  expect(docs.has('app/state') && [...docs.keys()].some(k => k.startsWith('sessions/')), 'the account copy holds the state and the skipped day', [...docs.keys()]);
  const wi = workIdx(cur(w).exercises[0]);
  log.length = 0;
  await logSet(a, 0, wi[0]); // A's push is queued for 1.2 s
  await b.tap('#tabbar [data-view="today"]'); // B is behind A's tick: its first tap reloads it
  const b2 = B.page;
  expect(B.loads === 2 && b2.alive, 'window B, behind, reloads at its first tap', B.loads);
  await logSet(b2, 0, wi[1]);
  expect(a.toasted(/^Changed in another ReadySet window/), 'window A falls behind before its push goes out', w.now);
  await w.advance(2000);
  expect(log.some(x => x.page === 'B' && x.path === 'app/state'), 'window B, in step, pushes its tick', log);
  expect(!log.some(x => x.page === 'A'), 'the push window A had queued does not go out', log.filter(x => x.page === 'A'));
  log.length = 0;
  await finish(a, 2); await w.advance(2000); // scripted clicks: the handlers run
  await a.click('#tabbar [data-view="settings"]'); await a.click('[data-action="reset-confirm"]'); await a.click('[data-action="reset"]'); await w.advance(2000);
  expect(!log.some(x => x.page === 'A'), 'nothing from a behind window reaches the account: no finished session, no state, no deletes', log);
  expect(JSON.parse(w.raw()).current && !JSON.parse(w.raw()).sessions.some(x => !x.skipped), 'and the stored copy still has B\'s open session');
});
test('two windows: a save in the other window during an update download (R4-04)', async () => {
  for (const outcome of ['fails', 'lands']) {
    const pend = [];
    const fetch = (u) => (/version\.txt/.test(u) ? Promise.resolve({ ok: true, text: () => Promise.resolve('bbbbbb222222\n') }) : new Promise((res, rej) => pend.push({ res, rej })));
    const { w, A, B, a, b, sq } = await twoWindows({ tab: { build: 'aaaaaa111111', protocol: 'http:', fetch } });
    await w.advance(3100);
    expect(!!a.$('#update-bar') && !!b.$('#update-bar'), `[${outcome}] both windows show the update bar`);
    await a.click('#update-bar [data-action="apply-update"]');
    expect(pend.length === 1, `[${outcome}] window A starts the download`, pend.length);
    const wi = workIdx(sq);
    await logSet(b, 0, wi[0]);
    expect(a.toasted(/^Changed in another ReadySet window/), `[${outcome}] window A still sees B's save while its download is pending`, a.toasts);
    if (outcome === 'fails') {
      pend[0].rej(new TypeError('offline')); await w.settle();
      expect(a.toasted('Update not downloaded yet. Try again in a moment.'), '[fails] the failed download says so');
      await a.click(doneBtn(0, wi[1])); if (a.sheet()) await a.click('#overlay [data-action="rpe-pick"][data-v="skip"]');
      await w.advance(1000);
    } else {
      pend[0].res({ text: () => Promise.resolve('<!doctype html><meta name="readyset-build" content="bbbbbb222222"></html>') }); await w.advance(200);
      expect(A.loads === 2, '[lands] the downloaded update reloads window A', A.loads);
      await w.advance(4000);
      expect(A.loads === 2 && B.loads === 1, '[lands] once, and B never reloads', { A: A.loads, B: B.loads });
    }
    const c = cur(w);
    expect(c.exercises[0].sets[wi[0]].done && !c.exercises[0].sets[wi[1]].done, `[${outcome}] B's tick is still stored; A's older copy never went back`, c.exercises[0].sets.map(x => x.done));
  }
});
// A14-H-01: a window that only loaded the data (a second window, or any reload) used to write it again on its
// first hide, in the sanitizer's key order: the same data at the same time, but other bytes, so the other
// window was put behind and its next tap went to a reload. It now writes only what really changed.
test('two windows: a window that changed nothing writes nothing when it hides or closes (H-01)', async () => {
  const { w, A, B, a, b, sq } = await twoWindows();
  const wi = workIdx(sq), bytes = w.raw();
  const rpe = async (p) => { if (p.sheet()) await p.click('#overlay [data-action="rpe-pick"][data-v="skip"]'); };
  await b.show(false); // back to window A: B's way-out save
  expect(writesOf(b) === 0 && w.raw() === bytes, 'window B, which only loaded the data, writes nothing when it goes to the back', { writes: writesOf(b), same: w.raw() === bytes });
  expect(a.storageEvents === 0 && !a.toasted(/^Changed in another ReadySet window/), 'and window A is not put behind', { events: a.storageEvents, toasts: a.toasts });
  await a.tap(doneBtn(0, wi[0])); await rpe(a);
  expect(A.loads === 1 && A.page === a && cur(w).exercises[0].sets[wi[0]].done, 'so window A ticks its set at its next tap (no reload uses it up)', { loads: A.loads, done: cur(w).exercises[0].sets[wi[0]].done });
  // A reload, a close or a hide with nothing new: B (behind A's tick) is closed and opened again, then A is reloaded.
  const bytes2 = w.raw(), aw = writesOf(a);
  B.reload(); await w.settle();
  const b2 = B.page; await b2.show(false); await b2.show(true);
  A.reload(); await w.settle();
  const a2 = A.page; await a2.show(false); await a2.show(true);
  expect(w.raw() === bytes2 && writesOf(b) + writesOf(b2) + writesOf(a) - aw + writesOf(a2) === 0 && b2.storageEvents === 0, 'a reload, a close or a hide with nothing new writes nothing', { same: w.raw() === bytes2, writes: [writesOf(b), writesOf(b2), writesOf(a) - aw, writesOf(a2)], b2Events: b2.storageEvents });
  await a2.tap(doneBtn(0, wi[1])); await rpe(a2);
  expect(A.loads === 2 && A.page === a2 && cur(w).exercises[0].sets[wi[1]].done, 'the reloaded window A ticks at its first tap too', { loads: A.loads });
  expect(b2.toasted(/^Changed in another ReadySet window/) && B.loads === 2, 'and that tick, a real change, still puts window B behind', { toasts: b2.toasts, loads: B.loads });
});
test('two windows: a real change in a window that loaded the data is written and puts the other behind (H-01)', async () => {
  for (const how of ['notes', 'tick']) {
    const { w, a, b, sq } = await twoWindows();
    const t0 = JSON.parse(w.raw()).updatedAt, bytes = w.raw(), wi = workIdx(sq);
    if (how === 'notes') { await b.type('#sess-notes', 'knee fine'); await w.advance(500); } else await logSet(b, 0, wi[0]);
    const raw = JSON.parse(w.raw());
    expect(w.raw() !== bytes && writesOf(b) > 0 && (how === 'notes' ? raw.current.notes === 'knee fine' && raw.updatedAt === t0 : raw.current.exercises[0].sets[wi[0]].done && raw.updatedAt > t0), `[${how}] window B's change is written${how === 'notes' ? ' (at the same time)' : ''}`, { writes: writesOf(b), t0, t: raw.updatedAt });
    expect(a.toasted(/^Changed in another ReadySet window/), `[${how}] and window A is behind`, a.toasts);
    const n = writesOf(a), after = w.raw(); await a.show(false);
    expect(writesOf(a) === n && w.raw() === after, `[${how}] the behind window A still writes nothing on its way out`, { writes: writesOf(a) - n });
  }
});
test('a boot that repairs the stored data still saves the repair (H-01)', async () => {
  const w0 = new World(); seed(w0, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p0 = await w0.tab('A').open(); await start(p0, 'green');
  const good = w0.raw(), o = JSON.parse(good);
  expect(o.current.mode === 'full' && good.includes('"mode":"full"'), 'the stored open session (as the window that started it wrote it)');
  // Repairs the sanitizer makes on load: a value it replaces (same length of text), an unknown field it drops,
  // and a missing start time it fills in (with the time of that load: not saving it would move it every load).
  // Inside a list too: a set's reps out of range, and a list stored as an object.
  const noStart = JSON.parse(good); delete noStart.current.startedAt;
  const badReps = JSON.parse(good); badReps.current.exercises[0].sets[0].reps = 99;
  expect(good.includes('"planNotes":[]'), 'the open session stores its plan notes as a list');
  const cases = { 'same length': good.replace('"mode":"full"', '"mode":"fulx"'), 'unknown field': good.replace('"mode":"full"', '"mode":"full","junk":1'), 'missing start': JSON.stringify(noStart), 'set in a list': JSON.stringify(badReps), 'list as object': good.replace('"planNotes":[]', '"planNotes":{}') };
  for (const [name, bad] of Object.entries(cases)) {
    expect(bad !== good && JSON.parse(bad).current.mode !== undefined, `[${name}] the damaged copy`);
    const w = new World(); w.local.set(KEY, bad);
    const A = w.tab('A'), p = await A.open();
    expect(p.$(doneBtn(0, workIdx(cur(w).exercises[0])[0])) && w.raw() === bad, `[${name}] the session opens; nothing is written at boot`);
    await p.show(false);
    const r = JSON.parse(w.raw());
    expect(writesOf(p) === 1 && w.raw() !== bad && r.current.mode === 'full' && !('junk' in r.current) && r.current.startedAt > 0 && r.current.exercises[0].sets[0].reps <= 50 && Array.isArray(r.current.planNotes) && r.updatedAt === o.updatedAt, `[${name}] the repair is saved on the first hide`, { writes: writesOf(p), mode: r.current.mode, junk: r.current.junk, startedAt: r.current.startedAt, reps: r.current.exercises[0].sets[0].reps, planNotes: r.current.planNotes });
    const fixed = w.raw(); A.reload(); await w.settle(); await A.page.show(false);
    expect(w.raw() === fixed && writesOf(A.page) === 0, `[${name}] and a reload after it writes nothing more`, { writes: writesOf(A.page) });
  }
  // What is not a repair: an empty field (0, false, null or '') that one copy has and the other leaves out.
  // The sanitizer fills in or drops it on every load, so nothing reads it differently, and it is not written.
  const w = new World(); w.local.set(KEY, good.replace('"mode":"full"', '"mode":"full","junk":0'));
  const q = await w.tab('A').open(); await q.show(false);
  expect(writesOf(q) === 0, 'an unknown empty field alone is not written back', writesOf(q));
  // A copy written in full (every empty field spelt out: '', false, null), as an older build or a seed stores it.
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const full = w2.raw();
  expect(full.includes('"name":""') && full.includes(':false') && full.includes(':null'), 'the copy spells out empty fields');
  const q2 = await w2.tab('A').open(); await q2.show(false);
  expect(writesOf(q2) === 0 && w2.raw() === full, 'a copy that differs only in its empty fields is not rewritten', writesOf(q2));
});
// The account wait: on the claude.ai copy a page waits for the account store (up to 5 s, then its reads) before it
// shows the data, and a storage event in that time comes before the page can act on it. Another window's save
// then must still put this one behind once it has loaded, or its first change would write the older copy over it.
function lateAccount(docs, log, wait) { // wait(page): ms before use('db') answers, or null for never (the 5 s timeout)
  return (page) => ({ use: (what) => new Promise((res) => {
    const db = {
      doc: (p) => ({ get: async () => ({ exists: docs.has(p), data: () => clone(docs.get(p)) }), set: async (v) => { log.push({ op: 'set', path: p, page: page.name, v: clone(v) }); docs.set(p, clone(v)); }, delete: async () => { log.push({ op: 'del', path: p, page: page.name }); docs.delete(p); } }),
      collection: (name) => ({ limit: () => ({ get: async () => ({ docs: [...docs.entries()].filter(([k]) => k.startsWith(name + '/')).map(([, v]) => ({ data: () => clone(v) })) }) }) }),
    };
    const ms = what === 'db' ? wait(page) : 0;
    if (ms != null) page.world.timer(page, () => res(what === 'db' ? db : null), ms);
  }) });
}
test('two windows: a save in the other window while this one waits for the account (account wait)', async () => {
  for (const how of ['account answers late', 'account never answers', 'no account']) {
    const docs = new Map(), log = [];
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const slowB = (page) => (page.name === 'B' ? (how === 'account answers late' ? 3000 : null) : 0); // B's first page waits; any page after it does not
    const acct = how === 'no account' ? null : lateAccount(docs, log, slowB);
    const A = w.tab('A', acct ? { claude: acct } : {}), B = w.tab('B', acct ? { claude: acct } : {});
    const a = await A.open(); await start(a, 'green'); await w.advance(2000);
    const wi = workIdx(cur(w).exercises[0]);
    const b = await B.open(); // B reads the stored copy, then (with the account) waits
    expect(how === 'no account' ? !!b.$(doneBtn(0, wi[0])) : !b.$(doneBtn(0, wi[0])), `[${how}] ${how === 'no account' ? 'window B shows the session at once' : 'window B is still waiting for the account'}`);
    await w.advance(2200);
    await logSet(a, 0, wi[0]); // A ticks while B waits (its push reaches the account 1.2 s later, after B's reads)
    const ticked = w.raw();
    expect(cur(w).exercises[0].sets[wi[0]].done, `[${how}] window A's tick is stored`);
    await w.advance(how === 'account never answers' ? 3000 : 1000); // B's wait ends: the account answers, or the 5 s run out
    expect(!!b.$(doneBtn(0, wi[1])) && writesOf(b) === 0 && w.raw() === ticked, `[${how}] window B has loaded, writing nothing`, { writes: writesOf(b) });
    expect(b.toasted('Changed in another ReadySet window. This one reloads when you use it.') && B.loads === 1, `[${how}] and it is told it is behind (the session open here is not reloaded under you)`, { toasts: b.toasts, loads: B.loads });
    const bw = writesOf(b), bLog = log.length;
    await b.tap(doneBtn(0, wi[1])); if (B.page === b && b.sheet()) await b.click('#overlay [data-action="rpe-pick"][data-v="skip"]'); // a real change in B: a tap on another set
    await w.advance(2000);
    const c = cur(w);
    expect(c.exercises[0].sets[wi[0]].done, `[${how}] window A's tick is still stored (window B did not write its older copy over it)`, c.exercises[0].sets.map(x => x.done));
    expect(writesOf(b) === bw && !c.exercises[0].sets[wi[1]].done && w.raw() === ticked, `[${how}] window B, behind, wrote nothing at its tap`, { writes: writesOf(b) - bw, set: c.exercises[0].sets[wi[1]].done });
    expect(!log.slice(bLog).some(x => x.page === 'B'), `[${how}] and pushed nothing to the account`, log.slice(bLog).map(x => x.page + ' ' + x.path));
    expect(B.loads === 2 && B.page.toasted('Reloaded with the changes from your other ReadySet window.') && B.page.$$('#main button[data-action="done"]').filter(x => x.getAttribute('aria-label').startsWith('Undo set:')).length === 1, `[${how}] window B reloaded at that tap onto A's tick`, { loads: B.loads });
    expect(!a.toasted(/^Changed in another ReadySet window/), `[${how}] window A is not put behind`, a.toasts);
    await a.tap(doneBtn(0, wi[2])); if (a.sheet()) await a.click('#overlay [data-action="rpe-pick"][data-v="skip"]');
    expect(A.loads === 1 && cur(w).exercises[0].sets[wi[2]].done, `[${how}] so window A ticks at its next tap (no reload)`, { loads: A.loads });
    const b2 = B.page; await b2.tap(doneBtn(0, wi[1]));
    expect(B.loads === 3 && !cur(w).exercises[0].sets[wi[1]].done, `[${how}] window B, behind A's second tick, reloads at its next tap`, { loads: B.loads });
    const b3 = B.page; await b3.tap(doneBtn(0, wi[1])); if (b3.sheet()) await b3.click('#overlay [data-action="rpe-pick"][data-v="skip"]');
    expect([0, 1, 2].every(i => cur(w).exercises[0].sets[wi[i]].done), `[${how}] and then ticks, on top of both of A's ticks`, cur(w).exercises[0].sets.map(x => x.done));
  }
});
// What still writes after the wait: nothing new in the other window (H-01 unchanged), and a copy the account had newer.
test('the account wait: nothing saved meanwhile, or an older copy saved, leaves the window in step (account wait)', async () => {
  const docs = new Map(), log = [];
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const acct = lateAccount(docs, log, (page) => (page.name === 'B' ? 3000 : 0));
  const A = w.tab('A', { claude: acct }), B = w.tab('B', { claude: acct });
  const a = await A.open(); await start(a, 'green'); await w.advance(2000);
  const bytes = w.raw(), wi = workIdx(cur(w).exercises[0]);
  const b = await B.open(); await w.advance(3100);
  await b.show(false); await b.show(true);
  expect(writesOf(b) === 0 && w.raw() === bytes && !b.toasted(/^Changed in another ReadySet window/) && !a.toasted(/^Changed in another ReadySet window/), 'nothing saved during the wait: window B is in step and writes nothing (H-01)', { writes: writesOf(b), toasts: b.toasts.concat(a.toasts) });
  await logSet(b, 0, wi[0]); await w.advance(2000);
  expect(cur(w).exercises[0].sets[wi[0]].done && B.loads === 1 && log.some(x => x.page === 'B' && x.path === 'app/state'), 'and its tick is written and pushed', { loads: B.loads });
  expect(a.toasted(/^Changed in another ReadySet window/), 'which puts window A behind', a.toasts);
  // An older copy written during the wait (an older build's tab still open): the window that loads is newer and stays in step.
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const docs2 = new Map(), log2 = [];
  const C = w2.tab('C', { claude: lateAccount(docs2, log2, () => 3000) });
  const c = await C.open(); const older = JSON.parse(w2.raw()); older.updatedAt -= 1000;
  await w2.advance(1000); w2.local.set(KEY, JSON.stringify(older)); // another window wrote it (its event came during the wait)
  await w2.advance(2100);
  expect(!!c.$('[data-action="checkin"]') && !c.toasted(/^Changed in another ReadySet window/) && C.loads === 1, 'an older copy saved during the wait: window C loads in step', { loads: C.loads, toasts: c.toasts });
  expect(log2.some(x => x.page === 'C' && x.path === 'app/state'), 'and its first account push (the account copy was empty) still goes out', log2.map(x => x.page + ' ' + x.path));
  await start(c, 'green'); await w2.advance(2000);
  expect(cur(w2) && cur(w2).exercises.length > 0 && C.loads === 1, 'and its session start is written over the older copy', { loads: C.loads });
  // No session open, and a newer copy saved during the wait: the window reloads onto it at once, writing nothing.
  const w3 = new World(); seed(w3, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const docs3 = new Map(), log3 = [];
  const D = w3.tab('D', { claude: lateAccount(docs3, log3, (page) => (page.name === 'D' ? 3000 : 0)) });
  const d = await D.open(); const newer = JSON.parse(w3.raw()); newer.updatedAt += 1000; newer.lifts.squat.oneRM = 370;
  await w3.advance(1000); w3.local.set(KEY, JSON.stringify(newer)); const nb = w3.raw();
  await w3.advance(2100);
  expect(D.loads === 2 && writesOf(d) === 0 && w3.raw() === nb && !log3.some(x => x.page === 'D'), 'no session open and a newer copy saved during the wait: window D reloads onto it, writing and pushing nothing', { loads: D.loads, writes: writesOf(d), pushes: log3.filter(x => x.page === 'D').length });
  expect(w3.stored().lifts.squat.oneRM === 370 && log3.some(x => x.page === 'D (load 2)' && x.path === 'app/state'), 'the reloaded window has the newer copy (and pushes it to the empty account)', log3.map(x => x.page + ' ' + x.path));
  // A copy from before the calibration upgrade (migrate() saves it at boot): the check comes first, so that save does not go over the newer copy.
  const w4 = new World(); seed(w4, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, null, { migratedV2: false });
  expect(JSON.parse(w4.raw()).migratedV2 === false, 'the copy predates the upgrade');
  const E4 = w4.tab('E', { claude: lateAccount(new Map(), [], (page) => (page.name === 'E' ? 3000 : 0)) });
  const e4 = await E4.open(); const up4 = JSON.parse(w4.raw()); up4.updatedAt += 1000; up4.migratedV2 = true; up4.lifts.squat.oneRM = 370;
  await w4.advance(1000); w4.local.set(KEY, JSON.stringify(up4)); const nb4 = w4.raw();
  await w4.advance(2100);
  expect(writesOf(e4) === 0 && E4.loads === 2 && w4.stored().lifts.squat.oneRM === 370, 'an upgrade at boot does not save the older copy over one saved during the wait', { writes: writesOf(e4), loads: E4.loads, squat: w4.stored().lifts.squat.oneRM });
  expect(writesOf(E4.page) === 0 && w4.raw() === nb4, 'and the reloaded window, on the upgraded copy, writes nothing', writesOf(E4.page));
  // The stored copy erased during the wait (a window on the recovery screen): as for the storage event, this window's next save puts its copy back.
  const w5 = new World(); seed(w5, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const F5 = w5.tab('F', { claude: lateAccount(new Map(), [], (page) => (page.name === 'F' ? 3000 : 0)) });
  const f5 = await F5.open(); await w5.advance(1000); w5.local.delete(KEY); await w5.advance(2100);
  expect(!!f5.$('[data-action="checkin"]') && F5.loads === 1 && !w5.raw(), 'erased during the wait: the window loads its copy, in step');
  await f5.show(false);
  expect(writesOf(f5) === 1 && w5.stored() && w5.stored().setupDone, 'and puts it back when it goes to the back', writesOf(f5));
});

// ---------- 6. The typo check: "Fix it" (A14-C1-12), "Use" a carried weight (A14-C2-09) ----------
test('Fix it keeps the typed digits and checks again (C1-12)', async () => {
  const w = new World(); seed(w, { blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4 });
  const p = await w.tab('A').open();
  await start(p, 'green');
  const top = cur(w).exercises[0].sets.findIndex(x => x.open), f = `#w-0-${top}`;
  await p.change(f, '3650');
  let sh = p.sheet();
  expect(sh && /Check this weight/.test(sh.textContent) && /against your 1RM of 365/.test(sh.textContent) && sh.querySelector('[data-action="check-fix"]') && !sh.querySelector('[data-action="check-use"]'), 'a top single far over the max is asked about, with Fix it', sh && sh.textContent);
  expect(cur(w).exercises[0].sets[top].actualW == null, 'nothing is stored before the answer');
  await p.click('#overlay [data-action="check-fix"]');
  expect(!p.sheet() && p.$(f).value === '3650' && p.active === p.$(f) && p.$(f).dataset.recheck === '1', 'Fix it: the field keeps 3650 and has the focus', { value: p.$(f).value, focused: p.active === p.$(f) });
  expect(cur(w).exercises[0].sets[top].actualW == null, 'still nothing stored');
  await p.blur();
  sh = p.sheet();
  expect(sh && sh.querySelector('[data-action="check-fix"]'), 'leaving the field unchanged brings the check back');
  await p.click('#overlay [data-action="check-fix"]');
  await p.click(doneBtn(0, top));
  expect(p.sheet() && p.sheet().querySelector('[data-action="check-fix"]') && !cur(w).exercises[0].sets[top].done, 'ticking the unchanged value brings it back too, and does not tick', !!p.sheet());
  await p.click('#overlay [data-action="check-fix"]');
  await p.change(f, '365');
  expect(!p.sheet() && cur(w).exercises[0].sets[top].actualW === 365 && !p.$(f).dataset.recheck, 'the corrected number is stored with no check', cur(w).exercises[0].sets[top].actualW);
  await logSet(p, 0, top, { rpe: 9 });
  expect(cur(w).exercises[0].sets[top].done && cur(w).exercises[0].sets[top].actualW === 365, 'and the single ticks at 365');
});
test('Use offers the weight carried from the set before (C2-09)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 1, macroPos: 0 });
  const p = await w.tab('A').open();
  await start(p, 'green');
  const bp = cur(w).exercises[0], [s1, s2, s3] = workIdx(bp), plan = bp.sets[s1].w;
  await p.change(`#w-0-${s1}`, String(plan + 5));
  let c = cur(w).exercises[0];
  expect(c.sets[s2].actualW === plan + 5 && c.sets[s3].actualW === plan + 5 && c.sets[s2].carriedFrom === s1, 'a weight typed on set 1 carries to the sets after it', c.sets.map(x => [x.actualW, x.carriedFrom]));
  await p.change(`#w-0-${s2}`, '36');
  const use = p.$('#overlay [data-action="check-use"]');
  expect(use && use.textContent === `Use ${plan + 5} lb` && /planned/.test(p.sheet().textContent) === false && /lighter than the empty bar/.test(p.sheet().textContent), 'a slip offers the carried weight, not the plan\'s', use && use.textContent);
  await p.click(use);
  c = cur(w).exercises[0];
  expect(p.$(`#w-0-${s2}`).value === String(plan + 5) && c.sets[s2].actualW === plan + 5 && c.sets[s2].carriedFrom === s1, 'Use puts it back as it was, still carried', c.sets[s2]);
  await p.change(`#w-0-${s1}`, String(plan + 10));
  c = cur(w).exercises[0];
  expect(c.sets[s2].actualW === plan + 10 && c.sets[s3].actualW === plan + 10, 'so a later change to set 1 still reaches it', c.sets.map(x => x.actualW));
});

// ---------- 7. Focus into the sheets and back (A14-C2-10) ----------
test('sheets take the focus and give it back (C2-10)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 1, macroPos: 0 });
  const p = await w.tab('A').open();
  await start(p, 'green');
  const bp = cur(w).exercises[0], [s1, s2] = workIdx(bp);
  const rpe = p.el(`#main button[data-action="rpe"][data-ei="0"][data-si="${s1}"]`);
  p.focusAs(rpe); const mark = p.focusLog.length;
  await p.click(rpe);
  const a = p.active;
  expect(p.sheet() && p.$('#overlay').contains(a) && a.dataset.action === 'rpe-pick' && a.dataset.v === String(bp.sets[s1].rpeTarget), 'the RPE sheet opens with the focus on the planned rating', a && { action: a.dataset.action, v: a.dataset.v });
  expect(!!p.$('#overlay [role="dialog"][aria-modal="true"]'), 'the sheet is a modal dialog');
  await p.click('#overlay .sheet button[data-action="sheet-close"]');
  expect(!p.sheet() && p.active === rpe, 'Close gives the focus back to the button that opened it', p.active && p.active.tagName);
  p.focusAs(doneBtn(0, s1));
  await p.click(doneBtn(0, s1));
  expect(p.sheet() && p.$('#overlay').contains(p.active), 'ticking opens "How hard was it?" with the focus inside');
  await p.click(`#overlay [data-action="rpe-pick"][data-v="${bp.sets[s1].rpeTarget}"]`);
  expect(!p.sheet() && p.active.matches(doneBtn(0, s1)) && p.active.getAttribute('aria-label').startsWith('Undo set:'), 'after the rating the focus is on that row\'s tick (the screen was redrawn)', p.active && p.active.getAttribute('aria-label'));
  await p.change(`#w-0-${s2}`, '36', true);
  expect(p.sheet() && p.active.matches('#overlay [data-action="check-use"]'), 'the typo check opens with the focus on its answer');
  await p.click('#overlay [data-action="check-use"]');
  expect(!p.sheet() && p.active.matches(doneBtn(0, s2)) && p.active.tagName === 'BUTTON', 'and returns it to the row\'s tick button, not the field (no keyboard)', p.active && p.active.tagName);
  const sheetFocus = p.focusLog.slice(mark).filter(x => x.el.tagName === 'BUTTON');
  expect(sheetFocus.length >= 5 && sheetFocus.every(x => x.opts && x.opts.preventScroll === true), 'every focus move of the sheets asks not to scroll', sheetFocus.map(x => x.opts));
});

// ---------- 8. When a backup counts (A14-C1-26) ----------
test('a backup counts only when the file is handed over (C1-26)', async () => {
  const run = async (tab, steps) => { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const t = w.tab('A', tab); const p = await t.open(); await p.click('#tabbar [data-view="settings"]'); await steps(w, p); };
  const counted = (w) => (w.stored().lastBackupAt || 0) > 0;
  // Save dialog (Chrome, Edge): counts once the file is closed.
  let closeIt = null, calls = 0;
  const picker = (mode) => () => { calls++; if (mode === 'cancel') return Promise.reject(Object.assign(new Error('x'), { name: 'AbortError' })); if (mode === 'framed') return Promise.reject(Object.assign(new Error('x'), { name: 'SecurityError' })); return Promise.resolve({ createWritable: async () => ({ write: async () => { if (mode === 'broken') throw new Error('disk'); }, close: () => new Promise(r => { closeIt = r; }) }) }); };
  await run({ picker: picker('ok') }, async (w, p) => {
    await p.click('[data-action="share-backup"]');
    expect(calls === 1 && !counted(w) && !p.toasts.length, 'save dialog: nothing counts while the file is being written', { calls, counted: counted(w) });
    await p.click('[data-action="share-backup"]');
    expect(calls === 1, 'a second tap does not open a second dialog');
    closeIt(); await w.settle();
    expect(counted(w) && w.stored().lastBackupKind === 'file' && p.toasted('Backup file saved'), 'it counts when the file is closed', p.toasts);
  });
  calls = 0;
  await run({ picker: picker('cancel') }, async (w, p) => {
    await p.click('[data-action="share-backup"]');
    expect(!counted(w) && !p.toasts.length && !p.downloads.length, 'a cancelled dialog counts nothing and says nothing', p.toasts);
    await p.click('[data-action="share-backup"]');
    expect(calls === 2, 'and the button works again');
  });
  await run({ picker: picker('broken') }, async (w, p) => {
    await p.click('[data-action="share-backup"]');
    expect(!counted(w) && p.toasted('The backup file could not be written. Try again, or copy the backup.'), 'a write error says so and counts nothing', p.toasts);
  });
  for (const tab of [{ picker: picker('framed') }, {}]) {
    await run(tab, async (w, p) => {
      await p.click('[data-action="share-backup"]');
      expect(p.downloads.length === 1 && /^readyset-backup-\d{4}-\d{2}-\d{2}-\d{4}\.json$/.test(p.downloads[0]) && counted(w) && p.toasted('Backup download started. Check it reached your Downloads.'), `${tab.picker ? 'a dialog not allowed here' : 'no dialog'}: a plain download, counted from its start and said that way`, { d: p.downloads, toasts: p.toasts });
    });
  }
  // The share sheet (iPhone): counts when it reports success.
  let settle = null;
  const share = (page) => ({ canShare: () => true, share: () => new Promise((res, rej) => { settle = { res, rej }; }) });
  await run({ navigator: share }, async (w, p) => {
    await p.click('[data-action="share-backup"]');
    expect(!counted(w), 'share sheet: nothing counts while it is open');
    settle.res(); await w.settle();
    expect(counted(w) && p.toasted('Backup shared'), 'it counts when the share works');
  });
  for (const [name, said] of [['AbortError', null], ['NotAllowedError', 'The share sheet did not open. Try again.']]) {
    await run({ navigator: share }, async (w, p) => {
      await p.click('[data-action="share-backup"]'); settle.rej(Object.assign(new Error('x'), { name })); await w.settle();
      expect(!counted(w) && (said ? p.toasted(said) : !p.toasts.length) && !p.downloads.length, `a share that ends in ${name} counts nothing${said ? ' and says so' : ''}`, p.toasts);
    });
  }
});

// ---------- 9. The copy set aside after an error (A14-C1-20) ----------
test('restoring the copy set aside after an error (C1-20)', async () => {
  const w0 = new World(); seed(w0, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p0 = await w0.tab('A').open(); await skipDay(p0); await start(p0, 'green'); await logSet(p0, 0, workIdx(cur(w0).exercises[0])[0]);
  const aside = w0.raw(), openId = JSON.parse(aside).current.id;
  // A phone whose stored data could not be read: setup offers to bring the copy back.
  const w = new World(); w.local.set(KEY + '.unreadable', aside);
  const p = await w.tab('A').open();
  expect(!!p.$('[data-action="recover-aside"]'), 'setup offers to bring back the data set aside');
  await p.click('[data-action="recover-aside"]');
  const st = w.stored();
  expect(st && st.setupDone && st.current && st.current.id === openId && st.current.exercises[0].sets.some(x => x.done), 'the copy comes back with its open session', st && st.current && st.current.id);
  expect(!st.lastBackupAt && !st.lastBackupKind, 'it is not counted as backed up (it is this phone\'s own copy)', { at: st.lastBackupAt, kind: st.lastBackupKind });
  expect(!w.local.has(KEY + '.unreadable'), 'the copy set aside is removed once it is back');
  // The confirm path (a program with sessions already here) is where fromAside would be lost: no screen offers the button there.
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); w2.local.set(KEY + '.unreadable', aside);
  const q = await w2.tab('A').open(); await start(q, 'green'); await finish(q, 2);
  let offered = false;
  for (const v of ['today', 'program', 'history', 'settings']) { await q.click(`#tabbar [data-view="${v}"]`); if (q.$('[data-action="recover-aside"]')) offered = true; }
  expect(!offered && !!q.$('[data-action="aside-copy"]'), 'with a program and sessions, no screen offers "Bring back" (only Copy and Delete), so the confirm path cannot get it');
});

// ---------- 10. Audit 15 ----------
// A15-C1-01: a bar that appears above the scrolling area on its own (the update bar, the save bar) pushed
// every set down by its height (77 px at 320 wide), so a tap aimed as it appeared hit the row above.
// This fake DOM has no layout: the scroller reports its top as the height of the bars above it.
test('a bar appearing above the sets keeps them under the finger (A15-C1-01)', async () => {
  const fetch = (u) => (/version\.txt/.test(u) ? Promise.resolve({ ok: true, text: () => Promise.resolve('bbbbbb222222\n') }) : Promise.reject(new TypeError('offline')));
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A', { build: 'aaaaaa111111', protocol: 'http:', fetch }).open();
  await start(p, 'green');
  const sc = p.$('#scroller'), H = 77;
  sc.getBoundingClientRect = () => { const top = (p.$('#update-bar') ? H : 0) + (p.$('#save-bar') ? H : 0); return { top, bottom: top + 500, left: 0, right: 320, width: 320, height: 500, x: 0, y: top }; };
  sc.scrollTop = 300;
  await w.advance(3100); // the update check 3 s after opening
  expect(!!p.$('#update-bar') && sc.scrollTop === 300 + H, 'the update bar appears mid-session and the sets keep their place on screen', sc.scrollTop);
  const ls = p.win.localStorage, setItem = ls.setItem;
  ls.setItem = () => { throw new Error('QuotaExceededError'); };
  const wi = workIdx(cur(w).exercises[0]);
  await logSet(p, 0, wi[0]);
  expect(!!p.$('#save-bar') && sc.scrollTop === 300 + 2 * H, 'the save bar appears after a failed save and the sets keep their place', sc.scrollTop);
  ls.setItem = setItem;
  await logSet(p, 0, wi[1]);
  expect(!p.$('#save-bar') && sc.scrollTop === 300 + H, 'when a save works again the bar goes and the sets keep their place', sc.scrollTop);
});
// The storage-full bar: with no session open it does not speak of sets (A14); it is short (it took seven lines on a
// 320 px phone; now three), and still says what failed and what to do (A15).
test('the storage-full bar is short and speaks of sets only with a session open (A14, A15)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(), ls = p.win.localStorage, setItem = ls.setItem;
  const bar = () => { const b = p.$('#save-bar'); return b ? b.querySelector('span').textContent : null; };
  ls.setItem = () => { throw new Error('QuotaExceededError'); };
  await skipDay(p); // a change with no session open
  const idle = bar();
  expect(!!idle && !/\bsets?\b|finish/i.test(idle) && /Keep ReadySet open/.test(idle) && /tap Save backup\.$/.test(idle) && idle.length <= 95, 'no session open: the bar does not speak of sets, and says to keep ReadySet open and tap Save backup', idle);
  ls.setItem = setItem; await p.click('[data-action="undo"]');
  expect(!bar(), 'a save that works takes the bar away', bar());
  await start(p, 'green'); ls.setItem = () => { throw new Error('QuotaExceededError'); };
  await logSet(p, 0, workIdx(cur(w).exercises[0])[0], { rpe: 8 });
  const live = bar();
  expect(!!live && /\bsets\b/i.test(live) && /finish/i.test(live) && /Keep ReadySet open/.test(live) && /tap Save backup\.$/.test(live) && live.length <= 95, 'a session open: the bar says the sets are not saved, to keep ReadySet open, finish, then tap Save backup', live);
  ls.setItem = setItem;
});
// C1P4-01: storage with room for the data but not its Undo copy saves without the Undo (Store.saveLocal); the
// delete then said "Undo is at the top of History" with no Undo anywhere.
test('a delete saved without its Undo copy does not promise an Undo (C1P4-01)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(), ls = p.win.localStorage, setItem = ls.setItem;
  await start(p, 'green'); await finish(p, 2);
  const id = w.stored().sessions[0].id, limit = w.raw().length + 200; // room for the data, not for the Undo copy
  ls.setItem = (k, v) => { if (k === KEY && v.length > limit) throw new Error('QuotaExceededError'); return setItem(k, v); };
  await p.click('#tabbar [data-view="history"]'); await openRow(p, id);
  await p.click(`[data-action="delete-session"][data-id="${id}"]`); await p.click(`[data-action="delete-session"][data-id="${id}"][data-sure="1"]`);
  const st = w.stored();
  expect(st.sessions.length === 0 && !st.undo && !p.$('[data-action="undo"]') && !p.$('#save-bar'), 'the delete is saved, without its Undo copy', { n: st.sessions.length, undo: !!st.undo });
  expect(p.toasted('Deleted. Storage is full, so this cannot be undone.') && !p.toasted(/Undo is at the top/), 'and the toast says it cannot be undone', p.toasts);
  ls.setItem = setItem;
});
// C1P4-02: the boot's pack of the stored data fills the per-session cache, so the first tick after iOS reopens the
// page packs the open session and the program, not every logged session again.
test('the first tick after a reload does not pack the history again (C1P4-02)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  for (let i = 0; i < 6; i++) { w.now += 864e5; await start(p, 'green'); await finish(p, 2); if (p.$('[data-action="dismiss-report"]')) await p.click('[data-action="dismiss-report"]'); }
  await start(p, 'green');
  p.tab.reload(); await w.settle(); await w.advance(20); const q = p.tab.page, n = w.stored().sessions.length; // the first frame is drawn: the boot's pack runs just after it (C1P9-02)
  let packs = 0; const J = vm.runInContext('JSON', q.win), real = J.stringify; J.stringify = function (v, f) { if (typeof f === 'function' && v && typeof v === 'object' && typeof v.id === 'string' && !v.phase) packs++; return real.apply(this, arguments); };
  await logSet(q, 0, workIdx(cur(w).exercises[0])[0], { rpe: 8 });
  J.stringify = real;
  expect(n === 6 && cur(w).exercises[0].sets[workIdx(cur(w).exercises[0])[0]].done, 'the tick after the reload is saved', { n });
  expect(packs === 0, 'and no logged session is packed again for it', { packs, sessions: n });
  let full = 0; J.stringify = function (v, f) { if (typeof f === 'function' && v && Array.isArray(v.sessions) && v.sessions.length === n) full++; return real.apply(this, arguments); };
  await q.show(false); J.stringify = real;
  expect(full === 1, 'the way out after a change still packs the whole state afresh (a missed touch cannot outlive it)', { full });
});
// A15-C1-03: each tap that arms "Skip this session" gets its own 3 s. The timer of an earlier arming used to
// run on, so skipping two sessions in a row could need a third tap.
test('skip: every arming gets its own 3 seconds (A15-C1-03)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  const skipped = () => w.stored().sessions.filter(s => s.skipped).length;
  await p.click('[data-action="skip-session"]'); // armed (its timer ends 3 s from here)
  await p.click('[data-action="skip-session"]'); // skipped
  expect(skipped() === 1, 'two taps skip the first session', skipped());
  await w.advance(2400);
  await p.click('[data-action="skip-session"]'); // armed again, 2.45 s after the first arming
  await w.advance(600); // past the first arming's 3 s, inside this one's
  await p.click('[data-action="skip-session"]');
  expect(skipped() === 2, 'the second tap within 3 s of arming skips the next session too', skipped());
  await p.click('[data-action="skip-session"]'); await w.advance(3100); await p.click('[data-action="skip-session"]');
  expect(skipped() === 2 && p.toasts.filter(t => t === 'Tap again to skip this session').length === 4, 'a tap more than 3 s after arming only arms again', { n: skipped(), toasts: p.toasts });
});
// A15-C1-05: the buttons on each set row say which exercise and set they act on (screen readers read
// the label alone; there are 15 to 20 "Set done" buttons on a session).
test('set row buttons name their exercise and set (A15-C1-05)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const sq = cur(w).exercises[0], wi = workIdx(sq), name = sq.name;
  const lab = (sel) => (p.$(sel) || { getAttribute: () => '' }).getAttribute('aria-label');
  expect(lab(doneBtn(0, wi[0])) === `Set done: ${name}, set 1`, 'the tick names the exercise and set', lab(doneBtn(0, wi[0])));
  expect(lab(`#main button[data-action="rpe"][data-ei="0"][data-si="${wi[1]}"]`) === `RPE not set: ${name}, set 2`, 'so does the RPE button', lab(`#main button[data-action="rpe"][data-ei="0"][data-si="${wi[1]}"]`));
  expect(lab('#main button[data-action="edit-sets"][data-ei="0"]') === `Remove sets: ${name}`, 'and Remove sets', lab('#main button[data-action="edit-sets"][data-ei="0"]'));
  const labs = p.$$('#main button[data-action="done"]').map(b => b.getAttribute('aria-label'));
  expect(new Set(labs).size === labs.length, 'no two ticks on the screen read the same', labs.length);
  await logSet(p, 0, wi[0], { rpe: 8 });
  expect(lab(doneBtn(0, wi[0])) === `Undo set: ${name}, set 1` && lab(`#main button[data-action="rpe"][data-ei="0"][data-si="${wi[0]}"]`) === `RPE 8: ${name}, set 1`, 'after logging: Undo set and the rating, with the same context', [lab(doneBtn(0, wi[0]))]);
});
// A15-R1-06: no two buttons on the session screen read the same, whatever state the exercises are in: cut sets
// and their Restore, skipped exercises and their Undo, Remove-sets mode with its × and the swipe Delete, Undo delete.
test('no two session buttons read the same, in any state (A15-R1-06)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  // In Remove-sets mode the × and the row's swipe Delete are the same action on the same set; the swipe one is out of the tab order.
  const dupes = (skipSwipe) => { const seen = {}, out = []; for (const b of p.$$('#main button')) { if (skipSwipe && b.classList.contains('swipe-del')) continue; const n = (b.getAttribute('aria-label') || b.textContent).replace(/\s+/g, ' ').trim(); if (seen[n]) out.push(n); seen[n] = 1; } return out; };
  const states = [];
  const look = (what, skipSwipe) => { const d = dupes(skipSwipe); states.push(what); expect(!d.length, `${what}: every button has its own name`, d); };
  look('a fresh session');
  // Two lifts each missing a set: each offers "Cut the remaining sets", then each has its "Restore n cut sets".
  const lifts = cur(w).exercises.map((e, i) => (e.lift && e.pctTM != null && workIdx(e).length >= 3 ? i : -1)).filter(i => i >= 0).slice(0, 2);
  // A lift whose sets the stop cut is finished (warm-ups left unticked no longer hold it open), so it folds once the next one is ticked: opened again by its header.
  const openEx = async (ei) => { const b = p.$(`#main .ex.collapsed[data-ei="${ei}"] [data-action="ex-fold"]`); if (b) await p.click(b); };
  for (const ei of lifts) { const ex = cur(w).exercises[ei], si = workIdx(ex)[0]; await logSet(p, ei, si, { r: Math.max(1, ex.sets[si].reps - 2), rpe: 10 }); }
  for (const ei of lifts) await openEx(ei);
  expect(lifts.length === 2 && lifts.every(ei => p.$(`#main button[data-action="cut-sets"][data-ei="${ei}"],#main button[data-action="restore-sets"][data-ei="${ei}"]`)), 'two lifts offer to cut their remaining sets, or the fatigue stop already cut them', lifts);
  look('two lifts after a missed set');
  for (const ei of lifts) { const b = p.$(`#main button[data-action="cut-sets"][data-ei="${ei}"]`); if (b) await p.click(b); }
  for (const ei of lifts) await openEx(ei);
  expect(lifts.every(ei => p.$(`#main button[data-action="restore-sets"][data-ei="${ei}"]`)), 'both have a Restore button');
  look('two lifts with cut sets');
  // Every optional exercise skipped: each has its own "Undo skip".
  const opt = cur(w).exercises.map((e, i) => (e.optional ? i : -1)).filter(i => i >= 0);
  for (const ei of opt) await p.click(`#main button[data-action="toggle-skip"][data-ei="${ei}"]`);
  expect(opt.length >= 1 && p.$$('#main button[data-action="toggle-skip"]').filter(b => b.textContent.trim() === 'Undo skip').length === opt.length, 'each skipped exercise has its Undo skip', opt.length);
  // (Each day has one optional exercise today, so two Undo skips cannot meet yet: the name is checked directly.)
  expect(opt.every(ei => (p.$(`#main button[data-action="toggle-skip"][data-ei="${ei}"]`) || { getAttribute: () => '' }).getAttribute('aria-label') === `Undo skip: ${cur(w).exercises[ei].name}`), 'Undo skip names its exercise');
  look('optional exercises skipped');
  // Remove-sets mode on two exercises, then a set deleted (its Undo delete).
  const two = cur(w).exercises.map((e, i) => i).filter(i => !opt.includes(i)).slice(-2);
  for (const ei of two) await p.click(`#main button[data-action="edit-sets"][data-ei="${ei}"]`);
  look('two exercises in Remove-sets mode', true);
  const ex = cur(w).exercises[two[1]], last = ex.sets.length - 1;
  await p.click(`#main button.del[data-action="del-set"][data-ei="${two[1]}"][data-si="${last}"]`);
  expect(!!p.$('#main button[data-action="undo-del"]'), 'a deleted set offers Undo delete');
  look('a set deleted', true);
  expect(p.$$('#main button.swipe-del').every(b => /^Delete this set: .+, (set \d+|warm-up \d+|opener|top single)$/.test(b.getAttribute('aria-label'))), 'the swipe Delete names its exercise and set');
});
// A15-R1-01: ticking a main-lift set opens "How hard was it?" under the finger in the same tap. A second tap
// already on its way (the next row's tick, 71 px lower) landed on an RPE button and rated the set. For 350 ms
// after a tick opens the sheet, trusted taps are ignored; the sheet opened from the RPE button has no such wait.
test('a tick that opens the RPE sheet ignores the next tap for 350 ms (A15-R1-01)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const wi = workIdx(cur(w).exercises[0]), rated = () => cur(w).exercises[0].sets[wi[0]].rpe;
  await w.advance(1000); // past the quiet window after Start
  await p.trustedTap(doneBtn(0, wi[0]), [340, 500]);
  expect(!!(p.sheet() && p.sheet().querySelector('.rpegrid')) && cur(w).exercises[0].sets[wi[0]].done && rated() == null, 'a trusted tick logs the set and opens the RPE sheet');
  await p.trustedTap('#overlay [data-action="rpe-pick"][data-v="8.5"]', [300, 571], 150);
  expect(rated() == null && !!p.sheet(), '150 ms later a tap on an RPE button rates nothing and the sheet stays open', { rpe: rated(), sheet: !!p.sheet() });
  await p.trustedTap('#overlay button[data-action="sheet-close"]', [350, 420], 100);
  expect(!!p.sheet(), 'Skip inside the window does not close it either');
  await p.trustedTap('#overlay [data-action="rpe-pick"][data-v="8"]', [200, 600], 150);
  expect(rated() === 8 && !p.sheet(), 'a pick 400 ms after the tick rates the set and closes the sheet', { rpe: rated() });
  // The sheet opened from the RPE button: the tap is on a button already there, so the pick is not held back.
  await w.advance(1000);
  await p.trustedTap(`#main button[data-action="rpe"][data-ei="0"][data-si="${wi[0]}"]`, [280, 500]);
  await p.trustedTap('#overlay [data-action="rpe-pick"][data-v="7"]', [100, 640], 80);
  expect(rated() === 7 && !p.sheet(), 'from the RPE button, a pick 80 ms later is taken', { rpe: rated() });
});
// A15-C2-03: "Remove sets" adds a note above the sets (and the footer reflows), which moved the button 21-48 px
// down, so tapping again at the same place to say "Done" missed it. The button now holds itself still. This DOM has
// no layout: the button reports top 500 as "Remove sets" and 548 as "Done"; the scroll must take up the 48 px.
test('Remove sets and Done stay under the finger (A15-C2-03)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const rect = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () { const t = this.dataset && this.dataset.action === 'edit-sets' ? (this.textContent.trim() === 'Done' ? 548 : 500) : 0; return { top: t, bottom: t + 36, left: 0, right: 0, width: 0, height: 36, x: 0, y: t }; };
  try {
    const sc = p.$('#scroller'); sc.scrollTop = 300;
    await p.click('#main [data-action="edit-sets"][data-ei="0"]');
    expect(!!p.$('#main button.del') && sc.scrollTop === 348, 'Remove sets: the scroll takes up the 48 px, so "Done" is where the finger is', sc.scrollTop);
    await p.click('#main [data-action="edit-sets"][data-ei="0"]');
    expect(!p.$('#main button.del') && sc.scrollTop === 300, 'Done: and back again', sc.scrollTop);
  } finally { Element.prototype.getBoundingClientRect = rect; }
});
// A15-C2-05: the check-in's answer rows ("Fresh … Very sore", "1 Awful … 5 Great") repeat the same button names for
// every question; each row is now a group named by its question, so a screen reader says which question it answers.
test('check-in answer rows are named groups (A15-C2-05)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await p.click('[data-action="checkin"]');
  const segs = p.$$('#main .seg').filter(s => s.querySelector('[data-action="ci"]'));
  const names = segs.map(s => s.getAttribute('role') === 'group' ? s.getAttribute('aria-label') : null);
  expect(segs.length >= 4 && names.every(n => n) && new Set(names).size === names.length, 'every answer row is a group with its own name', names);
  expect(names.includes('Sleep last night') && names.some(n => /^Soreness: |^How sore/.test(n)), 'the names are the questions', names);
});
// A15-C2-06: a weight 10x off entered through the field (the desktop path: leaving the field sends change), then the
// tick: the typo check opens. The tick had already written its own fill-ins into the set (the slip, kept to 2000, and
// the planned reps), so a save while the check was open stored them. The tick now puts them back. The phone's typing
// path (no change event) is A15-R2-01's test below.
test('the tick puts its fill-ins back when the typo check stops it (A15-C2-06)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const si = workIdx(cur(w).exercises[0])[0];
  await p.change(`#w-0-${si}`, '3050', true); await p.click(doneBtn(0, si));
  expect(!!(p.sheet() && p.sheet().querySelector('[data-action="check-keep"]')), 'the typo check is open');
  p.fire(p.win, 'pagehide', { bubbles: false }); await w.settle();
  const x = w.stored().current.exercises[0].sets[si];
  expect(x.actualW == null && x.actualReps == null && !x.done, 'nothing of the slip is stored when the page hides', { w: x.actualW, r: x.actualReps });
  await p.click('#overlay [data-action="check-keep"]');
  const y = cur(w).exercises[0].sets[si];
  expect(y.done && y.actualW === 2000 && y.okW === 2000, '"Keep" still logs the typed weight (kept to 2000)', { w: y.actualW, done: y.done });
});
// A15-R2-01: set inputs are saved 350 ms after the last key (audit 14), but a value the typo check would question was
// saved too, without the check. On a ticked set it was used at once: 2550 typed for 255 stored 2000 lb and moved the
// later sets up. On the iPhone a tap on a button does not leave the field, so no change event follows and no check was
// ever shown: the session was saved with 2000 lb. Such a value now waits in the field, unsaved and unused, until a tick
// or leaving the field asks. These taps are typed with type() (input only) and tapped with trustedTap, as on the phone.
const setsOf = (ex) => JSON.stringify(ex.sets.map(x => [x.actualW, x.actualReps, !!x.done, x.rpe, !!x.manualW]));
test('a slip typed into an unticked set waits in the field (A15-R2-01)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'); let p = await A.open(); await start(p, 'green'); await w.advance(1000);
  const si = workIdx(cur(w).exercises[0])[0], s0 = setsOf(cur(w).exercises[0]);
  await p.type(`#w-0-${si}`, '3050'); await w.advance(500);
  expect(setsOf(cur(w).exercises[0]) === s0 && p.$(`#w-0-${si}`).value === '3050', 'unticked: 500 ms after typing a slip nothing is stored and the field keeps the digits', setsOf(cur(w).exercises[0]));
  await p.trustedTap(doneBtn(0, si), [340, 500], 100);
  expect(!!(p.sheet() && p.sheet().querySelector('[data-action="check-keep"]')) && setsOf(cur(w).exercises[0]) === s0, 'the tick opens the typo check and stores nothing');
  p.fire(p.win, 'pagehide', { bubbles: false }); if (p.visible) await p.show(false); await w.settle();
  expect(setsOf(cur(w).exercises[0]) === s0, 'a hide with the check open stores nothing of the slip', setsOf(cur(w).exercises[0]));
  if (!p.visible) await p.show(true);
  await p.trustedTap('#overlay [data-action="check-keep"]', [200, 600], 500);
  const y = cur(w).exercises[0].sets[si];
  expect(y.done && y.actualW === 2000, '"Keep" logs the typed weight (kept to 2000)', { w: y.actualW, done: y.done });
  // "Use" logs the plan; a reload with the check open stores nothing, and ticking asks again.
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const B = w2.tab('B'); let q = await B.open(); await start(q, 'green'); await w2.advance(1000);
  const t0 = setsOf(cur(w2).exercises[0]);
  await q.type(`#w-0-${si}`, '3050'); await w2.advance(500);
  await q.trustedTap(doneBtn(0, si), [340, 500], 100);
  B.reload(); await w2.settle(); q = B.page;
  expect(setsOf(cur(w2).exercises[0]) === t0 && q.$(`#w-0-${si}`).value !== '3050' && !q.sheet(), 'a reload with the check open: nothing of the slip is stored, the field shows the old value', { sets: setsOf(cur(w2).exercises[0]), field: q.$(`#w-0-${si}`).value });
  await w2.advance(1000);
  await q.type(`#w-0-${si}`, '3050'); await q.trustedTap(doneBtn(0, si), [340, 500], 100);
  await q.trustedTap('#overlay [data-action="check-use"]', [200, 600], 500);
  const z = cur(w2).exercises[0].sets[si];
  expect(z.done && z.actualW === z.w && !z.manualW, '"Use" logs the planned weight', { w: z.actualW, plan: z.w, done: z.done });
});
test('a slip typed into a ticked set moves nothing (A15-R2-01)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const wi = workIdx(cur(w).exercises[0]), si = wi[0], ex = () => cur(w).exercises[0];
  await logSet(p, 0, si, { rpe: 8 }); await w.advance(1000);
  const s0 = setsOf(ex()), t0 = ex().target, n0 = ex().adjNote, lifts0 = JSON.stringify(w.stored().lifts);
  await p.type(`#w-0-${si}`, '2550'); await w.advance(500);
  expect(setsOf(ex()) === s0 && ex().target === t0 && ex().adjNote === n0 && JSON.stringify(w.stored().lifts) === lifts0 && !p.sheet(), 'ticked: 500 ms after typing a slip, the set, the later sets, the target, the note and the maxes are unchanged', { sets: setsOf(ex()), target: ex().target, was: t0 });
  const f = p.el(`#w-0-${si}`); p.fire(f, 'change', {}); f.blur(); await w.settle();
  expect(!!(p.sheet() && /Check this weight/.test(p.sheet().textContent)) && setsOf(ex()) === s0, 'leaving the field opens the typo check; still nothing moves');
  await w.advance(600); await p.click('#overlay .sheet-bg');
  expect(!p.sheet() && setsOf(ex()) === s0 && ex().target === t0 && p.$(`#w-0-${si}`).value === '255', 'closing it without an answer leaves the old value, and the field shows it', { sets: setsOf(ex()), field: p.$(`#w-0-${si}`).value });
  // Digits on the way to a sane value ("2", "26") do not re-aim the later sets; the sane value does, as before.
  await p.type(`#w-0-${si}`, '2'); await w.advance(400);
  await p.type(`#w-0-${si}`, '26'); await w.advance(400);
  expect(setsOf(ex()) === s0 && ex().target === t0, 'the first digits of a new weight in a ticked set move nothing', setsOf(ex()));
  await p.type(`#w-0-${si}`, '265'); await w.advance(400);
  expect(ex().sets[si].actualW === 265, 'the sane value is saved 350 ms after the last key, as before', ex().sets[si].actualW);
});
// A15-R3-01: after A15-R2-01 such a value waited only in the field, and on the phone path the next tap on any other
// button redrew the screen and dropped it without a word ("Session updated" even answered "Save changes"). The check
// now opens for it before that tap acts, and takes the tap: you answer, then tap again. A sane value is untouched.
const checkFor = (p) => { const s = p.sheet(); return s && /Check this (weight|rep count)/.test(s.textContent) ? s.textContent.replace(/\s+/g, ' ') : null; };
test('the phone path: a slip in a ticked set asks before the next tick acts (A15-R2-01, A15-R3-01)', async () => {
  const run = async (slip) => {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
    const wi = workIdx(cur(w).exercises[0]);
    await logSet(p, 0, wi[0], { rpe: 8 }); await w.advance(2000);
    const s0 = setsOf(cur(w).exercises[0]); let asked = null, held = null;
    if (slip) {
      await p.type(`#w-0-${wi[0]}`, '2550'); // the field keeps the focus: a tap on a button does not leave it on the iPhone
      await p.trustedTap(doneBtn(0, wi[1]), [340, 571], 600);
      asked = checkFor(p); held = setsOf(cur(w).exercises[0]) === s0 && !cur(w).exercises[0].sets[wi[1]].done;
      await w.advance(600); await p.click('#overlay .sheet-bg'); // closed without an answer
      held = held && setsOf(cur(w).exercises[0]) === s0 && p.$(`#w-0-${wi[0]}`).value === '255';
    }
    await p.trustedTap(doneBtn(0, wi[1]), [340, 571], 600);
    const rated = !!(p.sheet() && p.sheet().querySelector('.rpegrid'));
    if (rated) await p.trustedTap('#overlay [data-action="rpe-pick"][data-v="8"]', [200, 600], 500);
    const live = setsOf(cur(w).exercises[0]);
    for (const i of wi.slice(2)) { await w.advance(1000); await logSet(p, 0, i, { rpe: 8 }); }
    await w.advance(1000); await finish(p, 2);
    const done = w.stored().sessions[w.stored().sessions.length - 1];
    return { asked, held, rated, live, saved: done.exercises[0].sets.filter(x => x.kind === 'work').map(x => x.actualW), lifts: JSON.stringify(w.stored().lifts) };
  };
  const a = await run(true), b = await run(false);
  expect(!!a.asked && /set 1: 2000 lb/.test(a.asked), 'the next tick opens the typo check for the slip instead of acting', a.asked);
  expect(a.held, 'nothing is stored and the next set is not ticked; closed without an answer, the old value stays and the field shows it');
  expect(a.rated && a.live === b.live, 'the next tick after that logs and rates as usual, and the later sets keep the weights they would have had', { slip: a.live, none: b.live });
  expect(a.saved[0] === 255 && JSON.stringify(a.saved) === JSON.stringify(b.saved) && a.lifts === b.lifts, 'the saved session holds the logged 255, and the maxes are as without the slip', { slip: a.saved, none: b.saved });
});
test('a slip typed while editing a logged session asks before Save changes (A15-R2-01, A15-R3-01)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const wi = workIdx(cur(w).exercises[0]);
  for (const i of wi) { await w.advance(1000); await logSet(p, 0, i, { rpe: 8 }); }
  await w.advance(1000); await finish(p, 2);
  const id = w.stored().sessions[w.stored().sessions.length - 1].id, before = w.stored().sessions.find(x => x.id === id).exercises[0].sets.map(x => x.actualW);
  await p.click('#tabbar button[data-view="history"]'); await openRow(p, id);
  await p.click(`[data-action="edit-session"][data-id="${id}"]`);
  const f = `#w-0-${workIdx(cur(w).exercises[0])[0]}`, n0 = p.toasts.length;
  await p.type(f, '135'); await w.advance(600);
  await p.trustedTap('[data-action="edit-save"]', [200, 700], 100);
  let after = w.stored().sessions.find(x => x.id === id).exercises[0].sets.map(x => x.actualW);
  expect(!!checkFor(p) && !!w.stored().current && JSON.stringify(after) === JSON.stringify(before) && !p.toasts.slice(n0).some(t => /Session updated/.test(t)), 'Save changes opens the check first: the edit stays open, nothing is saved, no "Session updated"', { sheet: checkFor(p), editing: !!w.stored().current, toasts: p.toasts.slice(n0) });
  if (p.$('#overlay [data-action="check-keep"]')) { await p.trustedTap('#overlay [data-action="check-keep"]', [200, 600], 500); await p.trustedTap('[data-action="edit-save"]', [200, 700], 500); }
  after = w.stored().sessions.find(x => x.id === id).exercises[0].sets.filter(x => x.kind === 'work').map(x => x.actualW);
  expect(!w.stored().current && after[0] === 135 && p.toasted('Session updated'), 'after "Keep", a second Save changes saves the session with 135', { after, editing: !!w.stored().current });
});
test('a deliberate odd weight waiting in a field is asked about, not dropped (A15-R3-01)', async () => {
  const fresh = async () => { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000); return { w, p, wi: workIdx(cur(w).exercises[0]) }; };
  // 135 on a 255 lb day, typed into the ticked, rated set 1; then set 2's tick with the keyboard still up.
  { const { w, p, wi } = await fresh(); const ex = () => cur(w).exercises[0];
    await logSet(p, 0, wi[0], { rpe: 8 }); await w.advance(2000); const s0 = setsOf(ex());
    await p.type(`#w-0-${wi[0]}`, '135'); await w.advance(600);
    await p.trustedTap(doneBtn(0, wi[1]), [340, 571], 600);
    expect(/set 1: 135/.test(checkFor(p) || '') && setsOf(ex()) === s0 && !ex().sets[wi[1]].done, 'the check opens for set 1; nothing is stored; set 2 is not ticked', { sheet: checkFor(p), sets: setsOf(ex()) });
    if (p.$('#overlay [data-action="check-keep"]')) await p.trustedTap('#overlay [data-action="check-keep"]', [200, 600], 500);
    expect(!p.sheet() && ex().sets[wi[0]].actualW === 135 && ex().sets[wi[0]].done && !ex().sets[wi[1]].done, '"Keep" records 135 in the ticked set', setsOf(ex()));
    await p.trustedTap(doneBtn(0, wi[1]), [340, 571], 600);
    expect(ex().sets[wi[1]].done, 'the next tick then works', setsOf(ex())); }
  // A questioned value in a LATER, unticked set, then the current set's tick: the check is for the later set.
  { const { w, p, wi } = await fresh(); const ex = () => cur(w).exercises[0], s0 = setsOf(ex());
    await p.type(`#w-0-${wi[2]}`, '135'); await w.advance(600);
    await p.trustedTap(doneBtn(0, wi[0]), [340, 500], 600);
    expect(/set 3: 135/.test(checkFor(p) || '') && setsOf(ex()) === s0, 'the check is for the later set, and set 1 is not ticked', { sheet: checkFor(p), sets: setsOf(ex()) }); }
  // A tab, by touch as on the phone (the fast tap, D27), under both blur models (D28): the check opens and the view stays.
  for (const model of ['N', 'W']) { const { w, p, wi } = await fresh(); p.blurChange = model === 'W';
    await logSet(p, 0, wi[0], { rpe: 8 }); await w.advance(2000);
    await p.type(`#w-0-${wi[0]}`, '135'); await w.advance(600);
    const taken = await p.fastTap('#tabbar button[data-view="program"]', [150, 840], 600);
    expect(taken && !!checkFor(p) && p.$('#tabbar button[aria-current="page"]').dataset.view === 'today' && cur(w).exercises[0].sets[wi[0]].actualW !== 135, `a tab touch opens the check and the session stays on screen (model ${model}, A15-R4-01)`, { sheet: checkFor(p), view: p.$('#tabbar button[aria-current="page"]').dataset.view }); }
  // That row's own tick on a set already ticked (Undo set) asks too, as a desktop click does by leaving the field.
  { const { w, p, wi } = await fresh(); const ex = () => cur(w).exercises[0];
    await logSet(p, 0, wi[0], { rpe: 8 }); await w.advance(2000); const s0 = setsOf(ex());
    await p.type(`#w-0-${wi[0]}`, '135'); await w.advance(600);
    await p.trustedTap(doneBtn(0, wi[0]), [340, 500], 600);
    expect(/set 1: 135/.test(checkFor(p) || '') && setsOf(ex()) === s0, 'Undo set on the same row asks first; the set stays ticked (A15-C4-01)', { sheet: checkFor(p), sets: setsOf(ex()) }); }
  // That row's own tick on an unticked set reads the field itself: the check comes from the tick, and "Keep" ticks it.
  { const { w, p, wi } = await fresh(); const ex = () => cur(w).exercises[0];
    await p.type(`#w-0-${wi[0]}`, '135'); await w.advance(600);
    await p.trustedTap(doneBtn(0, wi[0]), [340, 500], 600);
    await p.trustedTap('#overlay [data-action="check-keep"]', [200, 600], 500);
    expect(ex().sets[wi[0]].done && ex().sets[wi[0]].actualW === 135, 'the row\'s own tick: "Keep" logs the set at 135', setsOf(ex())); }
});
// A15-R3-04: while a questioned value waits in a weight field, the plates under it described the stored weight.
test('the plates under a weight field never describe another weight (A15-R3-04)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const si = workIdx(cur(w).exercises[0])[0], f = `#w-0-${si}`, plates = () => p.$(f).nextElementSibling.textContent;
  await logSet(p, 0, si, { rpe: 8 }); await w.advance(2000);
  const r0 = plates();
  await p.type(f, '250'); await w.advance(400); const sane = plates();
  await p.type(f, '255'); await w.advance(400);
  await p.type(f, '135'); await w.advance(400); const odd = plates();
  await p.trustedTap(doneBtn(0, workIdx(cur(w).exercises[0])[1]), [340, 571], 600); // the check asks (A15-R3-01)
  await w.advance(600); await p.click('#overlay .sheet-bg');
  expect(sane !== r0 && sane !== 'lb', 'a sane typed weight shows its own plates, as before', { r0, sane });
  expect(odd === 'lb', 'a questioned value waiting in the field shows plain "lb", not the stored weight\'s plates', { r0, odd });
  expect(!p.sheet() && p.$(f).value === '255' && plates() === r0, 'closing the check puts the stored weight and its plates back', { value: p.$(f).value, plates: plates() });
});
test('a sane typed value, the rest bar and an open sheet are left alone (A15-R3-01)', async () => {
  const fresh = async () => { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000); return { w, p, wi: workIdx(cur(w).exercises[0]) }; };
  // A sane 250 typed into set 1, then set 2's tick (before and after the 350 ms save), under both blur models (D28): the
  // field is left first, so 250 carries as on a desktop and set 2 is logged at 250 (decision 15; it was logged at its plan).
  for (const model of ['N', 'W']) for (const ms of [100, 600]) { const { w, p, wi } = await fresh(); p.blurChange = model === 'W'; const ex = () => cur(w).exercises[0];
    await p.type(`#w-0-${wi[0]}`, '250'); await p.trustedTap(doneBtn(0, wi[1]), [340, 571], ms);
    expect(!checkFor(p) && ex().sets[wi[0]].actualW === 250 && !ex().sets[wi[0]].done && ex().sets[wi[1]].done && ex().sets[wi[1]].actualW === 250 && wi.slice(2).every(i => ex().sets[i].actualW === 250 && !ex().sets[i].done), `sane 250, set 2 ticked ${ms} ms later (model ${model}): no check; 250 carries, set 2 is logged at 250 (decision 15)`, setsOf(ex())); }
  // "+30s" and "Done" on the rest bar: no check, the field keeps its digits.
  { const { w, p, wi } = await fresh(); const ex = () => cur(w).exercises[0];
    await logSet(p, 0, wi[0], { rpe: 8 }); await w.advance(2000); const s0 = setsOf(ex()), end0 = w.stored().timer && w.stored().timer.end;
    await p.type(`#w-0-${wi[0]}`, '135'); await w.advance(600);
    await p.trustedTap('#timer [data-action="timer-add"]', [300, 780], 600);
    expect(!p.sheet() && p.$(`#w-0-${wi[0]}`).value === '135' && p.active === p.$(`#w-0-${wi[0]}`) && setsOf(ex()) === s0 && w.stored().timer.end === end0 + 30000, '+30s adds time and leaves the field and its digits alone', { sheet: !!p.sheet(), field: p.$(`#w-0-${wi[0]}`).value });
    await p.trustedTap('#timer [data-action="timer-stop"]', [360, 780], 600);
    expect(!p.sheet() && p.$(`#w-0-${wi[0]}`).value === '135' && !w.stored().timer, 'Done ends the rest and leaves the field alone', { sheet: !!p.sheet(), field: p.$(`#w-0-${wi[0]}`).value }); }
  // With a sheet open, its buttons are the answer: a questioned value focused behind it does not take the tap.
  { const { w, p, wi } = await fresh(); const ex = () => cur(w).exercises[0];
    await p.type(`#w-0-${wi[0]}`, '135'); await p.trustedTap(doneBtn(0, wi[0]), [340, 500], 600); // the check, from the row's own tick
    p.focusAs(`#w-0-${wi[0]}`); // the field focused again behind the open check (its value still 135)
    await p.trustedTap('#overlay [data-action="check-keep"]', [200, 600], 500);
    expect(ex().sets[wi[0]].done && ex().sets[wi[0]].actualW === 135, '"Keep" answers the open check as usual', setsOf(ex())); }
  // After "Fix it" the digits wait in the field: another row's tick asks again.
  { const w = new World(); seed(w, { blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4 });
    const p = await w.tab('A').open(); await start(p, 'green');
    const sets = cur(w).exercises[0].sets, top = sets.findIndex(x => x.open), other = sets.findIndex((x, i) => i !== top && !x.done), f = `#w-0-${top}`;
    await p.change(f, '3650'); await p.click('#overlay [data-action="check-fix"]');
    await p.trustedTap(doneBtn(0, other), [340, 400], 600);
    expect(!!(p.sheet() && p.sheet().querySelector('[data-action="check-fix"]')) && !cur(w).exercises[0].sets[other].done && cur(w).exercises[0].sets[top].actualW == null, 'after "Fix it", another row\'s tick brings the check back and does not tick that row', { sheet: !!p.sheet(), other: cur(w).exercises[0].sets[other].done }); }
});
// A15-R4-01 (decision 26): the tab bar and the rest bar act on the touch itself (the fast tap, D27), and the row's own
// RPE button left the field and relied on the browser sending change on the way out (D28). Where it does not (model N),
// a questioned value was dropped without a word; where it does (model W), a tab touch showed the check over the other
// tab. All three now ask first, as every other button does: the check opens, the tap goes no further, nothing is
// stored until the answer, and "Keep" records it.
test('a tab touch, a "+30s" touch and the row\'s own RPE button ask first, under both blur models (A15-R4-01)', async () => {
  const fresh = async (model) => { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); p.blurChange = model === 'W'; await start(p, 'green'); await w.advance(1000); const wi = workIdx(cur(w).exercises[0]); await logSet(p, 0, wi[0], { rpe: 8 }); await w.advance(2000); return { w, p, wi, ex: () => cur(w).exercises[0] }; };
  const view = (p) => p.$('#tabbar button[aria-current="page"]').dataset.view;
  const keep = async (p) => { if (p.$('#overlay [data-action="check-keep"]')) await p.trustedTap('#overlay [data-action="check-keep"]', [200, 600], 500); };
  for (const model of ['N', 'W']) {
    { const { w, p, wi, ex } = await fresh(model); const s0 = setsOf(ex());
      await p.type(`#w-0-${wi[0]}`, '135'); await w.advance(600);
      const taken = await p.fastTap('#tabbar button[data-view="program"]', [150, 840], 600);
      expect(taken && /set 1: 135/.test(checkFor(p) || '') && view(p) === 'today' && setsOf(ex()) === s0, `tab touch, model ${model}: the check opens, the view stays on Today, nothing is stored`, { sheet: checkFor(p), view: view(p), sets: setsOf(ex()) });
      await keep(p);
      expect(!p.sheet() && ex().sets[wi[0]].actualW === 135 && ex().sets[wi[0]].done && view(p) === 'today' && !p.errors.length, `tab touch, model ${model}: "Keep" records 135 in the ticked set, still on Today`, { sets: setsOf(ex()), view: view(p) }); }
    { const { w, p, wi, ex } = await fresh(model); const s0 = setsOf(ex()), end0 = w.stored().timer && w.stored().timer.end;
      await p.type(`#w-0-${wi[0]}`, '135'); await w.advance(600);
      const taken = await p.fastTap('#timer [data-action="timer-add"]', [300, 780], 600);
      expect(taken && end0 > 0 && /set 1: 135/.test(checkFor(p) || '') && setsOf(ex()) === s0 && w.stored().timer.end === end0, `"+30s" touch, model ${model}: the check opens, nothing is stored, no time is added`, { sheet: checkFor(p), sets: setsOf(ex()), end: w.stored().timer && w.stored().timer.end - end0 });
      await keep(p);
      expect(!p.sheet() && ex().sets[wi[0]].actualW === 135 && ex().sets[wi[0]].done && w.stored().timer.end === end0, `"+30s" touch, model ${model}: "Keep" records 135; the rest is as it was`, setsOf(ex())); }
    { const { w, p, wi, ex } = await fresh(model); const s0 = setsOf(ex());
      await p.type(`#w-0-${wi[0]}`, '135'); await w.advance(600);
      await p.trustedTap(`#main button[data-action="rpe"][data-ei="0"][data-si="${wi[0]}"]`, [280, 500], 600);
      expect(/set 1: 135/.test(checkFor(p) || '') && !(p.sheet() && p.sheet().querySelector('.rpegrid')) && setsOf(ex()) === s0, `the row's own RPE button, model ${model}: the check opens (not the RPE sheet), nothing is stored`, { sheet: checkFor(p), sets: setsOf(ex()) });
      await keep(p);
      expect(!p.sheet() && ex().sets[wi[0]].actualW === 135 && ex().sets[wi[0]].done && ex().sets[wi[0]].rpe === 8, `the row's own RPE button, model ${model}: "Keep" records 135 and the set keeps its RPE 8`, setsOf(ex())); }
    // Ordinary touches are unchanged: nothing waiting, a tab touch switches the tab and a "+30s" touch adds 30 s.
    { const { w, p } = await fresh(model); const end0 = w.stored().timer.end;
      const t1 = await p.fastTap('#timer [data-action="timer-add"]', [300, 780], 600);
      expect(t1 && !p.sheet() && w.stored().timer.end === end0 + 30000, `"+30s" touch with nothing waiting, model ${model}: 30 s added`, w.stored().timer.end - end0);
      const t2 = await p.fastTap('#tabbar button[data-view="program"]', [150, 840], 600);
      expect(t2 && view(p) === 'program' && !p.sheet(), `tab touch with nothing waiting, model ${model}: Program opens`, view(p)); }
  }
});
// Decision 15: on the iPhone a tap on a button does not leave a focused set field (D12), so a sane typed weight was
// saved as you typed but never committed, and did not carry to the later sets. A session button now leaves the field
// first, as a desktop click does. Each case is run the iPhone's way (type(): input only, the field keeps the focus)
// under both blur models (D28), and compared with the desktop's way (the value committed by change and the field
// left before the same tap): the stored sets, the note, the toasts and the sheet must match.
test('decision 15: a session button leaves a focused set field first, as on a desktop, under both blur models', async () => {
  const fresh = async (model, ticked) => { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); p.blurChange = model === 'W'; await start(p, 'green'); await w.advance(1000); const wi = workIdx(cur(w).exercises[0]); if (ticked) { await logSet(p, 0, wi[0], { rpe: 8 }); await w.advance(2000); } return { w, p, wi, ex: () => cur(w).exercises[0] }; };
  // The snapshot holds every exercise's sets, the weights the screen shows in exercise 0, and whether a set field
  // still has the focus (a desktop click has left it; so must the phone, A15-AR-02).
  const snap = (p, w, n0) => { const ex = cur(w).exercises[0]; return JSON.stringify({ sets: cur(w).exercises.map(setsOf), shown: ex.sets.map((x, i) => p.$(`#w-0-${i}`) ? p.$(`#w-0-${i}`).value : null), note: ex.adjNote || '', toasts: p.toasts.slice(n0), sheet: !p.sheet() ? null : p.sheet().querySelector('.rpegrid') ? 'rpe' : checkFor(p) ? 'check' : 'other', inField: !!(p.active && p.active.dataset && p.active.dataset.set), errors: p.errors.length }); };
  // left: no set field has the focus after the tap; outs: the focusout events the typed field sent. A desktop click's
  // blur sends one before the tap acts; a redraw that only removes the field sends none.
  const run = async (how, ticked, val, tap, ms, o = {}) => { const { w, p, wi, ex } = await fresh(how === 'desktop' ? 'N' : how, ticked); const n0 = p.toasts.length, f = o.field ? o.field(wi) : `#w-0-${wi[0]}`;
    let outs = 0; p.$(f).addEventListener('focusout', () => { outs++; });
    if (how === 'desktop') await p.change(f, val); else await p.type(f, val);
    await p.trustedTap(tap(wi), [340, 571], ms); const left = !(p.active && p.active.dataset && p.active.dataset.set); if (o.wait) await w.advance(o.wait);
    return { s: snap(p, w, n0), ex: ex(), wi, p, left, outs }; };
  const cases = [
    ['item 22: a sane 250 typed into set 1, then set 2\'s tick 100 ms later', false, '250', (wi) => doneBtn(0, wi[1]), 100],
    ['item 22: a sane 250 typed into set 1, then set 2\'s tick 600 ms later', false, '250', (wi) => doneBtn(0, wi[1]), 600],
    ['item 23: ticked set 1 changed to a sane 265, then "Remove sets" on the next exercise', true, '265', () => '#main [data-action="edit-sets"][data-ei="1"]', 600],
    ['ticked set 1 changed to a sane 265, then set 2\'s tick', true, '265', (wi) => doneBtn(0, wi[1]), 600],
    // A15-AR-02: a reps change carries and re-aims too; a tick in another exercise at the same set index is another row.
    ['a sane rep count (3) typed into ticked set 1, then set 2\'s tick 100 ms later', true, '3', (wi) => doneBtn(0, wi[1]), 100, { field: (wi) => `#r-0-${wi[0]}` }],
    ['a sane 250 typed into set 1, then the tick at the same set index in the next exercise', false, '250', (wi) => doneBtn(1, wi[0]), 100],
    // A15-AR-01: "Undo set" reads neither the field nor the typing save, so the field is left first, as on a desktop.
    // Compared a second after the tap, when the typing save would have run.
    ['ticked set 1 changed to a sane 265, then its own tick ("Undo set") 100 ms later', true, '265', (wi) => doneBtn(0, wi[0]), 100, { wait: 1000 }],
    ['ticked set 1 changed to a sane 265, then its own tick ("Undo set") 600 ms later', true, '265', (wi) => doneBtn(0, wi[0]), 600, { wait: 1000 }],
  ];
  for (const [name, ticked, val, tap, ms, o] of cases) {
    const d = await run('desktop', ticked, val, tap, ms, o);
    for (const model of ['N', 'W']) { const r = await run(model, ticked, val, tap, ms, o); expect(r.s === d.s && r.left && r.outs === 1 && d.outs === 1, `${name}, model ${model}: the same as on a desktop, and the field is left first`, { phone: r.s, desktop: d.s, left: r.left, outs: [r.outs, d.outs] }); }
  }
  // The cases above really reach what they name: the other exercise has a tick at that index, and the rep count re-aims.
  { const { p, wi } = await fresh('N', false); expect(!!p.$(doneBtn(1, wi[0])), 'the next exercise has a tick at the same set index as set 1', wi[0]); }
  { const r = await run('N', true, '3', (wi) => doneBtn(0, wi[1]), 100, { field: (wi) => `#r-0-${wi[0]}` });
    expect(r.ex.sets[r.wi[0]].actualReps === 3 && /next sets down|Fatigue stop: /.test(r.ex.adjNote || '') && r.ex.sets[r.wi[1]].done, 'a rep count typed on the phone is committed before the next tick: set 1 holds 3 reps and the next sets are re-aimed', { sets: setsOf(r.ex), note: r.ex.adjNote }); }
  // "Undo set" after a sane 265 (on-phone item 46, A15-AR-01): the screen and the stored set agree, on the phone as on a desktop.
  for (const model of ['N', 'W']) { const r = await run(model, true, '265', (wi) => doneBtn(0, wi[0]), 100, { wait: 1000 }); const x = r.ex.sets[r.wi[0]];
    expect(!x.done && r.p.$(`#w-0-${r.wi[0]}`).value === String(x.actualW != null ? x.actualW : x.w), `"Undo set" 100 ms after a sane 265, model ${model}: set 1 is unticked and its field shows what is stored`, { shown: r.p.$(`#w-0-${r.wi[0]}`).value, actualW: x.actualW, plan: x.w }); }
  // The row's own RPE button with a sane 265 typed into its ticked set: the RPE sheet opens (no check), the set keeps
  // RPE 8 and holds 265, and the whole snapshot (stored sets, the weights shown, note, toasts, sheet) is the desktop's
  // under both models: the button leaves the field first, like every other button (A15-AR-03).
  for (const ms of [100, 600]) { const own = (wi) => `#main button[data-action="rpe"][data-ei="0"][data-si="${wi[0]}"]`, d = await run('desktop', true, '265', own, ms, { wait: 1000 });
    for (const model of ['N', 'W']) { const r = await run(model, true, '265', own, ms, { wait: 1000 }); const x = r.ex.sets[r.wi[0]];
      expect(r.s === d.s && /"sheet":"rpe"/.test(r.s) && x.actualW === 265 && x.done && x.rpe === 8 && r.left, `the row's own RPE button ${ms} ms after a sane 265, model ${model}: the RPE sheet opens, the set keeps RPE 8 and holds 265, as on a desktop`, { phone: r.s, desktop: d.s }); } }
  // A15-AR-03 (on-phone item 47): the row's own RPE button, compared with the desktop under both models.
  // a: ticked set 1 (RPE 8), a sane 265 typed, its RPE button 100 ms later: the screen and the data at the tap.
  // b: 250 committed into set 1 first (the later sets carry it), then the same: a second later the later sets carry 265.
  // c: a stored 135 never confirmed, retyped "135.0" (heldSlip lets it by), then its RPE button: the check asks first.
  { const sheetOf = (p) => !p.sheet() ? null : p.sheet().querySelector('.rpegrid') ? 'rpe' : checkFor(p) ? 'check' : 'other';
    const own = (wi) => `#main button[data-action="rpe"][data-ei="0"][data-si="${wi[0]}"]`;
    const snapR = (p, w) => { const ex = cur(w).exercises[0]; return JSON.stringify({ sets: setsOf(ex), shown: ex.sets.map((x, i) => p.$(`#w-0-${i}`) ? p.$(`#w-0-${i}`).value : null), note: ex.adjNote || '', sheet: sheetOf(p), check: (checkFor(p) || '').slice(0, 70) }); };
    const variant = async (how, kind) => { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const t = w.tab('A');
      let p = await t.open(); p.blurChange = how === 'W'; await start(p, 'green'); await w.advance(1000);
      const wi = workIdx(cur(w).exercises[0]), f = `#w-0-${wi[0]}`;
      if (kind === 'b') { await p.change(f, '250'); await w.advance(1000); }
      await logSet(p, 0, wi[0], { rpe: 8 }); await w.advance(2000);
      let val = '265';
      if (kind === 'c') { p.unload(); const st = w.stored(), x = st.current.exercises[0].sets[wi[0]]; x.actualW = 135; delete x.okW; w.local.set(KEY, JSON.stringify(st)); p = await t.open(); p.blurChange = how === 'W'; await w.advance(1000); val = '135.0'; }
      if (how === 'desktop') await p.change(f, val); else await p.type(f, val);
      await p.trustedTap(own(wi), [280, 500], kind === 'c' ? 600 : 100); if (kind === 'b') await w.advance(1000);
      return { s: snapR(p, w), ex: cur(w).exercises[0], wi }; };
    const reach = { a: (d) => /"sheet":"rpe"/.test(d.s) && d.wi.slice(1).every(i => d.ex.sets[i].actualW === 250),
      b: (d) => /"sheet":"rpe"/.test(d.s) && d.wi.every(i => d.ex.sets[i].actualW === 265),
      c: (d) => /"sheet":"check"/.test(d.s) && /set 1: 135/.test(d.s) };
    for (const kind of ['a', 'b', 'c']) { const d = await variant('desktop', kind);
      expect(reach[kind](d), `AR-03 ${kind}: the desktop path reaches what the case names`, d.s);
      for (const model of ['N', 'W']) { const r = await variant(model, kind); expect(r.s === d.s, `AR-03 ${kind}, the row's own RPE button, model ${model}: the same as on a desktop`, { phone: r.s, desktop: d.s }); } } }
  // The carry itself, spelled out (on-phone item 22): 250 reaches the later sets, and set 2 is logged at 250.
  { const r = await run('N', false, '250', (wi) => doneBtn(0, wi[1]), 600);
    expect(r.wi.slice(1).every(i => r.ex.sets[i].actualW === 250) && r.ex.sets[r.wi[1]].done && !r.ex.sets[r.wi[0]].done, 'set 1 holds 250, set 2 is logged at 250 and set 3 carries it', setsOf(r.ex)); }
  // That row's own tick reads the field itself and is left as it was: set 1 is logged at 250, the later sets keep their plan.
  for (const model of ['N', 'W']) { const r = await run(model, false, '250', (wi) => doneBtn(0, wi[0]), 600);
    expect(r.ex.sets[r.wi[0]].done && r.ex.sets[r.wi[0]].actualW === 250 && r.wi.slice(1).every(i => r.ex.sets[i].actualW == null && !r.ex.sets[i].done), `the row's own tick, model ${model}: set 1 is logged at 250, the later sets keep their plan (as before)`, setsOf(r.ex)); }
  // A field that is only focused, never typed in, is not committed (a desktop sends no change for it either).
  for (const model of ['N', 'W']) { const { p, wi, ex } = await fresh(model, false); const plan = ex().sets[wi[1]].w;
    p.focusAs(`#w-0-${wi[0]}`); await p.trustedTap(doneBtn(0, wi[1]), [340, 571], 600);
    expect(ex().sets[wi[0]].actualW == null && !ex().sets[wi[0]].done && ex().sets[wi[1]].done && ex().sets[wi[1]].actualW === plan, `a field only focused, then set 2's tick, model ${model}: set 1 is left as it was`, setsOf(ex())); }
  // A typo check that leaving the field opens takes the tap: a stored weight the check questions (never confirmed),
  // retyped as "135.0", then set 2's tick. heldSlip lets it by (the same number as stored); the commit asks.
  for (const model of ['N', 'W']) { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const t = w.tab('A'); let p = await t.open(); await start(p, 'green'); await w.advance(1000);
    const wi = workIdx(cur(w).exercises[0]); await logSet(p, 0, wi[0], { rpe: 8 }); await w.advance(2000);
    p.unload(); const st = w.stored(), x = st.current.exercises[0].sets[wi[0]]; x.actualW = 135; delete x.okW; w.local.set(KEY, JSON.stringify(st));
    p = await t.open(); p.blurChange = model === 'W'; await w.advance(1000);
    await p.type(`#w-0-${wi[0]}`, '135.0'); await w.advance(600);
    await p.trustedTap(doneBtn(0, wi[1]), [340, 571], 600);
    const e = cur(w).exercises[0];
    expect(/set 1: 135/.test(checkFor(p) || '') && !e.sets[wi[1]].done, `a check opened by leaving the field takes the tap, model ${model}: set 2 is not ticked`, { sheet: checkFor(p), sets: setsOf(e) }); }
  // Editing a logged session: a sane value typed, then "Save changes" with the field focused saves that value.
  for (const model of ['N', 'W']) { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); p.blurChange = model === 'W'; await start(p, 'green'); await w.advance(1000);
    const wi = workIdx(cur(w).exercises[0]);
    for (const i of wi) { await w.advance(1000); await logSet(p, 0, i, { rpe: 8 }); }
    await w.advance(1000); await finish(p, 2);
    const id = w.stored().sessions[w.stored().sessions.length - 1].id;
    await p.click('#tabbar button[data-view="history"]'); await openRow(p, id); await p.click(`[data-action="edit-session"][data-id="${id}"]`);
    await w.advance(1000); await p.type(`#w-0-${workIdx(cur(w).exercises[0])[1]}`, '250');
    await p.trustedTap('[data-action="edit-save"]', [200, 700], 100);
    const saved = w.stored().sessions.find(x => x.id === id).exercises[0].sets.filter(x => x.kind === 'work').map(x => x.actualW);
    expect(!w.stored().current && saved[1] === 250 && p.toasted('Session updated') && !p.errors.length, `editing a logged session, model ${model}: 250 typed into set 2, then "Save changes" 100 ms later saves 250`, { saved, editing: !!w.stored().current }); }
  // "Fix it" digits corrected to a sane value, then another row's tick: committed once, the same under both models.
  const fixed = [];
  for (const model of ['N', 'W']) { const w = new World(); seed(w, { blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4 });
    const p = await w.tab('A').open(); p.blurChange = model === 'W'; await start(p, 'green');
    const sets = cur(w).exercises[0].sets, top = sets.findIndex(x => x.open), other = sets.findIndex((x, i) => i !== top && !x.done), f = `#w-0-${top}`, sane = 365; // the top single has no planned weight (this typed "null", C1P13-02): the max is a value the check lets by
    await p.change(f, '3650'); await p.click('#overlay [data-action="check-fix"]');
    const n0 = p.toasts.length; await p.type(f, String(sane)); await w.advance(600);
    await p.trustedTap(doneBtn(0, other), [340, 400], 600);
    const ex = cur(w).exercises[0];
    expect(!checkFor(p) && ex.sets[top].actualW === sane && !ex.sets[top].done && ex.sets[other].done && !p.errors.length, `after "Fix it", a sane ${sane} typed, then another row's tick, model ${model}: no check; ${sane} is stored and the tick acts`, { sets: setsOf(ex), sheet: checkFor(p) });
    fixed.push(JSON.stringify({ sets: setsOf(ex), toasts: p.toasts.slice(n0) })); }
  expect(fixed[0] === fixed[1], 'after "Fix it": the same sets and toasts under both models (committed once)', fixed);
});
// A15-R2-02: in History, "‹ Earlier" and "Later ›" under a chart moved 46-138 px on almost every tap, because the
// chart was held still and the session details above the buttons change length. The tapped button now holds itself
// still. This DOM has no layout: a step button reports its top as 400 + 30 x (the session number shown beside it), so
// one step earlier puts it 30 px higher, and the scroll must follow it.
test('Earlier and Later stay under the finger (A15-R2-02)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  for (let n = 0; n < 5; n++) {
    await start(p, 'green'); await w.advance(1000);
    const exs = cur(w).exercises;
    for (let ei = 0; ei < exs.length; ei++) if (exs[ei].lift) for (const si of workIdx(cur(w).exercises[ei])) { await w.advance(1000); if (cur(w).exercises[ei].sets[si]) await logSet(p, ei, si, { rpe: 8 }); }
    await w.advance(1000); await finish(p, 2); await w.advance(3600e3);
  }
  await p.click('#tabbar button[data-view="history"]');
  const cv = p.el('#c-squat'); p.fire(cv, 'click', { clientX: 330, clientY: 40 }); await w.settle(); // a pick on a dot
  const nav = () => { const s = p.$('#trend-card .pt-nav .num'); return s ? s.textContent.split(' of ').map(Number) : [null, null]; }, shown = () => nav()[0];
  const [k0, n] = nav(), dir = k0 > 2 ? -1 : 1, step = `#trend-card [data-action="chart-step"][data-dir="${dir}"]`, back = `#trend-card [data-action="chart-step"][data-dir="${-dir}"]`;
  expect(n >= 3 && k0 >= 1, 'the chart detail is open on a squat session, with three to step through', { k0, n });
  const pos = p.$('#trend-card .pt-nav .pt-pos');
  expect(!!pos && pos.dataset.w === '0'.repeat(String(n).length) + ' of ' + n, 'the session number keeps the room of its widest value, so the row never re-wraps as it gains a digit (A15-C4-02)', pos && pos.dataset.w);
  const rect = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () {
    const t = this.dataset && this.dataset.action === 'chart-step' ? 400 + 30 * (Number((this.parentNode.textContent.match(/(\d+) of/) || [])[1]) || 0) : this.id === 'c-squat' ? 100 : 0;
    const h = this.classList && this.classList.contains('pt-card') ? 300 + 10 * (Number((this.textContent.match(/(\d+) of/) || [])[1]) || 0) : 36; // the details' height changes per session (A15-R3-02)
    return { top: t, bottom: t + h, left: 0, right: 0, width: 0, height: h, x: 0, y: t };
  };
  try {
    const sc = p.$('#scroller'); sc.scrollTop = 600;
    await p.trustedTap(step, [60, 520], 500);
    expect(shown() === k0 + dir && sc.scrollTop === 600 + 30 * dir, 'one step: the scroll follows the tapped button by its 30 px', { shown: shown(), scroll: sc.scrollTop });
    const minH = () => (p.$('#trend-card .pt-card') || { style: {} }).style.minHeight;
    expect(minH() === (300 + 10 * k0) + 'px', 'a step keeps the details at least as tall as they were, so at the top of History nothing moves (A15-R3-02)', { minH: minH(), was: 300 + 10 * k0 });
    await p.trustedTap(step, [60, 520], 200);
    expect(shown() === k0 + 2 * dir && sc.scrollTop === 600 + 60 * dir, 'a second tap 200 ms later steps again, and the button is still under the finger', { shown: shown(), scroll: sc.scrollTop });
    await p.trustedTap(back, [200, 520], 500);
    expect(shown() === k0 + dir && sc.scrollTop === 600 + 30 * dir, 'the other button holds itself the same way', { shown: shown(), scroll: sc.scrollTop });
    p.fire(p.el('#c-squat'), 'click', { clientX: 300, clientY: 40 }); await w.settle(); // a pick while the details are open
    expect(!!p.$('#trend-card .pt-nav') && !minH(), 'a pick starts the details afresh (no kept height)', minH());
    const y0 = sc.scrollTop; await p.trustedTap('#trend-card [data-action="chart-close"]', [340, 300], 500);
    expect(!p.$('#trend-card .pt-nav') && sc.scrollTop === y0, 'Close holds the chart, as before', sc.scrollTop);
    p.fire(p.el('#c-squat'), 'click', { clientX: 330, clientY: 40 }); await w.settle(); // a new pick
    expect(!!p.$('#trend-card .pt-nav') && !minH(), 'Close, then a new pick, starts the details afresh (no kept height)', minH());
  } finally { Element.prototype.getBoundingClientRect = rect; }
});
// A15-R2-04: the rest bar's label was chosen when the set was ticked, before the fatigue stop could cut the rest of
// the exercise, so it went on naming the finished exercise ("· Competition Squat", "Next: Competition Squat"). The
// same after "Cut the remaining sets" or deleting the last open set. It now names what comes next, and Restore or
// Undo delete puts it back. The rest itself is neither restarted nor made longer.
test('the rest bar names the next exercise after a fatigue stop, a cut or a delete (A15-R2-04)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const ex = (i) => cur(w).exercises[i], wi = workIdx(ex(0)), n0 = ex(0).name, n1 = ex(1).name;
  const bar = () => { const t = p.$('#timer .t-sub'); return t ? t.textContent : ''; };
  await logSet(p, 0, wi[0], { r: ex(0).sets[wi[0]].reps - 1, rpe: 10 });
  const end = w.stored().timer && w.stored().timer.end;
  expect(ex(0).autoStopped && ex(0).sets.every(x => x.done || x.kind !== 'work'), 'a missed rep at RPE 10 fires the fatigue stop and cuts the rest of the exercise');
  expect(w.stored().timer.label === n1 && bar().endsWith(n1) && w.stored().timer.end === end, 'the running rest names the next exercise, with the same end time', { label: w.stored().timer.label, bar: bar() });
  await p.click('#main [data-action="restore-sets"][data-ei="0"]');
  expect(w.stored().timer.label === n0 && bar().endsWith(n0) && w.stored().timer.end === end, 'Restore puts the label back', { label: w.stored().timer.label, bar: bar() });
  // "Cut the remaining sets" by hand.
  await p.click('#main [data-action="cut-sets"][data-ei="0"]');
  expect(w.stored().timer.label === n1 && w.stored().timer.end === end, '"Cut the remaining sets": the next exercise', w.stored().timer.label);
  // Deleting the last open set, then Undo delete.
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const q = await w2.tab('B').open(); await start(q, 'green'); await w2.advance(1000);
  const e2 = () => cur(w2).exercises[0], wj = workIdx(e2());
  for (const i of wj.slice(0, -1)) { await w2.advance(1000); await logSet(q, 0, i, { rpe: 8 }); }
  expect(w2.stored().timer.label === n0, 'resting after a set with one left: the bar names this exercise', w2.stored().timer.label);
  await q.click('#main [data-action="edit-sets"][data-ei="0"]');
  await q.click(`#main button.del[data-ei="0"][data-si="${wj[wj.length - 1]}"]`);
  expect(w2.stored().timer && w2.stored().timer.label === n1, 'the last open set deleted: the next exercise', w2.stored().timer && w2.stored().timer.label);
  await q.click('#main [data-action="undo-del"][data-ei="0"]');
  expect(w2.stored().timer.label === n0, 'Undo delete puts it back', w2.stored().timer.label);
  await w2.advance(1000); await logSet(q, 0, wj[wj.length - 1], { rpe: 8 });
  expect(w2.stored().timer.label === n1, 'the last work set ticked with the warm-ups left unticked: the next exercise', w2.stored().timer.label);
});
// A15-R3-03: cut sets that come back because a reading was corrected in its field, or because a mid-session max change
// rebased the session, left the rest bar naming the next exercise. They now put this exercise's name back.
test('cut sets that come back put the rest label back: a corrected field, a max change (A15-R3-03)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const ex = (i) => cur(w).exercises[i], wi = workIdx(ex(0)), n0 = ex(0).name, n1 = ex(1).name, reps = ex(0).sets[wi[0]].reps;
  const bar = () => { const t = p.$('#timer .t-sub'); return t ? t.textContent : ''; };
  await logSet(p, 0, wi[0], { r: reps - 1, rpe: 10 }); // a mistyped rep count: the fatigue stop cuts the rest
  const end = w.stored().timer && w.stored().timer.end;
  expect(ex(0).autoStopped && w.stored().timer.label === n1, 'the stop names the next exercise', w.stored().timer && w.stored().timer.label);
  await p.change(`#r-0-${wi[0]}`, String(reps)); // the reps corrected in the field
  expect(!ex(0).autoStopped && workIdx(ex(0)).length === wi.length && w.stored().timer.label === n0 && bar().endsWith(n0) && w.stored().timer.end === end, 'the sets come back and the bar names this exercise again, with the same end time', { label: w.stored().timer.label, bar: bar(), sets: workIdx(ex(0)).length });
  // A stop on a later set still 2+ over target, then a lower max (365 -> 320) under which it no longer holds.
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const q = await w2.tab('B').open(); await start(q, 'green'); await w2.advance(1000);
  const e2 = () => cur(w2).exercises[0];
  await logSet(q, 0, wi[0], { rpe: 10 }); await w2.advance(1000); await logSet(q, 0, wi[1], { rpe: 10 });
  expect(e2().autoStopped && w2.stored().timer.label === n1, 'a second set still far over target stops the exercise', w2.stored().timer && w2.stored().timer.label);
  await q.click('#tabbar button[data-view="settings"]'); await q.change('#set-1rm-squat', '320');
  expect(w2.stored().lifts.squat.oneRM === 320 && !e2().autoStopped && workIdx(e2()).length === wi.length && w2.stored().timer.label === n0, 'the max change rebases the session, the sets come back, and the label names this exercise', { label: w2.stored().timer.label, sets: workIdx(e2()).length, max: w2.stored().lifts.squat.oneRM });
});
test('a sane typed weight is still saved as you type and survives a reload (A15-R2-01)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'); let p = await A.open(); await start(p, 'green'); await w.advance(1000);
  const si = workIdx(cur(w).exercises[0])[0];
  await p.type(`#w-0-${si}`, '250'); await w.advance(400);
  expect(cur(w).exercises[0].sets[si].actualW === 250, 'saved 350 ms after the last key', cur(w).exercises[0].sets[si].actualW);
  A.reload(); await w.settle(); p = A.page;
  expect(cur(w).exercises[0].sets[si].actualW === 250 && p.$(`#w-0-${si}`).value === '250', 'kept across a reload', p.$(`#w-0-${si}`).value);
});
// A15-C2-01: deleting a set in Remove-sets mode ends the mode, and the next set moves up, so its tick lands where the
// × was. A second tap meant for another × (450-600 ms later, past the double-tap guard) logged that set, started a
// rest and opened the RPE sheet. For 700 ms after a delete, trusted taps are ignored.
test('a delete in Remove-sets mode ignores the next tap for 700 ms (A15-C2-01)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  await w.advance(1000);
  const ex = () => cur(w).exercises[1], wi = workIdx(ex()), n = ex().sets.length, si = wi[wi.length - 2];
  await p.trustedTap('#main button[data-action="edit-sets"][data-ei="1"]', [300, 200]);
  await p.trustedTap(`#main button.del[data-ei="1"][data-si="${si}"]`, [360, 520]);
  expect(ex().sets.length === n - 1 && !!p.$(doneBtn(1, si)), 'the set is deleted and the next one\'s tick is in its place', ex().sets.length);
  await p.trustedTap(doneBtn(1, si), [360, 520], 450);
  expect(!ex().sets[si].done && !p.sheet(), '450 ms later a tap on that spot logs nothing', { done: ex().sets[si].done });
  await p.trustedTap(doneBtn(1, si), [360, 520], 400);
  expect(ex().sets[si].done, 'a tap 850 ms after the delete logs the set as usual');
});

// C1P5-01: a value typed into an unticked set, then that row's own tick: the tick opens the typo check, and the check
// takes the focus. A browser that sends change as the focus leaves an edited field (model W: headless Edge does, for a
// focus moved by script) used to open the check again for the same value, and that second check forgot the tick, so
// "Keep" or "Use" stored the weight and left the set unticked. The same happened under both models after "Fix it"
// (the field's re-check on focusout). The check already open for that value is the answer now; the tick still happens.
test('A16-C1P5-01: the row\'s own tick asks once, and "Keep" or "Use" still ticks the set, under both blur models', async () => {
  for (const model of ['N', 'W']) for (const answer of ['keep', 'use']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); p.blurChange = model === 'W'; await start(p, 'green'); await w.advance(1000);
    const si = workIdx(cur(w).exercises[0])[0], plan = cur(w).exercises[0].sets[si].w;
    await p.type(`#w-0-${si}`, '135'); await w.advance(600);
    await p.trustedTap(doneBtn(0, si), [340, 500], 600);
    expect(/set 1: 135/.test(checkFor(p) || '') && !cur(w).exercises[0].sets[si].done, `[${model} ${answer}] the row's own tick opens the check and does not tick yet`, checkFor(p));
    await p.trustedTap(`#overlay [data-action="check-${answer}"]`, [200, 600], 500);
    const x = cur(w).exercises[0].sets[si];
    expect(x.done && x.actualW === (answer === 'use' ? plan : 135) && !checkFor(p), `[${model} ${answer}] the answer ticks the set at ${answer === 'use' ? 'the plan' : '135'}`, { done: x.done, w: x.actualW, plan, sheet: checkFor(p) });
  }
  // After "Fix it" the digits wait in the field, to be checked again when it is left; the row's own tick on them asks, and "Keep" ticks.
  for (const model of ['N', 'W']) {
    const w = new World(); seed(w, { blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4 });
    const p = await w.tab('A').open(); p.blurChange = model === 'W'; await start(p, 'green');
    const top = cur(w).exercises[0].sets.findIndex(x => x.open), f = `#w-0-${top}`;
    await p.change(f, '3650', true); await p.click('#overlay [data-action="check-fix"]');
    expect(p.active === p.$(f) && p.$(f).value === '3650', `[${model} fix] "Fix it" leaves 3650 in the focused field`);
    await p.trustedTap(doneBtn(0, top), [340, 500], 600);
    const asked = checkFor(p);
    if (p.$('#overlay [data-action="check-keep"]')) await p.trustedTap('#overlay [data-action="check-keep"]', [200, 600], 500);
    const x = cur(w).exercises[0].sets[top];
    expect(!!asked && x.done && x.actualW > 365 && !checkFor(p), `[${model} fix] the row's own tick asks once more, and "Keep" ticks the single`, { asked, done: x.done, w: x.actualW, sheet: checkFor(p) });
  }
});

// C1P5-03: paths that save, delete or complete, which no test reached (the mutation map of audit 16: deleting their
// save() or their whole case left every test green). Each reads back what is stored, not what is drawn.
test('A16-C1P5-03: Start over erases the stored program and every session', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await finish(p, 2); await skipDay(p);
  expect(w.stored().sessions.length === 2, 'two sessions on record first');
  await p.click('#tabbar [data-view="settings"]'); await p.click('[data-action="reset-confirm"]');
  expect(w.stored().sessions.length === 2, 'the first tap only asks');
  await p.click('[data-action="reset"]');
  const st = w.stored();
  expect(st && !st.setupDone && st.sessions.length === 0 && !st.current && !st.timer, 'stored: no program, no sessions', st && { setupDone: st.setupDone, n: st.sessions.length });
  expect(!!p.$('[data-action="setup-next"]'), 'and the setup screen is shown');
  { const A = p.tab; A.reload(); await w.settle(); expect(!!A.page.$('[data-action="setup-next"]') && !w.stored().setupDone, 'a reload stays on setup'); }
});
test('A16-C1P5-03: Deload now and Easy week are stored and undone exactly', async () => {
  for (const [ask, act, logLine] of [['deload-now-confirm', 'deload-now', 'Deload started early.'], ['rest-now-confirm', 'rest-now', 'Easy week inserted.']]) {
    const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 1, macroPos: 0 });
    const p = await w.tab('A').open(); await p.click('#tabbar [data-view="program"]');
    const before = canon(w.stored().program);
    await p.click(`[data-action="${ask}"]`);
    expect(canon(w.stored().program) === before, `[${act}] the first tap only asks`);
    await p.click(`[data-action="${act}"]`);
    const st = w.stored(), pos = E.positionLabel(st);
    expect(canon(st.program) !== before && (act === 'deload-now' ? pos.isDeload : pos.isRest) && st.log[0].msg === logLine && st.undo, `[${act}] the light week is stored, logged and can be undone`, { pos, log: st.log[0], undo: !!st.undo });
    await p.click('[data-action="undo"]');
    expect(canon(w.stored().program) === before && !w.stored().undo, `[${act}] Undo puts the program back exactly`, diffKeys(JSON.parse(before), w.stored().program));
  }
});
test('A16-C1P5-03: a layoff of 16 days: Ease back in lowers the maxes, Carry on keeps them, and each is asked once', async () => {
  for (const how of ['layoff-ease', 'layoff-skip']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
    const A = w.tab('A'), p = await A.open(); await start(p, 'green'); await finish(p, 2);
    const rm0 = w.stored().lifts.squat.oneRM;
    w.now += 16 * 864e5; A.reload(); await w.settle(); const q = A.page;
    expect(!!q.$(`[data-action="${how}"]`), `[${how}] after 16 days Today offers the layoff choice`);
    await q.click(`[data-action="${how}"]`);
    const st = w.stored();
    expect(!!st.program.layoffHandled && (how === 'layoff-ease' ? st.lifts.squat.oneRM < rm0 && st.lastReport.title === 'Back after a layoff' : st.lifts.squat.oneRM === rm0 && st.log[0].msg === 'Carried on as planned after a layoff.'), `[${how}] stored: ${how === 'layoff-ease' ? 'maxes lowered, the report' : 'maxes kept, the log line'}`, { handled: st.program.layoffHandled, rm0, rm: st.lifts.squat.oneRM, log: st.log[0] });
    A.reload(); await w.settle();
    expect(!A.page.$('[data-action="layoff-ease"]') && !A.page.$('[data-action="layoff-skip"]'), `[${how}] and not asked again after a reload`);
  }
});
test('A16-C1P5-03: a backup pasted in Settings replaces the data once confirmed', async () => {
  const src = new World(); seed(src, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const s0 = await src.tab('S').open(); await start(s0, 'green'); await finish(s0, 2); await start(s0, 'green'); await finish(s0, 3);
  const backup = src.raw(), ids = JSON.parse(backup).sessions.map(x => x.id);
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await skipDay(p); await start(p, 'green'); await finish(p, 2);
  const mine = w.raw();
  await p.click('#tabbar [data-view="settings"]'); await p.click('[data-action="import-toggle"]');
  await p.change('#import-text', backup); await p.click('[data-action="import"]');
  expect(w.raw() === mine && !!p.$('[data-action="restore-confirm"]'), 'with sessions here, the restore asks first and changes nothing yet');
  await p.click('[data-action="restore-confirm"]');
  const st = w.stored();
  expect(canon(st.sessions.map(x => x.id)) === canon(ids) && st.lastBackupKind === 'restore' && st.lastBackupAt > 0 && p.toasted('Restored: 2 sessions'), 'confirmed: the backup\'s sessions are stored, counted as a backup, and said', { ids: st.sessions.map(x => x.id), kind: st.lastBackupKind, toasts: p.toasts });
  expect(!!p.$('[data-action="checkin"]'), 'and Today is shown');
  await p.click('#tabbar [data-view="settings"]'); await p.click('[data-action="import-toggle"]'); await p.change('#import-text', '{"settings":1}'); await p.click('[data-action="import"]');
  expect(canon(w.stored().sessions.map(x => x.id)) === canon(ids) && p.toasted('That does not look like a ReadySet backup'), 'text that is not a backup changes nothing and says so');
});


// A missed opener single (Strength week 3) fires the fatigue stop before any work set is lifted. The sets that come back,
// by Restore or by unticking the opener, are the plan's: its reps and its percentage (so a max change still rebases them),
// not a default of 5 reps (C1P1-01).
test('sets cut after a missed opener come back as planned (C1P1-01)', async () => {
  for (const how of ['restore', 'untick']) {
    const w = new World(); seed(w, { blockIdx: 1, week: 3, dayIdx: 0, macroPos: 2 });
    const p = await w.tab('A').open(); await start(p, 'green');
    const ex = () => cur(w).exercises[0], plan = ex().sets.filter(x => x.kind === 'work').map(x => [x.reps, x.pct]);
    const oi = ex().sets.findIndex(x => x.kind === 'single');
    expect(oi >= 0 && plan.length === 3, how + ': Strength week 3 opens with a single, then three work sets', plan);
    await logSet(p, 0, oi, { r: 0 });
    const chk = p.sheet(); if (chk && /Check this/.test(chk.textContent)) { const b = chk.querySelector('[data-action="check-keep"],[data-action="check-use"]'); if (b) await p.click(b); }
    expect(ex().autoStopped && !ex().sets.some(x => x.kind === 'work'), how + ': a missed opener cuts the work sets', ex().sets.map(x => x.kind));
    if (how === 'restore') await p.click('#main [data-action="restore-sets"][data-ei="0"]');
    else { await w.advance(1000); await p.click(doneBtn(0, oi)); }
    const back = ex().sets.filter(x => x.kind === 'work').map(x => [x.reps, x.pct]);
    expect(JSON.stringify(back) === JSON.stringify(plan), how + ': the sets come back with the plan\'s reps and percentage', { back, plan });
  }
});
// C1P6 (audit 16, the session screen): each test names the finding it guards (cycle-1-p6 of the audit).
// A stand-in for layout: every note and set row before an element (in document order) takes 50 px, and the scroller's
// scrollTop moves everything up. Enough to see whether a redraw keeps the tapped row where it was.
function layoutStub(p) {
  const sc = p.$('#scroller'), main = p.$('#main');
  const topOf = (el) => { let y = 0; const walk = (n) => { if (n === el) return true; if (n.classList && (n.classList.contains('ex-note') || n.classList.contains('set'))) y += 50; for (const c of n.children || []) if (walk(c)) return true; return false; }; return walk(main) ? y - sc.scrollTop : 0; };
  const rect = Element.prototype.getBoundingClientRect;
  Element.prototype.getBoundingClientRect = function () { const t = this.isConnected ? topOf(this) : 0; return { top: t, bottom: t + 50, left: 0, right: 320, width: 320, height: 50, x: 0, y: t }; };
  sc.scrollTop = 1000;
  return { sc, topOf, undo: () => { Element.prototype.getBoundingClientRect = rect; } };
}
test('A16-C1P6-01: "Enter the weight first" keeps none of what the tick read, so a slip in the reps is not stored unasked', async () => {
  for (const model of ['N', 'W']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); p.blurChange = model === 'W'; await start(p, 'green'); await w.advance(1000);
    const ei = cur(w).exercises.findIndex(e => e.needsWeight), si = cur(w).exercises[ei].sets.findIndex(x => x.kind === 'work');
    await p.type(`#r-${ei}-${si}`, '40'); await w.advance(100);
    await p.trustedTap(doneBtn(ei, si), [340, 500], 600);
    expect(/Enter the weight first/.test(p.toasts.slice(-1)[0] || ''), `[${model}] the tick asks for the weight`, p.toasts);
    await logSet(p, 0, workIdx(cur(w).exercises[0])[0], { rpe: 8 }); await w.advance(1000); // any later save writes memory to disk
    const x = cur(w).exercises[ei].sets[si];
    expect(x.actualReps == null && !x.autoReps && !x.done, `[${model}] the 40 (30 once clamped) typed into the reps is not stored`, { reps: x.actualReps, auto: x.autoReps });
  }
});
test('A16-C1P6-02: an exercise skipped after its set started the rest is not what the rest bar names next', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const ei = cur(w).exercises.findIndex(e => e.optional), e = cur(w).exercises[ei], si = e.sets.findIndex(x => x.kind === 'work');
  if (e.needsWeight) await p.change(`#w-${ei}-${si}`, '50');
  await logSet(p, ei, si, {}); await w.advance(500);
  expect(w.stored().timer && w.stored().timer.label === e.name, 'the rest names the exercise it came from', w.stored().timer);
  await p.click(`#main [data-action="toggle-skip"][data-ei="${ei}"]`); await w.advance(500);
  const next = cur(w).exercises.find(x => x !== e && x.sets.some(y => !y.done && y.kind !== 'warm'));
  expect(w.stored().timer && w.stored().timer.label === next.name && p.$('#timer .t-sub').textContent.includes(next.name), 'after Skip the bar names the next exercise you are doing', { label: w.stored().timer && w.stored().timer.label, next: next.name });
});
test('A16-C1P6-03: a sane weight typed, then a touch on "+30s" or a tab, carries to the later sets under both blur models', async () => {
  for (const target of ['#timer [data-action="timer-add"]', '#tabbar button[data-view="program"]']) for (const model of ['N', 'W']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); p.blurChange = model === 'W'; await start(p, 'green'); await w.advance(1000);
    const wi = workIdx(cur(w).exercises[0]); await logSet(p, 0, wi[0], { rpe: 8 }); await w.advance(2000);
    const v = cur(w).exercises[0].sets[wi[1]].w + 10, end0 = w.stored().timer.end;
    await p.type(`#w-0-${wi[1]}`, String(v)); await w.advance(600);
    const taken = await p.fastTap(target, [300, 800], 600); await w.advance(1000);
    const sets = cur(w).exercises[0].sets;
    expect(taken && sets[wi[1]].actualW === v && sets[wi[2]].actualW === v && sets[wi[2]].carriedFrom === wi[1] && !p.sheet(), `${/timer/.test(target) ? '"+30s"' : 'a tab'}, model ${model}: set 2 holds ${v} and set 3 carries it`, setsOf(cur(w).exercises[0]));
    if (/timer/.test(target)) expect(w.stored().timer.end === end0 + 30000, `"+30s", model ${model}: and the 30 s are added`, w.stored().timer.end - end0);
    else expect(p.$('#tabbar button[aria-current="page"]').dataset.view === 'program', `a tab, model ${model}: and Program opens`);
  }
});
test('A16-C1P6-04: every work set cut by a missed opener, then a max raised: Restore brings them back on the new plan', async () => {
  const w = new World(); seed(w, { blockIdx: 1, week: 3, dayIdx: 0, macroPos: 1 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const ex = () => cur(w).exercises[0], oi = ex().sets.findIndex(x => x.kind === 'single');
  await logSet(p, 0, oi, { r: 0, rpe: 10 }); await w.advance(1000);
  expect(!ex().sets.some(x => x.kind === 'work') && ex().cut === 3, 'the missed opener cut the three work sets', ex().sets.map(x => x.kind));
  await p.click('#tabbar [data-view="settings"]'); await p.change('[data-setting="1rm:squat"]', '385');
  await p.click('#tabbar [data-view="today"]'); await p.click('#main [data-action="restore-sets"][data-ei="0"]');
  const st = w.stored(), plan = E.buildSession(st, st.current.mode).exercises.find(x => x.slotKey === ex().slotKey).sets.find(x => x.kind === 'work').w;
  const back = ex().sets.filter(x => x.kind === 'work');
  expect(st.lifts.squat.oneRM === 385 && back.length === 3 && back.every(x => x.w === plan) && ex().plannedW === plan, 'the restored sets carry the new plan\'s weight, and the correction aims from it', { plan, plannedW: ex().plannedW, back: back.map(x => x.w) });
});
test('A16-C1P6-05: a logged session holds what a reload gives, so the first hide after a reload writes nothing', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'), p = await A.open(); await start(p, 'green'); await w.advance(1000);
  const wi = workIdx(cur(w).exercises[0]); await logSet(p, 0, wi[0], { rpe: 8 }); await finish(p, 2); await w.advance(1000);
  const s = w.stored().sessions.slice(-1)[0], raw = JSON.parse(w.raw()).sessions.slice(-1)[0];
  expect(!['startedAt', 'finishedAt', 'estMinutes', 'cardioMin'].some(k => k in raw) && !raw.exercises.some(e => e.sets.some(x => x.autoW || (x.autoReps && !e.repRange))), 'stored: no open-session fields left on the logged session', Object.keys(raw));
  expect(s.durationMin > 0, 'the duration was taken from them first', s.durationMin);
  const before = w.raw(); A.reload(); await w.settle(); await w.advance(500); await A.page.show(false);
  expect(w.raw() === before, 'a reload, then a hide: the stored copy is not rewritten');
});
test('A16-C1P6-07: a typed value committed by the tap that leaves the field keeps that control under the finger', async () => {
  for (const model of ['N', 'W']) for (const which of ['Remove sets', 'the next tick']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); p.blurChange = model === 'W'; await start(p, 'green'); await w.advance(1000);
    const wi = workIdx(cur(w).exercises[0]); await logSet(p, 0, wi[0], {}); await w.advance(1000);
    expect(!cur(w).exercises[0].adjNote, `[${model} ${which}] no note before`);
    const L = layoutStub(p);
    try {
      await p.type(`#r-0-${wi[0]}`, '5'); await w.advance(600); // 5 of 8: a short set re-aims the next sets, and the note appears above them
      const sel = which === 'Remove sets' ? '#main [data-action="edit-sets"][data-ei="0"]' : doneBtn(0, wi[1]), row = which === 'Remove sets' ? sel : `#main .ex[data-ei="0"] .set[data-si="${wi[1]}"]`;
      const t0 = L.topOf(p.$(row));
      await p.trustedTap(sel, [300, 500], 600);
      const t1 = L.topOf(p.$(row));
      expect(/next sets down|Fatigue stop: reps were missed/.test(cur(w).exercises[0].adjNote || '') && t1 === t0, `[${model} ${which}] the note appeared and the control did not move`, { t0, t1, note: cur(w).exercises[0].adjNote });
    } finally { L.undo(); }
  }
});
test('A16-C1P6-08: a typo-check answer that ticks the set keeps that row under the finger', async () => {
  for (const answer of ['keep', 'use']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
    const e = cur(w).exercises[0], wi = workIdx(e);
    for (let si = 0; si < wi[0]; si++) { await p.trustedTap(doneBtn(0, si), [340, 100 + si * 60], 600); }
    const L = layoutStub(p), row = `#main .ex[data-ei="0"] .set[data-si="${wi[0]}"]`;
    try {
      await p.type(`#w-0-${wi[0]}`, '25'); await w.advance(600);
      await p.trustedTap(doneBtn(0, wi[0]), [340, 500], 600);
      const t0 = L.topOf(p.$(row));
      await p.trustedTap(`#overlay [data-action="check-${answer}"]`, [200, 600], 600);
      const t1 = L.topOf(p.$(row));
      expect(cur(w).exercises[0].sets[wi[0]].done && !!p.$('#main .warm-sum') && t1 === t0, `"${answer}": the set is ticked, the warm-ups fold above it, and the row stays where it was`, { t0, t1, done: cur(w).exercises[0].sets[wi[0]].done });
    } finally { L.undo(); }
  }
});
// C1P13-01 (audit 19): this DOM let a click and typing reach what is inside a folded card, whose body is inert and unseen
// on the phone, and 17 tests used Settings that way: every card drawn inert, open or not, passed them all.
test('A19-P13-01: what is in a folded card is out of reach until its header opens it', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await p.click('#tabbar [data-view="settings"]');
  const card = () => p.el('[data-action="reset-confirm"],[data-action="reset"]').closest('.fold'), inert = () => card().querySelector('.fold-body').hasAttribute('inert');
  expect(card().classList.contains('closed') && inert(), 'Start over sits in a card that starts folded, its body inert');
  const ev = p.fire(p.el('[data-action="reset-confirm"]'), 'click', {}); await w.settle();
  expect(ev.dropped === true && !p.$('[data-action="reset"]') && card().classList.contains('closed'), 'a click aimed into the folded card reaches nothing');
  await p.click('[data-action="reset-confirm"]');
  expect(!card().classList.contains('closed') && !inert() && !!p.$('[data-action="reset"]'), 'the step opens the card by its header first, and then the button answers', { closed: card().classList.contains('closed'), inert: inert() });
  const open = p.$$('#main .fold').filter(x => !x.classList.contains('closed'));
  expect(open.length >= 1 && open.every(x => !x.querySelector('.fold-body').hasAttribute('inert')) && p.$$('#main .fold.closed').every(x => x.querySelector('.fold-body').hasAttribute('inert')), 'every open card can be used and every folded one cannot', open.length);
});
test('A16-C1P6-D02: the warm-ups fold near the page top: a spacer holds the ticked row, and goes unseen once scrolled past', async () => {
  for (const scrolled of [40, 0]) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
    const wi = workIdx(cur(w).exercises[0]);
    for (let si = 0; si < wi[0]; si++) await logSet(p, 0, si, { rpe: 8 });
    // the layout stand-in of layoutStub, with the spacer's own height, and a scroll that cannot go above 0 (as a browser's)
    const sc = p.$('#scroller'), main = p.$('#main'); let y = 0;
    Object.defineProperty(sc, 'scrollTop', { get: () => y, set: (v) => { y = Math.max(0, v); }, configurable: true });
    const topOf = (el) => { let t = 0; const walk = (n) => { if (n === el) return true; if (n.id === 'foldpad') t += parseFloat(n.style.height) || 0; if (n.classList && (n.classList.contains('ex-note') || n.classList.contains('set'))) t += 50; for (const c of n.children || []) if (walk(c)) return true; return false; }; return walk(main) ? t - y : 0; };
    const rect = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () { const t = this.isConnected ? topOf(this) : 0; return { top: t, bottom: t + 50, left: 0, right: 320, width: 320, height: 50, x: 0, y: t }; };
    try {
      const row = `#main .ex[data-ei="0"] .set[data-si="${wi[0]}"]`; sc.scrollTop = scrolled;
      const t0 = topOf(p.$(row));
      await p.trustedTap(doneBtn(0, wi[0]), [340, 500], 600);
      if (p.sheet() && p.sheet().querySelector('.rpegrid')) await p.trustedTap('#overlay [data-action="rpe-pick"][data-v="8"]', [200, 600], 600);
      const t1 = topOf(p.$(row)), pad = p.$('#foldpad'), ph = pad ? parseFloat(pad.style.height) : 0;
      expect(cur(w).exercises[0].sets[wi[0]].done && !!p.$('#main .warm-sum') && t1 === t0 && ph > 0, `[scroll ${scrolled}] the warm-ups fold, a ${ph} px spacer takes the room the top cannot give, and the ticked row stays where it was`, { t0, t1, ph });
      sc.scrollTop += 10; p.fire(sc, 'scroll', {});
      expect(!!p.$('#foldpad') && topOf(p.$(row)) === t1 - 10, `[scroll ${scrolled}] a scroll of 10 px, still inside the spacer: it stays and the row moves the 10 px only`, { top: topOf(p.$(row)), t1 });
      sc.scrollTop += ph + 20; p.fire(sc, 'scroll', {});
      expect(!p.$('#foldpad') && topOf(p.$(row)) === t1 - ph - 30, `[scroll ${scrolled}] scrolled past it: the spacer goes, its height comes off the scroll, and the row does not jump`, { top: topOf(p.$(row)), want: t1 - ph - 30 });
    } finally { Element.prototype.getBoundingClientRect = rect; }
  }
});
test('A16-C1P6-10: the folded warm-ups and the warm-up ramp name their exercise', async () => {
  { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); await start(p, 'green');
    const e = cur(w).exercises[0], wi = workIdx(e); for (let si = 0; si <= wi[0]; si++) await logSet(p, 0, si, { rpe: 8 });
    const b = p.$('#main .ex[data-ei="0"] .warm-sum'), n = b && b.getAttribute('aria-label');
    expect(n === `Show ${wi[0]} warm-up sets: ${e.name}`, 'the folded warm-ups say what a tap does and for which exercise', n); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, { warmupSets: false });
    const p = await w.tab('A').open(); await start(p, 'green');
    const names = p.$$('#main details.warm > summary').map(s => s.getAttribute('aria-label'));
    expect(names.length > 1 && new Set(names).size === names.length && names.every((n) => n && n.startsWith('Warm-up ramp: ')), 'with warm-up sets off, each ramp is named for its exercise', names); }
});
// C1P5's mutation map left these session paths with no test that could fail (cycle-1-p5, area-app-session leads).
test('Cardio is no step of a session (2026-12-15): the post screen saves it, Today plans no bike, a session an older build left on the bike step opens ready to save, and rides already logged stay', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, { cardioMin: 20 });
  const p = await w.tab('A').open();
  expect(!/bike|cardio/i.test(txtOf(p.$('.pv-time'))) && !/cardio/i.test(txtOf(p.$('[data-fold="today-week"]'))) && !/bike/i.test(txtOf(p.$('#main'))), 'Today plans no bike, and shows no cardio row while none is logged', txtOf(p.$('.pv-time')));
  await start(p, 'green');
  await p.click('[data-action="finish-lifting"]'); if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]');
  await p.click('[data-action="post-diff"][data-v="2"]');
  expect(txtOf(p.$('[data-action="post-next"]')) === 'Save session', 'the post screen\'s button saves the session', txtOf(p.$('[data-action="post-next"]')));
  await p.click('[data-action="post-next"]');
  let st = w.stored(), s = st.sessions[st.sessions.length - 1];
  expect(!st.current && s && !s.cardio && st.program.dayIdx === 1 && !p.$('[data-action="cardio-save"]') && !p.$('#cardio-min'), 'it is logged at once: no bike step, nothing asked', { current: !!st.current, cardio: s && s.cardio });
  expect(!('cardioMin' in JSON.parse(w.raw()).settings), 'the old bike target is not kept in storage', Object.keys(JSON.parse(w.raw()).settings));
  // a session the build before this one left on its bike step
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, {}, {}, (st0) => {
    const c = E.buildSession(st0, 'full'); for (const e of c.exercises) for (const x of e.sets) { x.done = true; x.actualW = x.w; x.actualReps = x.reps; }
    st0.current = Object.assign(c, { id: 's_old', ts: w2.now - 3600e3, date: iso(w2.now), mesoCount: 0, blockIdx: 0, dayIdx: 0, skippedSlots: [], phase: 'cardio', startedAt: w2.now - 3600e3, finishedAt: w2.now - 600e3, durationMin: 50, post: { difficulty: 3 }, cardioMin: 20, cardioRun: { start: w2.now - 300e3, pausedTotal: 0, paused: false } });
  });
  const q = await w2.tab('A').open();
  expect(!!q.$('[data-action="post-next"]') && q.$('[data-action="post-diff"][data-v="3"]').getAttribute('aria-pressed') === 'true' && !q.$('#cardio-clock'), 'it opens on the post screen with its rating, no bike clock');
  await q.click('[data-action="post-next"]');
  st = w2.stored(); s = st.sessions[st.sessions.length - 1];
  expect(!st.current && s.id === 's_old' && s.post.difficulty === 3 && !s.cardio && !/cardioRun|cardioMin/.test(w2.raw()), 'Save session logs it, with nothing of the bike step left in storage', Object.keys(s));
  // a ride logged with a session before the change stays with it, through an edit too
  const w3 = new World(); seed(w3, { blockIdx: 0, week: 1, dayIdx: 1, macroPos: 0 }, {}, {}, (st0) => {
    const c = E.buildSession(Object.assign({}, st0, { program: Object.assign({}, st0.program, { dayIdx: 0 }) }), 'full'); for (const e of c.exercises) for (const x of e.sets) { x.done = true; x.actualW = x.w != null ? x.w : 50; x.actualReps = x.reps; }
    st0.sessions.push(Object.assign(c, { id: 's_ride', ts: w3.now - 3600e3, date: iso(w3.now), mesoCount: 0, blockIdx: 0, dayIdx: 0, skippedSlots: [], post: { difficulty: 2 }, cardio: { min: 25, watts: 120, kcal: 180 }, savedAt: w3.now - 3000e3 }));
  });
  const r = await w3.tab('A').open();
  expect(/Cardio you logged\s*25 min · ~180 kcal/.test(txtOf(r.$('[data-fold="today-week"]'))) && /bike 25 min/.test(txtOf(r.$('[data-fold="today-last"]'))), 'a ride logged before the change still counts in the week and shows on the last session', txtOf(r.$('[data-fold="today-week"]')));
  await r.click('#tabbar [data-view="history"]'); await openRow(r, 's_ride');
  expect(/bike 25 min/.test(txtOf(r.$('.session-item[data-id="s_ride"] .hist-body'))), 'History keeps it on its row');
  await r.click('[data-action="edit-session"][data-id="s_ride"]');
  expect(!r.$('#edit-cardio') && !r.$('#edit-watts'), 'the editor has no bike fields');
  await r.change('#sess-notes', 'windy'); await r.click('[data-action="edit-save"]');
  const ed = w3.stored().sessions.find(x => x.id === 's_ride');
  expect(ed.edited && ed.notes === 'windy' && ed.cardio && ed.cardio.min === 25 && ed.cardio.kcal === 180, 'an edit of that session keeps its ride as it was', ed.cardio);
});
test('A16-C1P6-map: the session screen\'s counts, callouts, swaps, finish, post screen and swipe', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'); let p = await A.open(); await start(p, 'green'); await w.advance(1000);
  const c0 = cur(w), work = (e) => e.sets.filter(x => x.kind !== 'warm').length;
  const opt = c0.exercises.findIndex(e => e.optional), total = c0.exercises.reduce((n, e) => n + work(e), 0);
  expect(p.$('#main .pill').textContent === `0/${total} sets`, 'the pill counts working sets only (no warm-ups)', p.$('#main .pill').textContent);
  await p.click(`#main [data-action="toggle-skip"][data-ei="${opt}"]`);
  expect(p.$('#main .pill').textContent === `0/${total - work(c0.exercises[opt])} sets`, 'and leaves a skipped exercise out', p.$('#main .pill').textContent);
  await p.click(`#main [data-action="toggle-skip"][data-ei="${opt}"]`);
  expect(!p.$('#main .callout.warn'), 'a session started today has no "still open" callout');
  // The next set is marked on the exercise you are on; finished warm-ups do not stop "Finish lifting" from finishing.
  const wi = workIdx(c0.exercises[0]);
  expect(p.$$('#main .set.next').length === 1 && p.$('#main .ex[data-ei="0"] .set.next').dataset.si === '0', 'one next set: the first set of the first exercise', p.$$('#main .set.next').map(r => r.dataset.si));
  // a swap with a set logged is refused; swapping back to the plan's exercise un-pins the slot
  const sel = p.$('#main select[data-action="swap"]'), sei = Number(sel.dataset.ei), planned = c0.exercises[sei].ex, other = [...sel.querySelectorAll('option')].map(o => o.getAttribute('value')).filter(Boolean)[0];
  await p.change(sel, other);
  expect(cur(w).exercises[sei].ex === other && w.stored().program.swaps[cur(w).exercises[sei].slotKey] === other, 'a swap pins the new exercise', w.stored().program.swaps);
  await p.change(`#main select[data-action="swap"][data-ei="${sei}"]`, planned);
  expect(cur(w).exercises[sei].ex === planned && !(cur(w).exercises[sei].slotKey in w.stored().program.swaps), 'swapping back to the plan un-pins it', w.stored().program.swaps);
  for (let si = 0; si <= wi[0]; si++) await logSet(p, sei, si, { rpe: 8 });
  const logged = cur(w).exercises[sei].ex, sel2 = p.$(`#main select[data-action="swap"][data-ei="${sei}"]`);
  if (sel2) { await p.change(sel2, [...sel2.querySelectorAll('option')].map(o => o.getAttribute('value')).filter(Boolean)[0]); }
  expect(cur(w).exercises[sei].ex === logged && /Untick the logged sets first/.test(p.toasts.slice(-1)[0] || ''), 'with a set logged the swap is refused', p.toasts.slice(-1));
  // every set ticked: the callout, the rest stopped, the finish confirm gone; unticked warm-ups do not count as open
  for (const [ei, e] of cur(w).exercises.entries()) { if (e.needsWeight) for (const si of workIdx(e)) await p.change(`#w-${ei}-${si}`, '50'); for (const [si, x] of cur(w).exercises[ei].sets.entries()) if (!x.done && x.kind !== 'warm') await logSet(p, ei, si, { rpe: 8 }); }
  expect(/Every set is logged/.test(p.$('#main').textContent) && !w.stored().timer && !p.$('#timer'), 'all working sets done: "Every set is logged", and no rest runs', w.stored().timer);
  await p.click('[data-action="finish-lifting"]');
  expect(cur(w).phase === 'post' && !p.$('[data-action="finish-confirm"]'), 'unticked warm-ups of the other lifts do not ask "Finish anyway?"', cur(w).phase);
  // the post screen: the estimate and the pressed rating
  expect(/^Today's estimate against your max\D+~\d+max \d/.test(txtOf(p.$('#main .post-est'))), 'the post screen shows today\'s estimate beside the max', txtOf(p.$('#main .post-est')));
  await p.click('[data-action="post-diff"][data-v="3"]');
  expect(p.$$('[data-action="post-diff"]').map(b => b.getAttribute('aria-pressed')).join() === 'false,false,true,false', 'the chosen rating is the pressed one');
  await p.click('[data-action="post-next"]');
  expect(!cur(w) && w.stored().sessions.slice(-1)[0].post.difficulty === 3, 'Save session logs it with the rating picked', w.stored().sessions.slice(-1)[0].post);
});
test('A16-C1P6-map: a session left open since yesterday says so; one left open for hours with nothing ticked logs the plan\'s time', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'); let p = await A.open(); await start(p, 'green');
  const est = cur(w).estMinutes; await w.advance(20 * 3600e3); A.reload(); await w.settle(); p = A.page;
  expect(/still open/.test((p.$('#main .callout.warn') || {}).textContent || ''), 'the next day: "Started ... and still open"');
  await p.click('[data-action="finish-lifting"]'); await p.click('[data-action="finish-confirm"]');
  expect(cur(w).durationMin === est, 'nothing ticked, open for 20 hours: the duration is the plan\'s estimate', { got: cur(w).durationMin, est });
});
test('A16-C1P6-map: a row swiped left opens; a touch elsewhere closes it; a vertical move scrolls instead', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const row = (si) => p.$(`#main .ex[data-ei="0"] .set[data-si="${si}"]`), pt = (x, y) => [{ clientX: x, clientY: y }];
  const drag = (el, dx, dy) => { const s = el.querySelector('.n') || el; p.fire(s, 'touchstart', { touches: pt(300, 400) }); p.fire(s, 'touchmove', { touches: pt(300 + dx / 2, 400 + dy / 2) }); p.fire(s, 'touchmove', { touches: pt(300 + dx, 400 + dy) }); p.fire(s, 'touchend', { touches: [], changedTouches: pt(300 + dx, 400 + dy) }); };
  drag(row(1), -70, 4);
  expect(row(1).classList.contains('open') && row(1).style.getPropertyValue('--sx') === '-84px', 'a swipe past half the button opens the row', row(1).style.getPropertyValue('--sx'));
  drag(row(2), 3, 60);
  expect(!row(1).classList.contains('open') && !row(2).classList.contains('open'), 'a vertical move elsewhere closes it and opens nothing');
  drag(row(1), -30, 2);
  expect(!row(1).classList.contains('open'), 'a short swipe springs back');
});
test('A16-C1P6-map: ticked warm-ups do not count, the next set moves to the next exercise, the last tick clears "Finish anyway?"', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const e0 = cur(w).exercises[0], total = cur(w).exercises.reduce((n, e) => n + e.sets.filter(x => x.kind !== 'warm').length, 0);
  await logSet(p, 0, 0, {});
  expect(p.$('#main .pill').textContent === `0/${total} sets`, 'a ticked warm-up is not a set done', p.$('#main .pill').textContent);
  for (const [si, x] of e0.sets.entries()) if (si > 0) await logSet(p, 0, si, { rpe: 8 });
  expect(p.$$('#main .set.next').length === 1 && !!p.$('#main .ex[data-ei="1"] .set.next'), 'exercise 1 done: the next set is marked on exercise 2', p.$$('#main .set.next').map(r => r.closest('.ex').dataset.ei));
  // every set but one ticked, "Finish lifting" asks; the last tick takes the question away
  const all = []; cur(w).exercises.forEach((e, ei) => e.sets.forEach((x, si) => { if (!x.done && x.kind !== 'warm') all.push([ei, si, e.needsWeight]); }));
  for (const [ei, si, nw] of all.slice(0, -1)) { if (nw) await p.change(`#w-${ei}-${si}`, '50'); await logSet(p, ei, si, { rpe: 8 }); }
  await p.click('[data-action="finish-lifting"]');
  expect(!!p.$('[data-action="finish-confirm"]') && /1 set is not ticked/.test(p.$('#main').textContent), '"1 set is not ticked. Finish anyway?"');
  const [lei, lsi, lnw] = all[all.length - 1]; if (lnw) await p.change(`#w-${lei}-${lsi}`, '50'); await logSet(p, lei, lsi, { rpe: 8 });
  expect(!p.$('[data-action="finish-confirm"]') && /Every set is logged/.test(p.$('#main').textContent), 'the last tick: the question goes, "Every set is logged" comes');
});
test('A16-C1P6-map: a session with sets ticked and left open for hours logs to 5 min after the last set', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'); let p = await A.open(); await start(p, 'green'); await w.advance(10 * 60e3);
  await logSet(p, 0, 0, {}); await w.advance(4 * 3600e3);
  await p.click('[data-action="finish-lifting"]'); await p.click('[data-action="finish-confirm"]');
  expect(cur(w).durationMin === 15, 'started, a set at 10 min, finished 4 hours later: 15 min', cur(w).durationMin);
  await p.click('[data-action="post-diff"][data-v="2"]'); A.reload(); await w.settle(); p = A.page; await w.advance(1500);
  expect(cur(w).phase === 'post' && cur(w).durationMin === 15 && p.$('[data-action="post-diff"][data-v="2"]').getAttribute('aria-pressed') === 'true', 'a reload on the post screen keeps the time and the rating', cur(w) && [cur(w).phase, cur(w).durationMin]);
});
test('A16-C1P6-map: a swipe that starts with a tiny wobble still opens the row', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const row = p.$('#main .ex[data-ei="0"] .set[data-si="1"]'), s = row.querySelector('.n'), pt = (x, y) => [{ clientX: x, clientY: y }];
  p.fire(s, 'touchstart', { touches: pt(300, 400) }); p.fire(s, 'touchmove', { touches: pt(300, 403) }); p.fire(s, 'touchmove', { touches: pt(240, 404) }); p.fire(s, 'touchmove', { touches: pt(220, 404) }); p.fire(s, 'touchend', { touches: [], changedTouches: pt(220, 404) });
  expect(row.classList.contains('open'), 'a 3 px wobble does not decide the direction: the swipe opens the row');
});
test('A16-C1P6-06: a first weight typed into an accessory with no plan, then that set\'s own tick, reaches the later sets', async () => {
  for (const model of ['N', 'W']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); p.blurChange = model === 'W'; await start(p, 'green'); await w.advance(1000);
    const ei = cur(w).exercises.findIndex(e => e.needsWeight), wi = workIdx(cur(w).exercises[ei]);
    await p.type(`#w-${ei}-${wi[0]}`, '50'); await p.trustedTap(doneBtn(ei, wi[0]), [340, 500], 600); await w.advance(1000);
    expect(wi.every(si => p.$(`#w-${ei}-${si}`).value === '50') && cur(w).exercises[ei].sets[wi[0]].done, `[${model}] set 1 is logged at 50 and every later set shows 50`, wi.map(si => p.$(`#w-${ei}-${si}`).value));
    await p.trustedTap(doneBtn(ei, wi[1]), [340, 560], 800);
    expect(cur(w).exercises[ei].sets[wi[1]].done && cur(w).exercises[ei].sets[wi[1]].actualW === 50, `[${model}] set 2's tick logs it at 50 (it asked "Enter the weight first")`, p.toasts.slice(-1));
  }
});
// ---------- Audit 16, package 7: setup, Today, check-in, Program, History, Settings ----------
const txtOf = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
async function wizardTo(p, step) { await p.click('[data-action="setup-next"]'); for (const [l, v] of [['squat', 365], ['bench', 255], ['deadlift', 425]]) await p.change(`#d-${l}`, String(v)); if (step > 1) await p.click('[data-action="setup-next"]'); if (step > 2) await p.click('[data-action="setup-next"]'); }
test('A16-C1P7-01: a bar weight the wizard would not keep is asked again, not changed in silence; the wizard asks nothing about cardio', async () => {
  const w = new World(), p = await w.tab('A').open(); await wizardTo(p, 2);
  for (const [v, ok] of [['450', false], ['0', false], ['4', false], ['100', true]]) {
    await p.change('#d-bar', v); await p.click('[data-action="setup-next"]');
    expect(!!p.$('#d-easy') === ok, `bar ${v}: ${ok ? 'goes on' : 'stays on Equipment'}`, p.toasts.slice(-1));
    if (!ok) expect(p.toasted('Enter a bar weight from 5 to 100'), `bar ${v}: says the range`, p.toasts.slice(-1));
  }
  expect(!p.$('#d-cm') && !p.$('#d-cw') && !/bike|cardio/i.test(txtOf(p.$('#main'))), 'the Schedule step has no bike or cardio field', txtOf(p.$('#main')).slice(0, 200));
  await p.click('[data-action="setup-finish"]');
  const s = w.stored().settings;
  expect(w.stored().setupDone && s.barWeight === 100 && !('cardioMin' in s) && s.cardioWatts === 110 && s.increment === 5, 'then it builds with what was typed; the default plates step 5 lb', { bar: s.barWeight, cw: s.cardioWatts, inc: s.increment });
});
test('A16-C1P7-02: an Undo that a later change replaced is not left on screen doing nothing', async () => {
  { // "After this block, run": a select, so the bar goes at once
    const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open();
    await skipDay(p); await p.click('#tabbar [data-view="program"]'); expect(!!p.$('[data-action="undo"]'), 'the skip offers Undo');
    await p.change('#next-block', '1');
    expect(!p.$('[data-action="undo"]') && !JSON.parse(w.raw()).undo, 'changing the next block clears the Undo, and its bar goes');
  }
  { // a max typed in Settings: the field is not rebuilt under the finger, so the bar stays until tapped, and then says why
    const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open();
    await skipDay(p); await p.click('#tabbar [data-view="settings"]'); await p.change('#set-1rm-squat', '370');
    const before = w.raw();
    await p.click('[data-action="undo"]');
    expect(p.toasted('Nothing to undo: a later change replaced it') && !p.$('[data-action="undo"]'), 'tapping it says so and the bar goes', p.toasts.slice(-1));
    expect(w.stored().lifts.squat.oneRM === 370 && w.stored().sessions.length === 1 && JSON.parse(w.raw()).program.dayIdx === JSON.parse(before).program.dayIdx, 'and nothing is undone');
  }
});
// Sessions of each kind of week, as History and the chart details name them.
function kindsOfWeek(st) {
  const mk = (i, o) => Object.assign({ id: 's_k' + i, ts: T0 - (10 - i) * 864e5, date: iso(T0 - (10 - i) * 864e5), dayId: 'A', dayName: 'Squat day', blockName: 'Build', blockIdx: 0, mesoCount: 0, dayIdx: 0, week: 2, mode: 'full', readiness: { score: 70, color: 'green' }, post: { difficulty: 2 }, exercises: [{ ex: 'comp_squat', lift: 'squat', name: 'Competition Squat', role: 'primary', load: 'bar', slotKey: 'squat_primary', sets: [{ kind: 'work', w: 300, reps: 5, done: true, actualW: 300, actualReps: 5, rpe: 8 }] }] }, o);
  st.sessions.push(mk(1, {}), mk(2, { week: 5, isDeload: true }), mk(3, { week: 2, isDeload: true }), mk(4, { blockName: 'Easy week', isRest: true, week: 1 }), mk(5, { blockName: 'Peak & Test', blockIdx: 2, week: 3, isTest: true }));
}
test('A16-C1P7-03: History names a deload, an early deload, an easy and a test week instead of giving them a week number', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, {}, {}, kindsOfWeek); const p = await w.tab('A').open();
  await p.click('#tabbar [data-view="history"]');
  const row = (id) => txtOf(p.$(`.session-item[data-id="${id}"] .hist-main .small`));
  const want = { s_k1: 'Build wk 2', s_k2: 'Build deload', s_k3: 'Build deload', s_k4: 'Easy week', s_k5: 'Test week' };
  for (const [id, t] of Object.entries(want)) expect(row(id).includes(t) && !/wk 5|Easy week wk|Peak & Test wk/.test(row(id)), `${id}: "${t}"`, row(id));
});
test('A16-C1P7-04: Program\'s week plan shows an accessory\'s rep range and a missing weight as Today does', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open();
  const today = [...p.$$('#main .pv-row')].map(r => [txtOf(r.querySelector('.pv-name')), txtOf(r.querySelector('.pv-sr'))]);
  await p.click('#tabbar [data-view="program"]');
  const rows = [...p.$$('[data-fold="prog-week"] details')][0].querySelectorAll('tr');
  const prog = [...rows].map(r => [...r.querySelectorAll('td')].map(txtOf));
  const acc = today.find(([n, sr]) => /–/.test(sr)), pr = acc && prog.find(r => r[0] === acc[0]);
  expect(acc && pr && pr[1] === acc[1].replace(/ × /, '×'), 'the accessory reads the same sets and rep range', { acc, pr });
  expect(!prog.some(r => r[2] === '?') && prog.some(r => r[2] === '—'), 'no "?" for a weight not picked yet', prog.map(r => r[2]));
});
test('A16-C1P7-05/06/07: the readiness chart is named, past-session and Peak wording, units in Settings, a last session dated ahead', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, special: { type: 'rest', weeksLeft: 1, resumeDayIdx: 0 } }, {}, {}, (st) => { st.sessions.push({ id: 's_f', ts: T0 + 2 * 864e5, date: iso(T0 + 2 * 864e5), dayId: 'A', dayName: 'Squat day', blockName: 'Build', blockIdx: 0, mesoCount: 0, dayIdx: 0, week: 1, mode: 'full', exercises: [] }); });
  const p = await w.tab('A').open();
  const last = txtOf(p.$('[data-fold="today-last"]'));
  expect(/dated after today/.test(last) && !/-\d+ days/.test(last), 'a last session dated after today is not "-2 days ago"', last);
  await p.click('[data-action="backfill-open"]');
  expect(/Logged as planned: an easy week runs as written\./.test(txtOf(p.$('#main'))), '"an easy week"');
  await p.click('#tabbar [data-view="history"]');
  const c = p.$('#c-ready'); expect(c && c.getAttribute('role') === 'img' && /^Readiness by session, 0 to 100: green from 50, yellow from 35\.$/.test(c.getAttribute('aria-label') || ''), 'the readiness chart has a name', c && c.getAttribute('aria-label'));
  await p.click('#tabbar [data-view="settings"]');
  expect(/Bar weight \(lb\)/.test(txtOf(p.$('[data-fold="set-equip"]'))) && /Dumbbell step \(lb\)/.test(txtOf(p.$('[data-fold="set-equip"]'))), 'bar and dumbbell step say lb');
  const w2 = new World(); seed(w2, { blockIdx: 2, week: 1, dayIdx: 0, macroPos: 4 }); const q = await w2.tab('A').open(); await q.click('#tabbar [data-view="program"]');
  expect(/Heavy triples, then doubles, at \d+-\d+% of 1RM\./.test(txtOf(q.$('[data-fold="prog-macro"]'))), 'Peak says "of 1RM" like the other blocks');
});
test('A16-C1P7-10: the wizard\'s three max fields and "from a set" buttons, and the Undo\'s dismiss, have names of their own', async () => {
  const w = new World(), p = await w.tab('A').open(); await p.click('[data-action="setup-next"]');
  const names = [...p.$$('#main input[data-draft], #main [data-action="setup-calc"]')].map(e => e.getAttribute('aria-label'));
  expect(names.length === 6 && new Set(names).size === 6 && names.every(n => /^(Squat|Bench|Deadlift) 1RM/.test(n || '')), 'six controls, six names, each naming its lift', names);
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, {}, { lastReport: { title: 'Week 1 review', lines: ['Squat: holding.'] } }); const q = await w2.tab('A').open(); await skipDay(q);
  const dis = [...q.$$('#main button')].filter(b => /^Dismiss/.test(b.getAttribute('aria-label') || txtOf(b))).map(b => b.getAttribute('aria-label') || txtOf(b));
  expect(dis.length === 2 && new Set(dis).size === 2, 'the Undo\'s ✕ and the report\'s Dismiss read differently', dis);
});
test('A16-C1P7-11: a chart that crosses a new year says the year at its ends', async () => {
  const drawn = []; CTX2D.fillText = (t) => drawn.push(String(t));
  try {
    for (const [days, yr] of [[400, true], [20, false]]) {
      drawn.length = 0;
      const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, {}, {}, (st) => { kindsOfWeek(st); st.sessions[0].ts = T0 - days * 864e5; st.sessions[0].date = iso(T0 - days * 864e5); st.sessions.sort((a, b) => a.ts - b.ts); });
      const p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]');
      const years = drawn.filter(t => /\b20\d\d\b/.test(t));
      expect(yr ? years.length >= 2 : years.length === 0, `${days} days back: ${yr ? 'the years are drawn' : 'month and day only'}`, drawn.filter(t => /[A-Za-z]/.test(t)).slice(0, 6));
    }
  } finally { delete CTX2D.fillText; }
});
// The C1P5 mutation map's units in these views (none of their mutants failed a test): one check per behaviour.
async function playDays(p, w, n) { for (let i = 0; i < n; i++) { await start(p, 'green'); for (const [ei, e] of cur(w).exercises.entries()) for (const si of workIdx(e)) await logSet(p, ei, si, { rpe: 8, w: e.sets[si].w == null ? 50 : undefined }); await finish(p, 2); await w.advance(864e5); } }
test('A16-C1P7-map: setup and Today: the max at the bar, one plate size, the deload wording, report colours, dates, week dots, storage', async () => {
  { const w = new World(), p = await w.tab('A').open(); await p.click('[data-action="setup-next"]'); for (const [l, v] of [['squat', 45], ['bench', 255], ['deadlift', 425]]) await p.change(`#d-${l}`, String(v)); await p.click('[data-action="setup-next"]');
    for (const pl of [35, 25, 10, 5, 2.5]) await p.click(`[data-action="setup-plate"][data-p="${pl}"]`);
    await p.click('[data-action="setup-next"]'); await p.click('[data-action="setup-finish"]');
    const st = w.stored(); expect(st.setupDone && st.lifts.squat.oneRM === 45 && st.settings.plates.join() === '45' && st.settings.increment === 10, 'a max equal to the bar is taken; 45s only: loads step 10 lb, not 90', { rm: st.lifts.squat.oneRM, plates: st.settings.plates, inc: st.settings.increment }); }
  for (const [prog, want] of [[{ blockIdx: 0, week: 4, dayIdx: 0, macroPos: 0 }, 'The next block follows.'], [{ blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, 'The block resumes afterwards.'], [{ blockIdx: 2, week: 1, dayIdx: 0, macroPos: 4 }, 'Peak has no deload week']]) {
    const w = new World(); seed(w, prog); const p = await w.tab('A').open(); await p.click('#tabbar [data-view="program"]'); await p.click('[data-action="deload-now-confirm"]');
    expect(txtOf(p.$('#main')).includes(want), `Deload now in ${JSON.stringify(prog)}: "${want}"`);
  }
  { const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 1, macroPos: 0 }, {}, { lastReport: { title: 'Week 1 review', lines: ['Squat 1RM 365 -> 375 (your sets estimate about 380).', 'Bench 1RM 255 -> 250 (sets read lower).', 'Deadlift: holding.'] } }, (st) => { st.sessions.push({ id: 's_m1', ts: T0 - 864e5, date: iso(T0 - 864e5), dayId: 'A', dayName: 'Squat day', blockName: 'Build', blockIdx: 0, mesoCount: 0, dayIdx: 0, week: 2, mode: 'full', exercises: [] }); st.program.mesoCount = 0; });
    const p = await w.tab('A').open();
    const cls = [...p.$$('[data-fold="today-report"] .callout')].map(c => c.getAttribute('class'));
    expect(cls.length === 3 && /good/.test(cls[0]) && /warn/.test(cls[1]) && !/good|warn/.test(cls[2]), 'a rise reads good, a drop warn, a hold neither', cls);
    const dots = [...p.$$('.week-dots .pill')].map(x => [txtOf(x), x.getAttribute('class'), x.getAttribute('aria-label')]);
    expect(dots[0][0] === 'SQ' && /green/.test(dots[0][1]) && /done$/.test(dots[0][2]) && /accent/.test(dots[1][1]) && /next$/.test(dots[1][2]), 'week dots: day 1 done (SQ), day 2 next', dots);
    await p.click('[data-action="backfill-open"]');
    expect(p.$('#bf-date').getAttribute('min') === iso(T0 - 864e5), 'a past session cannot predate the newest one', p.$('#bf-date').getAttribute('min')); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await p.click('[data-action="backfill-open"]');
    expect(p.$('#bf-date').getAttribute('min') === iso(T0 - 60 * 864e5), 'with nothing logged a past session goes back 60 days', p.$('#bf-date').getAttribute('min')); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const len = w.raw().length;
    for (const [extra, warn] of [[0, false], [1, true]]) { w.local.set(KEY + '.unreadable', 'x'.repeat(2e6 - len + extra)); const p = await w.tab('T' + extra).open();
      expect(/storage on this phone is/.test(txtOf(p.$('#main'))) === warn, `storage at ${extra ? 'just over' : 'exactly'} 2 million characters: ${warn ? 'warns' : 'quiet'}`); } }
});
test('A16-C1P7-map: check-in: the answer pressed, the push-on and light-week texts, the red-day choice\'s preview, Rest today saved', async () => {
  { const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, pushOn: true }); const p = await w.tab('A').open(); await checkin(p, 'green');
    expect(/Runs trimmed while you push on/.test(txtOf(p.$('#main'))), 'push on, green: trimmed'); await p.click('[data-action="ci-back"]');
    expect(p.$('[data-action="ci"][data-k="sleep"][data-v="5"]').getAttribute('aria-pressed') === 'true' && p.$('[data-action="ci"][data-k="sleep"][data-v="4"]').getAttribute('aria-pressed') === 'false', 'Back keeps the answers, pressed'); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 5, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await checkin(p, 'green');
    expect(!p.$('[data-action="ci-rest"]'), 'a green day in a deload week offers no rest button'); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await checkin(p, 'red');
    expect(p.$$('[data-action="ci-rest"]').length === 1, 'a red day: one rest button');
    await p.click('[data-action="ci-choice"][data-v="full"]');
    expect(!/Light session/.test(txtOf(p.$('#main .pv-time'))) && p.$('[data-action="start-session"]').dataset.mode === 'full', 'choosing "As planned" previews it as planned', txtOf(p.$('#main .pv-time')));
    await p.click('[data-action="ci-rest"]');
    expect(w.stored().log.some(l => /^Rested instead of training/.test(l.msg)) && !w.stored().current, 'Rest today is saved at once'); }
});
test('A16-C1P7-map: Program: the macro with and without Peak, the easy-week cell, slot names; an Undo puts the report back', async () => {
  for (const peak of [true, false]) { const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, special: { type: 'rest', weeksLeft: 1, resumeDayIdx: 0 } }, { includePeak: peak }); const p = await w.tab('A').open(); await p.click('#tabbar [data-view="program"]');
    const t = txtOf(p.$('#main'));
    expect(t.includes(peak ? '22-week macro' : '19-week macro') && /Peak \+ test/.test(t) === peak, `Peak ${peak ? 'on' : 'off'}: length and legend`);
    const nows = p.$$('.timeline .w.now').map(x => x.getAttribute('title'));
    expect(nows.length === 1 && nows[0] === 'Build A week 2', 'an easy week taken mid-block marks the week it pauses (one cell), not the macro-end E', nows);
    expect(/Second bench/.test(t) && /Squat variation/.test(t), 'slot names: own names and the readable fallback'); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, {}, { lastReport: { title: 'Week 1 review', lines: ['Squat: holding.'] } }); const p = await w.tab('A').open();
    await skipDay(p); await p.click('[data-action="undo"]');
    expect(w.stored().lastReport && w.stored().lastReport.title === 'Week 1 review', 'Undo of a skip brings back the report that was showing', w.stored().lastReport); }
});
test('A16-C1P9-D02: a jump back to a History row lays every row out for two frames, then lets them skip again', async () => {
  // History rows skip their layout off screen (content-visibility); a jump measured against their stand-in heights landed the row
  // up to 166 px off in Edge (apply3/cv_jump.txt), so showSessionInHistory adds .cv-all to #main and takes it off two frames later.
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await playDays(p, w, 2);
  await p.click('#tabbar [data-view="history"]'); const [s0] = w.stored().sessions;
  expect(!p.$('#main').classList.contains('cv-all'), 'History is drawn with the rows left to skip');
  await openRow(p, s0.id); await p.click(`[data-action="edit-session"][data-id="${s0.id}"]`);
  await p.world.advance(p.world.step); p.$('[data-action="edit-cancel"]').click();
  expect(p.$('#main').classList.contains('cv-all') && !!p.$(`.session-item[data-id="${s0.id}"]`), 'Cancel jumps back to the row with every row laid out');
  await w.advance(40); expect(!p.$('#main').classList.contains('cv-all'), 'two frames later the rows skip again');
});
test('A16-C1P7-map: History: rows, labels, the edit form, cancel, a re-read before a max reset, accessories after an edit and a delete', async () => {
  { const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, {}, {}, (st) => { kindsOfWeek(st); st.sessions[0].mode = 'trim'; st.sessions[0].exercises[0].sets.unshift({ kind: 'warm', w: 135, reps: 5, done: true }); st.sessions[0].ts = T0 - 3600e3; });
    const p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]');
    expect(/· Trimmed/.test(txtOf(p.$('.session-item[data-id="s_k1"] .hist-main'))) && !/· /.test(txtOf(p.$('.session-item[data-id="s_k2"] .hist-main')).replace(/^.*?·/, '')), 'a trimmed session says so; a full one does not');
    await openRow(p, 's_k1'); expect(!/135×5/.test(txtOf(p.$('.session-item[data-id="s_k1"] .hist-body'))), 'warm-up sets are not listed');
    expect(/This week ~/.test(txtOf(p.$('[data-fold="hist-trend"]'))), 'a set this week is labelled "This week"'); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const A = w.tab('A'), p = await A.open(); await playDays(p, w, 2);
    await p.click('#tabbar [data-view="history"]'); const [s0, s1] = w.stored().sessions;
    await openRow(p, s1.id); await p.click(`[data-action="edit-session"][data-id="${s0.id}"]`).catch(() => {}); await openRow(p, s0.id); await p.click(`[data-action="edit-session"][data-id="${s0.id}"]`);
    expect(p.$('[data-action="post-diff"][data-v="2"]').getAttribute('aria-pressed') === 'true', 'the edit shows the difficulty logged');
    await p.click('[data-action="edit-cancel"]'); expect(!cur(w) && !p.$('[data-action="edit-cancel-confirm"]'), 'Cancel with nothing changed just closes');
    expect(p.$(`.session-item[data-id="${s1.id}"]`).open, 'the row that was open stays open');
    await p.click(`[data-action="edit-session"][data-id="${s0.id}"]`); await p.change('#sess-notes', 'a note'); await p.click('[data-action="edit-cancel"]');
    expect(!!p.$('[data-action="edit-cancel-confirm"]'), 'a typed note counts as a change'); await p.click('[data-action="edit-cancel-confirm"]');
    // an accessory edited to the top of its range moves its next weight on
    await p.click(`[data-action="edit-session"][data-id="${s0.id}"]`);
    const ex = cur(w).exercises, ai = ex.findIndex(e => !e.lift && e.repRange && e.load !== 'bw'), top = E.accTop(50, 5, ex[ai].repRange[0]); // 50 lb: 17 reps earn the 5 lb
    expect(top === 17 && new RegExp(`all at ${top} adds weight`).test(txtOf(p.$(`#main .ex[data-ei="${ai}"] .meta`))), 'the row names the reps that earn weight at the weight lifted', txtOf(p.$(`#main .ex[data-ei="${ai}"] .meta`)));
    for (const si of workIdx(ex[ai])) await p.change(`#r-${ai}-${si}`, String(top));
    await p.click('[data-action="edit-save"]');
    expect(w.stored().acc[ex[ai].ex] && w.stored().acc[ex[ai].ex].weight === 55, `${ex[ai].name} at ${top} reps on every set: next time 55`, w.stored().acc[ex[ai].ex]);
    expect(w.stored().lastReport && w.stored().lastReport.title === 'Session edited', 'the edit is reported');
    // an edit that only skips an exercise is a change too
    await openRow(p, s1.id); await p.click(`[data-action="edit-session"][data-id="${s1.id}"]`); const oi = cur(w).exercises.findIndex(e => e.optional); // only an optional slot has Skip
    await p.click(`[data-action="toggle-skip"][data-ei="${oi}"]`); await p.click('[data-action="edit-save"]');
    expect(w.stored().lastReport.title === 'Session edited' && w.stored().lastReport.lines[0].startsWith(s1.dayName) && w.stored().lastReport.lines.length > 1, 'skipping an exercise in an edit re-reads the block', w.stored().lastReport.lines);
    // a max set by hand, then an edit of a session before it: the maxes stay
    await p.click('#tabbar [data-view="settings"]'); await p.change('#set-1rm-squat', '370');
    await p.click('#tabbar [data-view="history"]'); await openRow(p, s0.id); await p.click(`[data-action="edit-session"][data-id="${s0.id}"]`);
    const wi = workIdx(cur(w).exercises[0]); await p.change(`#r-0-${wi[0]}`, '3'); await p.click('[data-action="edit-save"]');
    expect(w.stored().lastReport.lines.some(l => /predates the last max reset/.test(l)) && w.stored().lifts.squat.oneRM === 370, 'an edit before a max set by hand leaves the maxes', w.stored().lastReport.lines); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await playDays(p, w, 1); await start(p, 'green');
    await p.click('#tabbar [data-view="history"]'); const s0 = w.stored().sessions[0]; await openRow(p, s0.id); await p.click(`[data-action="edit-session"][data-id="${s0.id}"]`);
    expect(p.toasted('Finish or discard the open session first') && cur(w).phase === 'lift', 'no edit while a session is open'); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await playDays(p, w, 5);
    const ss = w.stored().sessions, last = ss[4], first = ss[0], ex = last.exercises.find(e => !e.lift && first.exercises.some(y => y.ex === e.ex));
    await p.click('#tabbar [data-view="history"]'); await openRow(p, last.id); await p.click(`[data-action="delete-session"][data-id="${last.id}"]`); await p.click(`[data-action="delete-session"][data-id="${last.id}"][data-sure="1"]`);
    expect(!p.errors.length && ex && w.stored().acc[ex.ex] && w.stored().acc[ex.ex].updated === first.date, 'deleting the newest session: its accessory goes back to the older session of the same exercise', ex && w.stored().acc[ex.ex]); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, {}, {}, (st) => { for (let i = 0; i < 61; i++) st.sessions.push({ id: 's_h' + i, ts: T0 - (70 - i) * 864e5, date: iso(T0 - (70 - i) * 864e5), dayId: 'A', dayName: 'Squat day', blockName: 'Build', blockIdx: 0, mesoCount: 0, dayIdx: 0, week: 1, mode: 'full', exercises: [{ ex: 'comp_squat', lift: 'squat', name: 'Competition Squat', role: 'primary', load: 'bar', slotKey: 'squat_primary', sets: [{ kind: 'work', w: 300, reps: 5, done: true, actualW: 300, actualReps: 5, rpe: 8 }] }] }); });
    const p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]'); expect(!p.$('.session-item[data-id="s_h0"]'), 'the 61st row waits for "Show all"');
    await p.click('[data-action="hist-all"]'); await openRow(p, 's_h0'); await p.click('[data-action="edit-session"][data-id="s_h0"]');
    p.tab.reload(); await w.settle(); const q = p.tab.page; await q.click('[data-action="edit-save"]'); // a reload mid-edit: "Show all" is gone, the save must bring the row back
    expect(!!q.$('.session-item[data-id="s_h0"]') && q.$('.session-item[data-id="s_h0"]').open, 'after saving, the 61st session is shown, open'); }
});
test('A16-C1P7-map: Settings: the asked max in its field, styles, units, "1 session since", the bar range, a max set mid-session', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, { squatStyle: 'highbar' }, { acc: { db_row: { weight: 40, updated: null } } }); const p = await w.tab('A').open(); await playDays(p, w, 1);
  await p.click('#tabbar [data-view="settings"]'); for (const sec of p.$$('#main [data-fold].closed')) await p.click(sec.querySelector('.fold-head'));
  expect(p.$('#set-sq option[value="highbar"]').hasAttribute('selected') && !p.$('#set-sq option[value="lowbar"]').hasAttribute('selected'), 'high-bar shows selected');
  const accRows = [...p.$$('[data-fold="set-equip"] tr')].map(txtOf);
  expect(accRows.some(r => /DB Row.*lb each$/.test(r)) && accRows.some(r => /^Seated Leg Curl.*lb$/.test(r) && !/each/.test(r)), 'a dumbbell weight says "lb each", a machine "lb"', accRows);
  await p.change('#extra-cardio', '30'); await p.click('[data-action="extra-cardio"]');
  expect(!!p.$('[data-action="extra-del"]') && w.stored().extraCardio.length === 1, 'extra cardio logged this week is listed with Remove');
  expect(/· 1 session since\./.test(txtOf(p.$('[data-fold="set-data"]'))), '"1 session since"', txtOf(p.$('[data-fold="set-data"]')).slice(-80));
  await p.change('#set-bar', '150'); expect(w.stored().settings.barWeight === 100 && p.toasted('Kept to 100 (allowed 5–100)'), 'a bar over 100 is kept to 100');
  await p.change('#set-1rm-squat', '500');
  expect(p.$('#set-1rm-squat').getAttribute('value') === '500' && p.$('#set-1rm-bench').getAttribute('value') === String(w.stored().lifts.bench.oneRM), 'the max being asked about shows in its own field only', [p.$('#set-1rm-squat').getAttribute('value'), p.$('#set-1rm-bench').getAttribute('value')]);
  await p.click('[data-action="max-cancel"]');
  await p.click('#tabbar [data-view="today"]'); await start(p, 'green'); await w.advance(60e3);
  await p.click('#tabbar [data-view="settings"]'); await p.change('#set-1rm-squat', '370');
  const pr = w.stored().program, c = cur(w);
  expect(pr.calibBaseTs === c.ts - 1, 'a max set mid-session dates its base just before the session, so the session counts after it', { base: pr.calibBaseTs, ts: c.ts, now: w.now });
});
// ---------- Audit 16, package 8: the app shell ----------
// A server that can change its build, as GitHub Pages does when a version is published or taken back.
function updateTab(w, server) {
  const fetch = (u) => { if (server.offline) return Promise.reject(new TypeError('offline')); const v = server.v; return Promise.resolve({ ok: true, text: () => Promise.resolve(u.includes('version.txt') ? v + '\n' : `<html><meta name="readyset-build" content="${v}"></html>`) }); };
  return w.tab('A', { build: 'aaaaaa000001', protocol: 'http:', fetch });
}
const backAgain = async (w, p, ms) => { await w.advance(ms); await p.show(false); await p.show(true); await w.advance(200); };
test('A16-C1P8-02: an update taken back before it installs loses its bar; a waiting one still installs on a return when idle, once', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const server = { v: 'aaaaaa000001' }, A = updateTab(w, server), p = await A.open();
  await start(p, 'green');
  server.v = 'bbbbbb000002'; await w.advance(61e3); // the check 3 s after opening finds it
  expect(!!p.$('#update-bar') && A.loads === 1 && /installs when you finish/.test(p.$('#update-bar').textContent), 'mid-session: a bar, no reload', { loads: A.loads });
  server.v = 'aaaaaa000001'; await backAgain(w, p, 61e3);
  expect(!p.$('#update-bar') && A.loads === 1, 'the server back on this build: the bar goes (it used to stay, and "Update now" said it was not downloaded yet)');
  server.v = 'cccccc000003'; await backAgain(w, p, 61e3);
  expect(p.$$('#update-bar').length === 1 && A.loads === 1, 'a third build: one bar again', p.$$('#update-bar').length);
  await p.click('[data-action="abandon"]'); await p.click('[data-action="abandon-confirm"]');
  expect(p.$('#update-bar') && p.$('#update-bar').textContent.startsWith('New version ready. Everything is saved.'), 'with the session gone the bar says so', p.$('#update-bar') && p.$('#update-bar').textContent);
  await backAgain(w, p, 5000); // inside the check's 60 s: no new check, the waiting update installs
  expect(A.loads === 2, 'a return with nothing open installs the waiting update', A.loads);
  await backAgain(w, A.page, 61e3); await backAgain(w, A.page, 61e3);
  expect(A.loads === 2, 'a reload that still runs the old build (a stale cache) does not reload again', A.loads);
  server.offline = true; await A.page.click('#tabbar [data-view="settings"]'); await A.page.click('[data-action="check-update"]');
  expect(A.page.toasted(/Could not reach the server/), 'offline, "Check for updates" says it could not reach the server', A.page.toasts);
});
test('A16-C1P8-map: the rest timer counts down, survives a hidden spell and a reload, +30s, Done, the last set, an hour, midnight', async () => {
  const w = new World(); w.now = new Date(2026, 10, 16, 23, 58, 30).getTime(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'), p = await A.open(); await start(p, 'green');
  const bar = (pg) => { const t = pg.$('#timer'); return t ? t.querySelector('.t-time').textContent + ' | ' + t.querySelector('.t-sub').textContent : ''; };
  const ex = cur(w).exercises[0], si = workIdx(ex)[0], rest = ex.rest;
  await logSet(p, 0, si, { rpe: 8 });
  expect(bar(p).startsWith(`${Math.floor(rest / 60)}:${String(rest % 60).padStart(2, '0')} | until 12:0`), 'the bar counts from the rest and names its end after midnight', bar(p));
  expect(bar(p).endsWith(' · ' + w.stored().timer.label) && w.stored().timer.label.length > 0, 'and names the next exercise', bar(p));
  await w.advance(30e3); expect(bar(p).startsWith(`${Math.floor((rest - 30) / 60)}:${String((rest - 30) % 60).padStart(2, '0')} |`), 'one tick a second: 30 s later', bar(p));
  await p.show(false); await w.advance(rest * 1000); await p.show(true);
  expect(/^Rest done \+30s \| Next: /.test(bar(p)) && w.stored().timer.firedAt > 0, 'back on screen after it ended: "Rest done +30s", and the end is stored as announced', bar(p));
  A.reload(); await w.settle(); let q = A.page;
  expect(/^Rest done \+30s/.test(bar(q)), 'a reload shows the same ended rest', bar(q));
  await w.advance(40e3); expect(/^Rest done \+1:10/.test(bar(q)), 'over a minute: +m:ss', bar(q));
  await q.click('[data-action="timer-add"]'); expect(/^0:(30|29) \|/.test(bar(q)), '+30s after the end counts 30 s from now', bar(q));
  await q.click('[data-action="timer-stop"]'); expect(!q.$('#timer') && !w.stored().timer, 'Done removes the bar and the stored rest');
  await logSet(q, 0, workIdx(ex)[1], { rpe: 8 }); await w.advance((rest + 3599) * 1000);
  expect(!!q.$('#timer'), 'the bar stays up to an hour after the rest ended');
  await w.advance(2000); expect(!q.$('#timer') && !w.stored().timer, 'an hour after it ended the bar goes and the stored rest with it');
  const withTimer = (ago) => { const st = JSON.parse(w.raw()); st.timer = { end: w.now - ago, total: 180, label: 'Competition Bench', firedAt: 1 }; w.local.set(KEY, JSON.stringify(st)); A.reload(); return w.settle(); };
  await withTimer(59 * 60e3); q = A.page; expect(/^Rest done \+59:00/.test(bar(q)), 'a reload 59 min after a rest ended still shows it', bar(q));
  await withTimer(61 * 60e3); q = A.page; expect(!q.$('#timer'), 'a reload more than an hour after a rest ended does not bring its bar back', bar(q));
  const s = cur(w); for (let ei = 0; ei < s.exercises.length; ei++) for (let k = 0; k < s.exercises[ei].sets.length; k++) { const x = cur(w).exercises[ei].sets[k]; if (!x.done && !(x.kind === 'warm' && cur(w).exercises[ei].sets.some(y => y.kind !== 'warm' && y.done))) await logSet(q, ei, k, { rpe: 8, w: x.w == null && s.exercises[ei].load !== 'bw' ? 50 : undefined }); } // warm-ups passed over are folded away: not left to do
  expect(!q.$('#timer') && !w.stored().timer, 'no rest after the last set', bar(q));
});
test('A16-C1P8-map: the screen is kept awake once while lifting, asked again when the system drops it, and let go at the end', async () => {
  let req = 0, rel = 0, refuse = false; const held = [];
  const navigator = () => ({ wakeLock: { request: async () => { req++; if (refuse) throw new Error('NotAllowedError'); const ls = [], l = { released: false, addEventListener: (t, f) => ls.push(f), release: async () => { rel++; l.released = true; ls.forEach(f => f()); } }; held.push(l); return l; } } });
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A', { navigator }).open();
  expect(req === 0, 'nothing is held before a session', req);
  await start(p, 'green'); await w.advance(100);
  expect(req === 1, 'one request when the session starts', req);
  await p.show(false); await p.show(true); await w.settle();
  expect(req === 1, 'a return while it is held asks for nothing', req);
  held[0].release(); await w.advance(900);
  expect(req === 2, 'dropped by the system while on screen: asked again', req);
  for (let i = 0; i < 3; i++) await p.fastTap('#tabbar [data-view="today"]', [50, 820]);
  expect(req === 2, 'touches while it is held ask for nothing', req);
  await p.show(false); held[1].released = true; await p.show(true); await w.settle();
  expect(req === 3, 'let go by iOS while away (no release event reached the page): asked again on the return', req);
  await finish(p, 2); await w.settle();
  expect(rel >= 2 && !cur(w), 'let go when the session ends', rel);
  await p.show(false); await p.show(true); await w.settle();
  expect(req === 3, 'no request on a return with no session', req);
  refuse = true; const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p2 = await w2.tab('B', { navigator }).open(); const r0 = req;
  await start(p2, 'green'); await w2.advance(5000);
  expect(req - r0 === 1, 'refused: asked once, not in a loop', req - r0);
});
test('A16-C1P8-map: folds survive unreadable values, are kept on this device, and a toast goes after its time', async () => {
  for (const v of ['{"a":', '[1,2]', 'null', '"x"', '{"__proto__":{"polluted":true}}']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); w.local.set('readyset.folds', v);
    const p = await w.tab('A').open(); await p.click('#tabbar [data-view="program"]');
    expect(p.$$('#main [data-fold]').length > 3 && vm.runInContext('({}).polluted', p.win) === undefined, 'folds stored as ' + v + ': the cards draw, and no object of the page gains a field', vm.runInContext('({}).polluted', p.win));
  }
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const A = w.tab('A'), p = await A.open();
  await p.click('#tabbar [data-view="program"]');
  const sec = () => A.page.$('[data-fold="prog-why"]'), head = () => sec().querySelector('.fold-head');
  const was = sec().classList.contains('closed');
  await p.click(head());
  expect(sec().classList.contains('closed') === !was && head().getAttribute('aria-expanded') === String(was) && sec().querySelector('.fold-body').hasAttribute('inert') === !was, 'a header tap folds or opens its card, says so, and puts a folded body out of reach');
  expect(JSON.parse(w.local.get('readyset.folds'))['prog-why'] === !was, 'the choice is stored for this device', w.local.get('readyset.folds'));
  A.reload(); await w.settle(); await A.page.click('#tabbar [data-view="program"]');
  expect(sec().classList.contains('closed') === !was, 'and kept after a reload');
  expect(!JSON.parse(w.raw()).folds, 'folds are not part of the training data');
  await A.page.click('#tabbar [data-view="today"]'); await A.page.click('[data-action="skip-session"]');
  const n = 'Tap again to skip this session'.length, ms = Math.min(7000, 1800 + n * 45);
  await w.advance(ms - 200); expect(A.page.$$('.toast').length === 1, 'a toast stays for its time', ms);
  await w.advance(400); expect(A.page.$$('.toast').length === 0, 'and goes after it');
});
test('A16-C1P8-map: the rest alert, page side: the worker gets the deadline, a cancel, and "due" in the seconds after you switch away', async () => {
  const msgs = [], sw = { closed: 0, shown: 0, controller: true }; let perm = 'granted';
  function Notification() { sw.shown++; } Object.defineProperty(Notification, 'permission', { get: () => perm }); Notification.requestPermission = () => Promise.resolve(perm);
  const navigator = () => ({ serviceWorker: { get controller() { return sw.controller ? { postMessage: (m) => msgs.push(m) } : null; }, getRegistration: () => Promise.resolve({ getNotifications: () => Promise.resolve([{ close: () => { sw.closed++; } }]), showNotification: () => { sw.shown++; }, update: () => Promise.resolve() }), addEventListener() {} } });
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, { notify: true });
  const p = await w.tab('A', { navigator, globals: () => ({ Notification }) }).open(); await start(p, 'green');
  const ex = cur(w).exercises[0], wi = workIdx(ex), last = () => msgs[msgs.length - 1] || {};
  await logSet(p, 0, wi[0], { rpe: 8 }); const t = w.stored().timer;
  expect(last().type === 'rest-schedule' && last().at === t.end && last().body === 'Next: ' + t.label, 'a tick hands the worker its deadline and the next exercise', last());
  msgs.length = 0; await w.advance(10e3); await p.show(false);
  expect(last().type === 'rest-schedule' && last().at === t.end, 'switching away hands it over again, right before iOS freezes the page', last());
  await p.show(true); await p.click('[data-action="timer-stop"]');
  expect(last().type === 'rest-cancel', 'Done cancels it', last());
  await logSet(p, 0, wi[1], { rpe: 8 }); const closed0 = sw.closed; await w.advance((ex.rest + 1) * 1000);
  expect(last().type === 'rest-cancel' && sw.closed > closed0, 'ended on screen: the worker is told not to post, and banners already posted are closed', { last: last(), closed: sw.closed });
  await logSet(p, 0, wi[2], { rpe: 8 }); await p.show(false); msgs.length = 0; await w.advance((ex.rest + 1) * 1000);
  expect(last().type === 'rest-due' && !w.stored().timer.firedAt, 'ended a second after switching away: the worker posts the banner, and the page has not announced it yet', { last: last(), fired: w.stored().timer.firedAt });
  await p.show(true);
  expect(w.stored().timer.firedAt > 0 && p.$('#timer').classList.contains('flash'), 'back on screen: the bar flashes and the end is stored as announced');
  sw.controller = false; const e1 = cur(w).exercises[1]; await logSet(p, 1, workIdx(e1)[0], { rpe: 8 }); await p.show(false); const shown0 = sw.shown; await w.advance((e1.rest + 1) * 1000);
  expect(sw.shown === shown0 + 1, 'with no worker in control the page posts the one banner itself', sw.shown - shown0);
  await p.show(true); await w.advance(5000); perm = 'denied'; await p.click('[data-action="timer-add"]');
  expect(/Alerts blocked in iPhone Settings/.test(p.$('#timer').textContent), 'alerts turned off in iOS: the bar says so', p.$('#timer').textContent);
  await p.click('[data-action="timer-stop"]'); await p.click('#tabbar [data-view="settings"]');
  sw.controller = true; p.$('#set-notify').checked = false; p.fire(p.$('#set-notify'), 'change', {}); await w.settle();
  expect(w.stored().settings.notify === false && last().type === 'rest-cancel', 'turning it off cancels any deadline handed over', last());
  perm = 'default'; Notification.requestPermission = () => Promise.resolve('denied'); p.$('#set-notify').checked = true; p.fire(p.$('#set-notify'), 'change', {}); await w.settle();
  expect(w.stored().settings.notify === false && p.toasted(/not allowed|blocked/), 'not allowed: the setting stays off and says why', p.toasts.slice(-1));
  Notification.requestPermission = () => { perm = 'granted'; return Promise.resolve('granted'); }; p.$('#set-notify').checked = true; p.fire(p.$('#set-notify'), 'change', {}); await w.settle();
  expect(w.stored().settings.notify === true && p.$('#set-notify').checked, 'allowed: it is on');
});
test('A16-C1P8-map: an update waits while the app is hidden and when its download fails; the preview, plates and an apostrophe read right', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const server = { v: 'aaaaaa000001' }, A = updateTab(w, server), p = await A.open();
  const t = p.$('#main').textContent;
  expect(/~\d+ min lifting/.test(t) && /\+\d+ min optional/.test(t), 'Today\'s preview: the required time and what the optional slots add', t.slice(0, 200));
  await start(p, 'green');
  const sx = cur(w).exercises[0], head = p.$('.ex[data-ei="0"] .meta').textContent;
  expect(head.includes(Math.round(sx.pctTM * 100) + '% TM'), 'the main lift names its share of the Training Max', head);
  const units = p.$$('.ex[data-ei="0"] .set .u').map(u => u.textContent);
  expect(units.includes('bar') && units.some(u => /45×2/.test(u)), 'plates under the warm-ups: the empty bar, and two 45s per side counted', units);
  const foot = p.$('.ex[data-ei="0"] .plates').textContent;
  expect(/^Next work set \d+(\.5)? = 45×2 · /.test(foot) && / per side/.test(foot), "the next work set's plates, two 45s counted", foot);
  await p.change('#sess-notes', "Belt felt loose, it's fine");
  server.v = 'bbbbbb000002'; await w.advance(61e3);
  server.offline = true; await p.click('[data-action="apply-update"]'); await w.advance(1000);
  expect(A.loads === 1 && p.toasted('Update not downloaded yet. Try again in a moment.') && !!p.$('#update-bar'), '"Update now" with no download: no reload, it says so, the bar stays', { loads: A.loads, toasts: p.toasts });
  server.offline = false; await finish(p, 2); await p.show(false); await w.advance(5000);
  expect(A.loads === 1, 'finished and switched away at once: no reload while hidden', A.loads);
  await p.show(true); await w.advance(500);
  expect(A.loads === 2, 'back on screen: it installs', A.loads);
  const q = A.page; await q.click('#tabbar [data-view="history"]'); const row = q.$('details.session-item'); await q.click(row.querySelector('summary'));
  expect(row.textContent.includes("it's fine"), 'a note with an apostrophe reads as typed', row.textContent.slice(-120));
});
test('A16-C1P9-01: the backup size Settings quotes is the real backup\'s, after a session and after an edit of an older one', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  for (let i = 0; i < 2; i++) { await start(p, 'green'); await finish(p, 2); }
  let copied = null; p.win.navigator.clipboard = { writeText: (t) => { copied = t; return Promise.resolve(); } };
  const fmt = (n) => n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1048576).toFixed(1)} MB`;
  const quoted = () => { const m = /whole log in one dated file \(([^)]+)\)/.exec(p.$('#main').textContent); return m ? m[1] : null; };
  const real = async () => { copied = null; await p.click('[data-action="export"]'); return copied ? fmt(copied.length - ('clipboard'.length - 'file'.length)) : null; }; // the copy says "clipboard" where the file says "file"
  await p.click('#tabbar [data-view="settings"]');
  const s1 = quoted(), r1 = await real();
  expect(s1 && s1 === r1, 'Settings quotes the size of the backup itself', { s1, r1 });
  const id = w.stored().sessions[0].id;
  await p.click('#tabbar [data-view="history"]'); await openRow(p, id);
  await p.click(`[data-action="edit-session"][data-id="${id}"]`);
  await p.type('#sess-notes', 'x'.repeat(1000)); await w.advance(500);
  await p.click('[data-action="edit-save"]');
  await p.click('#tabbar [data-view="settings"]');
  const s2 = quoted(), r2 = await real();
  expect(r2 !== r1 && s2 === r2, 'an edit of the older session changes the quoted size with it (the size follows every save, not only the newest session)', { s1, s2, r2 });
});
test('A16-C1P9-02: the boot pack waits for the first frame; a tap or a hide before it still saves exactly what it did', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  for (let i = 0; i < 3; i++) { w.now += 864e5; await start(p, 'green'); await finish(p, 2); if (p.$('[data-action="dismiss-report"]')) await p.click('[data-action="dismiss-report"]'); }
  // Stored with its keys in another order (as an older build or the other window may have written it): the same data, other bytes.
  const st = JSON.parse(w.local.get(KEY)), turned = {}; for (const k of Object.keys(st).reverse()) turned[k] = st[k]; w.local.set(KEY, JSON.stringify(turned));
  const count = (q) => { const ls = q.win.localStorage, real = ls.setItem; let n = 0; ls.setItem = function (k) { if (k === KEY) n++; return real.apply(this, arguments); }; return () => n; };
  p.tab.reload(); await w.settle(); let q = p.tab.page, writes = count(q);
  let packs = 0; const J = vm.runInContext('JSON', q.win), real = J.stringify; J.stringify = function (v, f) { if (typeof f === 'function' && v && typeof v === 'object' && typeof v.id === 'string' && !v.phase) packs++; return real.apply(this, arguments); };
  await w.advance(1); const before = packs; await w.advance(20); J.stringify = real;
  expect(before === 0 && packs === 3, 'nothing is packed before the first frame; every logged session once just after it', { before, packs });
  await q.show(false);
  expect(writes() === 0, 'a hide after it writes nothing: the same data was on disk', { writes: writes() });
  p.tab.reload(); await w.settle(); q = p.tab.page; writes = count(q);
  await q.show(false);
  expect(writes() === 0, 'a hide before the first frame writes nothing either', { writes: writes() });
  await q.show(true); w.local.set(KEY, JSON.stringify(turned)); p.tab.reload(); await w.settle(); q = p.tab.page;
  await start(q, 'green');
  const c = cur(w);
  expect(c && c.phase === 'lift', 'a check-in and Start before the first frame are saved', c && c.phase);
});
// ---------- C2P1: the data paths of app.js (storage, backups, restore, boot, finishing, editing, charts) ----------
// The mutation map's survivors in the units that guard the stored data (finding R1-01): each check below fails when
// one of them is applied (RUN/c2p1/mut_after.txt).
const dayFmt = (d) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(d + 'T00:00:00Z')); // the app's fmtDate
const clipTo = (p, got) => { p.win.navigator.clipboard = { writeText: (t) => { got(t); return Promise.resolve(); } }; };
function accountOf(docs, log) {
  return (page) => ({ use: async (what) => (what !== 'db' ? null : {
    doc: (q) => ({ get: async () => ({ exists: docs.has(q), data: () => clone(docs.get(q)) }), set: async (v) => { log.push({ op: 'set', path: q, page: page.name }); docs.set(q, clone(v)); }, delete: async () => { log.push({ op: 'del', path: q, page: page.name }); docs.delete(q); } }),
    collection: (name) => ({ limit: () => ({ get: async () => ({ docs: [...docs.entries()].filter(([k]) => k.startsWith(name + '/')).map(([, v]) => ({ data: () => clone(v) })) }) }) }),
  }) });
}
test('A16-C1P4-D02: an account write that never settles is given up after 8 s, and the writes queued after it still go', async () => {
  const docs = new Map(), log = []; let hang = false;
  const acct = (page) => { const real = accountOf(docs, log)(page); return { use: async (what) => { const db = await real.use(what); if (!db) return db; return Object.assign({}, db, { doc: (q) => { const d = db.doc(q); return Object.assign({}, d, { set: (v) => { if (hang) { hang = false; log.push({ op: 'stalled', path: q }); return new Promise(() => {}); } return d.set(v); } }); } }); } }; };
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A', { claude: acct }), a = await A.open(); await w.advance(3000);
  hang = true; await start(a, 'green'); await finish(a, 2); await w.advance(2000);
  const at = log.findIndex(x => x.op === 'stalled'), after = () => log.slice(at + 1).filter(x => x.op === 'set');
  expect(at >= 0 && !after().length, 'a write stalls, and the writes queued behind it wait', log);
  await w.advance(7000);
  expect(after().length > 0, 'past 8 s it is given up and the next writes go', log.slice(at));
  w.now += 864e5; await start(a, 'green'); await finish(a, 2); await w.advance(2000);
  const id = w.stored().sessions.slice(-1)[0].id;
  expect(docs.has('sessions/' + id) && docs.has('app/state'), 'a session finished later reaches the account at once', [...docs.keys()]);
});
test('A16-C2P1-map: a backup leaves out the open session and its bookkeeping, says how and when it was saved, and counts what came after it; the log keeps 200 lines', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, null, null, (st) => { st.log = Array.from({ length: 200 }, (_, i) => ({ date: '2026-11-01', msg: 'old ' + i })); });
  const p = await w.tab('A').open();
  await skipDay(p); await start(p, 'green'); await finish(p, 2);
  const log = JSON.parse(w.raw()).log;
  expect(log.length === 200 && !/^old /.test(log[0].msg) && log[log.length - 1].msg !== 'old 199', 'the log keeps its newest 200 lines, newest first', { n: log.length, first: log[0].msg, last: log[log.length - 1].msg });
  await start(p, 'green'); // a session open while the backup is taken
  let copied = null; clipTo(p, (t) => { copied = t; });
  await p.click('#tabbar [data-view="settings"]'); await p.click('[data-action="export"]');
  const b = copied ? JSON.parse(copied) : {};
  expect(copied && ['current', 'undo', 'timer', 'backupOffer', 'deletedIds'].every(k => !(k in b)) && b.sessions.length === 2 && b.sessions.filter(x => !x.skipped).length === 1 && b.lastBackupKind === 'clipboard' && b.lastBackupAt > 0, 'a copied backup holds the logged sessions only (no open session, Undo, timer, offer or account bookkeeping) and records that it was copied', copied && { keys: Object.keys(b), kind: b.lastBackupKind });
  p.win.navigator.clipboard = undefined; await p.click('[data-action="export"]');
  expect(p.toasted('Copy failed. Use Save backup file instead.'), 'with no clipboard the copy falls back to a selected field, and says when that fails too', p.toasts.slice(-2));
  await p.click('[data-action="share-backup"]');
  const d = new Date(w.now), two = (n) => String(n).padStart(2, '0');
  expect(p.downloads[p.downloads.length - 1] === `readyset-backup-${iso(w.now)}-${two(d.getHours())}${two(d.getMinutes())}.json`, 'the file is named by this phone\'s date and time, months 1 to 12', p.downloads);
  await p.click('#tabbar [data-view="today"]'); await finish(p, 2); await skipDay(p);
  await p.click('#tabbar [data-view="settings"]');
  const since = /, (\d+) since/.exec(p.$('#main').textContent);
  expect(since && since[1] === '1', 'Settings counts one session since the backup: the one finished after it, not the one before it or a skipped day', since && since[0]);
});
test('A16-C2P1-map: a restore names both sides, warns only when the backup is older or empty, Cancel keeps this phone\'s data, and a chosen file or pasted text up to 20 MB is read', async () => {
  // A FileReader as a browser has it: a Blob is read after the call returns; anything else throws.
  class FileReader { readAsText(f) { if (!f || typeof f._text !== 'string') throw new TypeError('parameter 1 is not of type \'Blob\''); Promise.resolve().then(() => { this.result = f._text; this.onload(); }); } }
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A', { globals: () => ({ FileReader }) }).open();
  let copied = null; clipTo(p, (t) => { copied = t; });
  const backupNow = async () => { await p.click('#tabbar [data-view="settings"]'); copied = null; await p.click('[data-action="export"]'); await p.click('#tabbar [data-view="today"]'); return copied; };
  await start(p, 'green'); await finish(p, 2); w.now += 864e5; await start(p, 'green'); await finish(p, 2);
  const b2 = await backupNow(), d2 = w.stored().sessions[1].date;
  w.now += 864e5; await start(p, 'green'); await finish(p, 2);
  const b3 = await backupNow(), d3 = w.stored().sessions[2].date, mine = w.raw();
  const paste = async (txt) => { await p.click('#tabbar [data-view="settings"]'); if (!p.$('#import-text')) await p.click('[data-action="import-toggle"]'); await p.change('#import-text', txt); await p.click('[data-action="import"]'); };
  const card = () => { const c = p.$('[data-action="restore-confirm"]'); return c ? c.closest('.card').textContent : null; };
  await paste(b2);
  let c = card() || '';
  expect(c.includes(`Backup: 2 sessions, newest ${dayFmt(d2)}`) && c.includes(`On this phone now: 3 sessions, newest ${dayFmt(d3)}`) && c.includes(`This backup is older than what is on this phone. Sessions after ${dayFmt(d2)} would be lost.`), 'an older backup: both sides counted and dated, and the loss named', c);
  await p.click('[data-action="restore-cancel"]');
  expect(!card() && w.raw() === mine, 'Cancel takes the question away and changes nothing', card());
  await paste(b3); c = card() || '';
  expect(c.includes('Backup: 3 sessions') && !/older|would be lost/.test(c), 'a backup as new as this phone: no warning', c);
  await p.click('[data-action="restore-cancel"]');
  const empty = JSON.parse(b2); empty.sessions = []; await paste(JSON.stringify(empty)); c = card() || '';
  expect(c.includes('Backup: no sessions') && c.includes('This backup has no sessions: every session on this phone would be lost.'), 'a backup with no sessions says so', c);
  await p.click('[data-action="restore-cancel"]');
  const pick = async (f) => { await p.click('#tabbar [data-view="settings"]'); if (!p.$('#import-text')) await p.click('[data-action="import-toggle"]'); const inp = p.el('input[data-action="import-file"]'); inp.files = [f]; p.fire(inp, 'change', {}); await w.settle(); };
  await pick({ size: 20e6, _text: b2 });
  expect(!!card() && !p.toasted(/too large/), 'a chosen file of 20 MB is read: the same question', p.toasts.slice(-1)); await p.click('[data-action="restore-cancel"]');
  await pick({ size: 20e6 + 1, _text: b2 });
  expect(!card() && p.toasted('That file is too large to be a ReadySet backup'), 'a larger file is refused before it is read', p.toasts.slice(-1));
  await paste(b2 + ' '.repeat(20e6 - b2.length));
  expect(!!card(), 'pasted text of 20 million characters is read', p.toasts.slice(-1)); await p.click('[data-action="restore-cancel"]');
  const n = p.toasts.length; await paste(b2 + ' '.repeat(20e6 - b2.length + 1));
  expect(!card() && p.toasts.slice(n).includes('That does not look like a ReadySet backup') && w.raw() === mine, 'one more is refused, and nothing changed', p.toasts.slice(n));
  // C1P4 (audit 18): a session logged after a backup taken the same day: not older by date, but still lost, and said so.
  await p.click('#tabbar [data-view="today"]'); await start(p, 'green'); await finish(p, 2);
  const d4 = w.stored().sessions.filter(x => !x.skipped).pop().date; await paste(b3); c = card() || '';
  expect(d4 === d3 && c.includes('1 session on this phone is not in this backup and would be lost.') && !/older than/.test(c), 'a same-day backup that misses a later session warns by count', { d3, d4, c });
  await p.click('[data-action="restore-cancel"]');
  // The setup screen: "Restore it" opens the fields at once; a backup there is taken without a question.
  const w2 = new World(), q = await w2.tab('A').open();
  await q.click('[data-action="setup-restore"]');
  expect(!!q.$('#import-text') && !!q.$('input[data-action="import-file"]'), 'setup: the restore fields open on the tap');
  await q.change('#import-text', b3); await q.click('[data-action="import"]');
  expect(w2.stored() && w2.stored().sessions.length === 3 && q.toasted('Restored: 3 sessions'), 'and the pasted backup is in', q.toasts);
});
test('A16-C2P1-map: the account copy: a boot in step sends nothing, a restore sends every session, a delete reaches it (and without an account none is noted)', async () => {
  const docs = new Map(), log = [];
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A', { claude: accountOf(docs, log) }), a = await A.open();
  await start(a, 'green'); await finish(a, 2); w.now += 864e5; await start(a, 'green'); await finish(a, 2); await w.advance(2000);
  const ids = w.stored().sessions.map(x => x.id);
  expect(ids.length === 2 && ids.every(id => docs.has('sessions/' + id)), 'each finished session reaches the account', [...docs.keys()]);
  log.length = 0; await a.show(false); await a.show(true); await w.settle();
  expect(!log.length, 'a hide after the push has gone out sends nothing again (C2P1-01)', log);
  A.reload(); await w.settle(); await w.advance(3000);
  const p = A.page;
  expect(!log.some(x => x.op === 'set'), 'a boot in step with the account sends nothing', log);
  let copied = null; clipTo(p, (t) => { copied = t; });
  await p.click('#tabbar [data-view="settings"]'); await p.click('[data-action="export"]');
  log.length = 0;
  await p.click('[data-action="import-toggle"]'); await p.change('#import-text', copied); await p.click('[data-action="import"]'); await p.click('[data-action="restore-confirm"]'); await w.advance(2000);
  expect(ids.every(id => log.some(x => x.op === 'set' && x.path === 'sessions/' + id)) && log.some(x => x.path === 'app/state'), 'a restore sends the state and every session it holds to the account', log);
  log.length = 0;
  await p.click('#tabbar [data-view="history"]'); await openRow(p, ids[0]);
  await p.click(`[data-action="delete-session"][data-id="${ids[0]}"]`); await p.click(`[data-action="delete-session"][data-id="${ids[0]}"][data-sure="1"]`); await w.advance(2000);
  expect(log.some(x => x.op === 'del' && x.path === 'sessions/' + ids[0]) && !docs.has('sessions/' + ids[0]) && (JSON.parse(w.raw()).deletedIds || []).includes(ids[0]), 'a delete reaches the account, and the id is kept until it has', { log, del: JSON.parse(w.raw()).deletedIds });
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const q = await w2.tab('A').open(); await start(q, 'green'); await finish(q, 2); const id = w2.stored().sessions[0].id;
  await q.click('#tabbar [data-view="history"]'); await openRow(q, id);
  await q.click(`[data-action="delete-session"][data-id="${id}"]`); await q.click(`[data-action="delete-session"][data-id="${id}"][data-sure="1"]`);
  expect(!w2.stored().sessions.length && !(JSON.parse(w2.raw()).deletedIds || []).length, 'without an account no delete is noted for one');
});
test('A16-C2P1-map: boot: unreadable data keeps its card and its bytes; after a boot error Start over still sets the data aside; Copy says what it did; an address with #history opens History; the one-time re-read lists each session', async () => {
  {
    const bad = '{"settings":{', w = new World(); w.local.set(KEY, bad);
    const p = await w.tab('A').open(); await w.advance(2000); await p.show(false); await p.show(true);
    expect(!!p.$('#recovery-text') && !p.$('[data-action="setup-next"]') && w.raw() === bad, 'unreadable data: the recovery card stays, nothing is drawn over it, and the stored bytes are kept', { card: !!p.$('#recovery-text'), raw: w.raw() });
    await p.click('#recovery-copy');
    expect(p.toasted('Could not copy. The text is selected: copy it by hand.'), 'Copy with no clipboard and no copy command says to copy by hand', p.toasts);
    let got = null; clipTo(p, (t) => { got = t; }); await p.click('#recovery-copy');
    expect(got === bad && p.toasted('Copied'), 'with a clipboard the stored text is copied, and said', p.toasts);
  }
  {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p0 = await w.tab('A').open(); await start(p0, 'green'); await finish(p0, 2); p0.unload();
    const before = w.raw(), boom = { DateTimeFormat: function () { throw new Error('boom'); } }; // a boot that fails after the data is read
    const p = await w.tab('B', { globals: () => ({ Intl: boom }) }).open();
    expect(p.$('#recovery-text') && p.$('#recovery-text').value === before, 'a boot error shows the stored data itself');
    await p.click('#recovery-reset'); await p.click('#recovery-reset'); await w.settle();
    expect(w.local.get(KEY + '.unreadable') === before && w.raw() === null, 'Start over sets the stored data aside before it clears it', { aside: (w.local.get(KEY + '.unreadable') || '').length });
  }
  {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const loc = (pg) => ({ location: { hash: '#history', protocol: 'file:', pathname: '/readyset/index.html', origin: 'http://localhost', href: 'http://localhost/readyset/index.html#history', reload: () => { pg.reloadAsked = true; } } });
    const p = await w.tab('A', { globals: loc }).open(), on = p.$('#tabbar [aria-current="page"]');
    expect(on && on.getAttribute('data-view') === 'history', 'an address ending in #history opens History', on && on.getAttribute('data-view'));
  }
  {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p0 = await w.tab('A').open(); await start(p0, 'green');
    for (const si of workIdx(cur(w).exercises[0])) if (p0.$(doneBtn(0, si)) && !cur(w).exercises[0].sets[si].done) await logSet(p0, 0, si, { rpe: 9 });
    await finish(p0, 2); p0.unload();
    const raw = JSON.parse(w.raw()); raw.migratedV2 = false; for (const s of raw.sessions) s.calibrated = false; raw.lifts.squat.oneRM = 300; w.local.set(KEY, JSON.stringify(raw)); // as an older build left it
    await w.tab('B').open(); const st = w.stored(), date = raw.sessions[0].date;
    expect(st.migratedV2 && st.lastReport && st.lastReport.lines.some(l => l.startsWith(dayFmt(date) + ': Squat 1RM 300 -> ')), 'the one-time re-read reports what it did with each session, by date', st.lastReport);
  }
});
test('A16-C2P1-map: finishing: accessories move on a full day and hold on a light one, a set kept at 0 lb gives no weight, an easy week and a stall at the macro end are in the report', async () => {
  const accs = (st, d, mode) => { const c = clone(st); c.program.dayIdx = d; return E.buildSession(c, mode).exercises.filter(e => !e.lift && !e.optional).map(e => e.ex); };
  let d0 = [], light = [];
  const w = new World();
  seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, null, null, (st) => { d0 = accs(st, 0, 'full'); light = accs(st, 1, 'light').filter(ex => !d0.includes(ex)); for (const ex of d0.concat(light.slice(1))) st.acc[ex] = { weight: 50, updated: '2026-11-01' }; });
  expect(d0.length >= 1 && light.length >= 2, 'the fixture: accessories on day 1, and two others on day 2\'s light session', { d0, light });
  const p = await w.tab('A').open();
  const tickAll = async (ex, o) => { const c = cur(w), ei = c.exercises.findIndex(e => e.ex === ex); if (ei < 0) return false; for (const si of workIdx(c.exercises[ei])) { if (o && o.w != null) { await p.change(`#w-${ei}-${si}`, String(o.w)); await p.click(doneBtn(ei, si)); if (p.$('[data-action="check-keep"]')) await p.click('[data-action="check-keep"]'); const sh = p.sheet(); if (sh && sh.querySelector('.rpegrid')) await p.click(sh.querySelector('[data-action="rpe-pick"][data-v="skip"]')); } else await logSet(p, ei, si, { rpe: 8 }); } return true; };
  await start(p, 'green'); for (const ex of d0) await tickAll(ex); await finish(p, 2);
  const date0 = w.stored().sessions[0].date;
  expect(d0.every(ex => w.stored().acc[ex].updated === date0), 'a full day: each accessory done takes its next weight from today', d0.map(ex => w.stored().acc[ex]));
  await start(p, 'red', 'light');
  expect(cur(w).mode === 'light', 'the second session is a light one', cur(w).mode);
  const did0 = await tickAll(light[0], { w: 0 }), did1 = await tickAll(light[1]); await finish(p, 2);
  const acc = w.stored().acc;
  expect(did0 && did1 && !acc[light[0]] && acc[light[1]].updated === '2026-11-01' && acc[light[1]].weight === 50, 'a light day moves no accessory, and a set kept at 0 lb gives no starting weight', { a: acc[light[0]], b: acc[light[1]] });
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 3, macroPos: 0, special: { type: 'rest', weeksLeft: 1, resumeDayIdx: 0 } });
  const q = await w2.tab('A').open(); await start(q, 'green'); await finish(q, 2);
  expect(w2.stored().lastReport && w2.stored().lastReport.title === 'Light week complete', 'the last day of an easy week: the report is titled so', w2.stored().lastReport);
  const w3 = new World();
  seed(w3, { blockIdx: 1, week: E.totalWeeks(E.BLOCKS[1]), dayIdx: 3, macroPos: 3, mesoCount: 4 }, { includePeak: false }, null, (s) => { for (const k of LIFTS3) Object.assign(s.lifts[k], { est: s.lifts[k].oneRM, macroEst: s.lifts[k].oneRM, rated: 10, macroRated: 2, stallRun: 1 }); });
  const r = await w3.tab('A').open(); await start(r, 'green'); await finish(r, 2);
  const rep = w3.stored().lastReport;
  expect(rep && rep.lines.filter(l => /did not move for two macros/.test(l)).length === 3, 'the macro\'s end: a stall on each lift is in the report', rep);
  expect(rep && rep.lines.slice(0, 3).every(l => /did not move for two macros/.test(l)) && /^Macro complete/.test(rep.lines[3]) && rep.lines.slice(4).some(l => /^Maxes calibrate/.test(l)) && !rep.lines.slice(0, 4).some(l => /^Maxes/.test(l)), 'a macro\'s end leads with the stall lines, then "Macro complete", ahead of the max lines (C2P2-D01)', rep && rep.lines);
});
const LIFTS3 = ['squat', 'bench', 'deadlift'];
test('A16-C2P1-map: a first read that failed shows setup, but finishing it reloads onto the stored program instead of building over it', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p0 = await w.tab('A').open(); await start(p0, 'green'); await finish(p0, 2); p0.unload();
  const mine = w.raw(); let failed = false;
  const flaky = (pg) => { const ls = w.storageFor(pg), get = ls.getItem; ls.getItem = (k) => { if (k === KEY && !failed) { failed = true; throw new Error('SecurityError'); } return get(k); }; return { localStorage: ls }; }; // only the boot's read fails
  const B = w.tab('B', { globals: flaky }), p = await B.open();
  expect(!!p.$('[data-action="setup-next"]'), 'the boot read nothing, so setup is shown');
  await wizardTo(p, 3); await p.click('[data-action="setup-finish"]'); await w.settle();
  expect(w.raw() === mine && B.loads === 2 && !B.page.$('[data-action="setup-next"]'), 'Build my program reloads onto the stored program; nothing was built over it', { same: w.raw() === mine, loads: B.loads });
});
test('A16-C2P1-map: the chart details read right for every session and follow an edit', async () => {
  const w = new World(); w.now += 3 * 864e5; seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, { autoCalibrate: false }); // a Thursday; squat days 6 days apart, one a week
  const p = await w.tab('A').open();
  for (let n = 0; n < 3; n++) {
    if (n) w.now += 6 * 864e5;
    await start(p, 'green'); let first = n === 0;
    for (let ei = 0; ei < cur(w).exercises.length; ei++) if (cur(w).exercises[ei].lift) for (const si of workIdx(cur(w).exercises[ei])) { const x = cur(w).exercises[ei].sets[si]; if (x && !x.done && p.$(doneBtn(ei, si))) { await logSet(p, ei, si, first ? {} : { rpe: 8 }); first = false; } }
    await finish(p, 2); for (let k = 0; k < 3; k++) await skipDay(p); // the other three days: the next session is a squat day again
  }
  const ids = w.stored().sessions.filter(x => !x.skipped).map(x => x.id);
  await p.click('#tabbar button[data-view="history"]');
  p.fire(p.el('#c-squat'), 'click', { clientX: 330, clientY: 40 }); await w.settle();
  const step = async (dir) => { const b = p.$(`#trend-card [data-action="chart-step"][data-dir="${dir}"]`); if (!b || b.hasAttribute('disabled')) return false; await p.click(b); return true; };
  const read = () => {
    const c = p.$('#trend-card .pt-card'); if (!c) return null; const t = c.textContent, est = Number((/~(\d+)/.exec(c.querySelector('.pt-num').textContent) || [])[1]);
    const vs = /max from this session, (?:right at the 1RM of (\d+)|(\d+) (over|under) the 1RM of (\d+))/.exec(t), wk = /average ~(\d+) from (\d+) session/.exec(t);
    const vsOk = !!vs && (vs[1] ? est === Number(vs[1]) : Math.abs(est - Number(vs[4])) === Number(vs[2]) && (est > Number(vs[4])) === (vs[3] === 'over'));
    return { t, est, vsOk, wk: wk ? Number(wk[1]) : null, wn: wk ? Number(wk[2]) : null };
  };
  while (await step(-1)) { /* back to the first session */ }
  const seen = [];
  do { const r = read(); if (r) seen.push(r); } while (await step(1));
  expect(seen.length === 3 && seen.every(r => r.vsOk && r.wn === 1 && r.wk === r.est && !/NaN/.test(r.t) && /1RM held at 365 after this session\./.test(r.t)), 'each session\'s details: over, under or right at the max as the numbers say, the week\'s average of its one session, and the max held', seen.map(r => ({ est: r.est, vsOk: r.vsOk, wk: r.wk, t: r.t.slice(0, 400) })));
  expect(/Not counted: 1 set without an RPE\./.test(seen[0] && seen[0].t), 'the set logged without an RPE is counted out by name', seen[0] && seen[0].t);
  // Edit the middle session: heavier squat sets.
  await openRow(p, ids[1]); await p.click(`[data-action="edit-session"][data-id="${ids[1]}"]`);
  const ex = cur(w).exercises, sq = ex.findIndex(e => e.ex === 'comp_squat');
  for (const si of workIdx(ex[sq])) if (ex[sq].sets[si].done) await p.change(`#w-${sq}-${si}`, String(ex[sq].sets[si].actualW + 10));
  await p.click('[data-action="edit-save"]');
  const edited = w.stored().sessions.find(x => x.id === ids[1]);
  expect(!cur(w) && edited.edited === true, 'the edit is saved', edited.edited);
  if (!p.$('#trend-card .pt-card')) p.fire(p.el('#c-squat'), 'click', { clientX: 330, clientY: 40 }), await w.settle();
  while (await step(-1)) { /* first */ }
  await step(1); const after = read();
  expect(after && after.est > seen[1].est && after.wk === after.est, 'after the edit the session reads heavier, and its week\'s average follows it', { before: seen[1].est, after: after && after.est, wk: after && after.wk });
});
// C2P2-01: typing saves after a 350 ms pause, one field at a time. A weight typed and then, within that pause, the
// reps of the same set (the keyboard's next-field arrow) replaced the weight's pending save, so a page closed before
// the tick lost the weight on a phone that sends no change event when a field is left. Both are kept now.
test('A16-C2P2-01: a weight then its reps typed within 350 ms both survive the page closing, under both blur models', async () => {
  for (const model of ['N', 'W']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const A = w.tab('A'), p = await A.open(); p.blurChange = model === 'W'; await start(p, 'green');
    const si = workIdx(cur(w).exercises[0])[0], v = cur(w).exercises[0].sets[si].w - 10;
    await p.type(`#w-0-${si}`, String(v)); await w.advance(100); await p.type(`#r-0-${si}`, '6');
    A.reload(); await w.settle();
    const x = cur(w).exercises[0].sets[si];
    expect(x.actualW === v && x.actualReps === 6 && !x.done, `model ${model}: ${v} and 6 reps typed 150 ms apart, then the page closed: both are stored, the set still unticked`, { actualW: x.actualW, actualReps: x.actualReps, done: x.done });
  }
});
// C2P2-02: a slip under the empty bar on the test's top single offered "Use 45 lb": the empty bar logged as the test
// single. That set has no planned weight, so it is checked as an over-115% one is: Fix it or Keep.
test('A16-C2P2-02: a top single typed under the bar offers Fix it, not the empty bar', async () => {
  const w = new World(); seed(w, { blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const top = cur(w).exercises[0].sets.findIndex(x => x.open), f = `#w-0-${top}`;
  await p.change(f, '38');
  const sh = p.sheet();
  expect(sh && /lighter than the empty bar/.test(sh.textContent) && sh.querySelector('[data-action="check-fix"]') && sh.querySelector('[data-action="check-keep"]') && !sh.querySelector('[data-action="check-use"]'), 'the check offers Fix it and Keep, no "Use 45 lb"', sh && sh.textContent);
  if (p.$('#overlay [data-action="check-fix"]')) await p.click('#overlay [data-action="check-fix"]');
  expect(p.$(f).value === '38' && p.active === p.$(f) && cur(w).exercises[0].sets[top].actualW == null, 'Fix it: 38 waits in the focused field, nothing stored', { value: p.$(f).value });
  await p.change(f, '385'); await logSet(p, 0, top, { rpe: 9 });
  const x = cur(w).exercises[0].sets[top];
  expect(x.done && x.actualW === 385 && x.rpe === 9, 'the corrected single ticks at 385', x);
});
// C2P2 (the Peak block played in the app, which no test did): the in-session correction never goes over the plan in
// Peak; a max changed mid-test rebases the test's lines and back-offs and never re-aims or cuts; the test week's end
// reports what mesoReview says and queues the macro-end easy week, which calibrates nothing and hands over to Build A.
test('A16-C2P2: the Peak block in the app: the 100% ceiling, a max changed mid-test, the test week end, the easy week', async () => {
  const w = new World(); seed(w, { blockIdx: 2, week: 1, dayIdx: 0, macroPos: 4, mesoCount: 4 });
  const p = await w.tab('A').open(); await start(p, 'green');
  let e = cur(w).exercises[0]; const wi = workIdx(e), t = e.sets[wi[0]].rpeTarget;
  for (const si of wi) await logSet(p, 0, si, { rpe: t - 2 });
  e = cur(w).exercises[0];
  expect(e.sets.filter(x => x.kind === 'work').every(x => (x.actualW != null ? x.actualW : x.w) === e.plannedW) && /^On target/.test(e.adjNote || ''), 'Peak: sets two RPE under target stay at the plan (ceiling 100%)', { sets: e.sets.map(x => x.actualW), note: e.adjNote });
  await finish(p, 2);
  const w2 = new World(); seed(w2, { blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4, mesoCount: 4 });
  const q = await w2.tab('A').open(); await start(q, 'green');
  const lines = () => cur(w2).exercises[0].sets.map(x => x.w), b0 = lines(), firstLine = cur(w2).exercises[0].sets.findIndex(x => x.kind === 'test');
  for (let si = 0; si <= firstLine; si++) await logSet(q, 0, si, { rpe: 8 });
  await q.click('#tabbar [data-view="settings"]'); await q.change('#set-1rm-squat', '380'); await q.click('#tabbar [data-view="today"]');
  e = cur(w2).exercises[0]; const b1 = lines(), top = e.sets.findIndex(x => x.open);
  expect(b1.every((v, i) => (i <= firstLine || v == null ? v === b0[i] : v > b0[i])) && !e.adjNote && !e.cut && e.sets.length === b0.length, 'a max raised mid-test: the lines not lifted yet and the back-offs move up, the rest stay; no re-aim, no cut', { before: b0, after: b1, note: e.adjNote });
  await logSet(q, 0, top, { w: 400, rpe: 10 }); // at RPE 10 the single is the max itself
  for (let k = 0; k < 4 && w2.stored().program.blockIdx === 2; k++) { if (cur(w2)) await finish(q, 2); else await skipDay(q); }
  const S = w2.stored();
  expect(S.lastReport.title === 'Peak & Test block complete' && S.lastReport.lines[1] === 'Squat 1RM 380 -> 400 (from your test single).' && S.lifts.squat.oneRM === 400 && S.lifts.squat.tm === 360 && S.lifts.squat.est === 400 && S.lifts.squat.blockStartRM === 400, 'the test week end: the single sets the max, its TM and the next block\'s start', { lines: S.lastReport.lines, squat: S.lifts.squat });
  expect(S.program.special && S.program.special.macroEnd && S.program.special.weeksLeft === 1 && S.program.blockIdx === 0 && S.program.macroPos === 0 && S.program.variantSet === 'A' && /^Macro complete: an easy week first/.test(S.lastReport.lines[0]), 'and the macro ends: an easy week first, then Build A, the report\'s first line, ahead of the max lines (C2P2-D01)', { P: S.program, lines: S.lastReport.lines });
  for (let d = 0; d < 4; d++) { await start(q, 'green'); expect(cur(w2).isRest && !cur(w2).isTest, `easy week day ${d + 1} is an easy-week session`); await finish(q, 2); }
  const S2 = w2.stored();
  expect(LIFTS3.every(l => S2.lifts[l].oneRM === S.lifts[l].oneRM) && !S2.program.special && S2.program.blockIdx === 0 && S2.program.week === 1 && S2.program.dayIdx === 0 && /Easy week done\. Build picks up next session\./.test(S2.lastReport.lines.join(' ')), 'the easy week moves no max and hands over to Build week 1', { P: S2.program, rep: S2.lastReport });
});
// The click dispatcher's cases and the field handlers (C2P3, R1-01): what each button stores or draws, and that a case
// does not run on into the next one.
test('A16-C2P3-map: the session screen: check-in answers 32 px apart, Cancel, warm-ups shown and hidden after a reload, Undo delete, one exercise or all folded, a tap inside a sheet, a rating picked before the typo check, the tabs\' scroll, a touch lifted off a tab', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'), p = await A.open();
  await p.click('[data-action="checkin"]'); await w.advance(1000);
  const ans = (k) => p.$(`[data-action="ci"][data-k="${k}"][data-v="5"]`);
  await p.trustedTap(ans('sleep'), [100, 300]); await p.trustedTap(ans('energy'), [132, 300], 100);
  expect(ans('sleep').getAttribute('aria-pressed') === 'true' && ans('energy').getAttribute('aria-pressed') === 'true', 'two answers tapped 32 px apart are two taps, each drawn as picked');
  await p.click('[data-action="ci-cancel"]');
  expect(!p.$('[data-action="ci-submit"]') && !!p.$('[data-action="checkin"]'), 'Cancel closes the check-in at once');
  await start(p, 'green');
  const e0 = cur(w).exercises[0], warm = e0.sets.map((x, i) => (x.kind === 'warm' ? i : -1)).filter(i => i >= 0), wi = workIdx(e0);
  for (const si of warm) await logSet(p, 0, si, {});
  await logSet(p, 0, wi[0], { rpe: 8 });
  expect(warm.length > 0 && !!p.$('[data-action="warm-open"][data-ei="0"]'), 'the warm-ups fold into one row once the first work set is ticked');
  A.reload(); await w.settle(); const q = A.page;
  await q.click('[data-action="warm-open"][data-ei="0"]');
  expect(!!q.$('[data-action="warm-close"][data-ei="0"]') && warm.every(si => !!q.$(doneBtn(0, si))), 'after a reload, Show draws the warm-up rows again');
  await q.click('[data-action="warm-close"][data-ei="0"]');
  expect(!!q.$('[data-action="warm-open"][data-ei="0"]') && !q.$(doneBtn(0, warm[0])), 'and Hide folds them again at once');
  const n0 = cur(w).exercises[0].sets.length, last = wi[wi.length - 1];
  await q.click(`[data-action="del-set"][data-ei="0"][data-si="${last}"]`); await q.click('[data-action="undo-del"][data-ei="0"]');
  expect(cur(w).exercises[0].sets.length === n0 && !!q.$('[data-action="warm-open"][data-ei="0"]'), 'Undo delete puts the set back and leaves the warm-ups folded');
  await q.click('[data-action="ex-fold"][data-ei="1"][data-v="closed"]');
  expect(cur(w).exercises[1].fold === 'closed' && !!q.$('[data-action="ex-fold"][data-ei="1"][data-v="open"]'), 'folding an exercise stores it folded');
  await q.click('[data-action="ex-fold"][data-ei="1"][data-v="open"]');
  expect(cur(w).exercises[1].fold === 'open', 'and opening it stores it open');
  await q.click('[data-action="fold-all"][data-v="closed"]');
  expect(cur(w).exercises.every(e => e.fold === 'closed'), 'Collapse all stores every exercise folded');
  await q.click('[data-action="fold-all"][data-v="open"]');
  expect(cur(w).exercises.every(e => e.fold === 'open'), 'Expand all stores every exercise open');
  // A slip left in its field by a blur that sends no change: the row's own rating reads it, and the check asks first.
  const si2 = wi[1], shown = Number(q.$(`#w-0-${si2}`).value); q.blurChange = false;
  await q.type(`#w-0-${si2}`, String(shown * 2)); await q.blur();
  await q.click(`#main button[data-action="rpe"][data-ei="0"][data-si="${si2}"]`);
  await q.click('#sheet-h');
  expect(!!(q.sheet() && q.sheet().querySelector('.rpegrid')), 'a tap inside the rating sheet, off its buttons, leaves it open');
  await q.click(q.sheet().querySelector('[data-action="rpe-pick"][data-v="8"]'));
  expect(!!checkFor(q), 'rating the unticked set reads the slip in its field: the typo check asks first');
  await q.click('[data-action="check-keep"]');
  const x2 = cur(w).exercises[0].sets[si2];
  expect(x2.done && x2.rpe === 8 && x2.actualW > shown, 'Keep logs the set as typed, with the rating picked before the check', x2);
  q.$('#scroller').scrollTop = 400; await q.click('#tabbar [data-view="history"]');
  expect(q.$('#scroller').scrollTop === 0, 'another tab opens at its top, not at the session\'s place', q.$('#scroller').scrollTop);
  await q.click('#tabbar [data-view="today"]');
  expect(q.$('#scroller').scrollTop === 400, 'and Today comes back to the session\'s place', q.$('#scroller').scrollTop);
  const tb = q.el('#tabbar [data-view="settings"]'), efp = q.doc.elementFromPoint; q.doc.elementFromPoint = () => q.el('#main');
  q.fire(tb, 'touchstart', { touches: [{ clientX: 50, clientY: 800 }] }); const tev = q.fire(tb, 'touchend', { changedTouches: [{ clientX: 52, clientY: 800 }], touches: [] }); q.doc.elementFromPoint = efp; await w.settle();
  expect(!tev.defaultPrevented && !!q.$('[data-action="finish-lifting"]'), 'a touch on a tab that lifts over another control does not act: the session stays on screen');
});
test('A16-C2P3-map: "Use" on a ticked set whose carried weight moved on puts the new carried weight in storage at once', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const wi = workIdx(cur(w).exercises[0]);
  await p.change(`#w-0-${wi[0]}`, '260'); await logSet(p, 0, wi[1], { rpe: 8 });
  await p.change(`#w-0-${wi[0]}`, '265'); // the ticked set keeps 260, still carried from the first
  await p.change(`#w-0-${wi[1]}`, '2650');
  expect(/Use 265/.test(checkFor(p) || ''), 'the slip is asked about, offering the weight the set now carries', checkFor(p));
  await p.click('[data-action="check-use"]');
  const x = w.stored().current.exercises[0].sets[wi[1]];
  expect(x.done && x.actualW === 265, 'Use stores the carried weight at once, before any other save', x);
});
test('A16-C2P3-map: finishing: the finish question\'s Keep, Back from the post screen, Save before a pick, and Save', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  await logSet(p, 0, workIdx(cur(w).exercises[0])[0], { rpe: 8 });
  await p.click('[data-action="finish-lifting"]');
  expect(!!p.$('[data-action="finish-confirm"]'), 'Finish with sets left asks first');
  await p.click('[data-action="confirm-cancel"]');
  expect(!p.$('[data-action="finish-confirm"]') && cur(w).phase === 'lift', 'Keep closes the question at once and stays on the sets');
  await p.click('[data-action="finish-lifting"]'); await p.click('[data-action="finish-confirm"]');
  expect(cur(w).phase === 'post', 'Finish anyway goes to the post screen');
  await p.click('[data-action="post-back"]');
  expect(cur(w).phase === 'lift' && !!p.$('[data-action="finish-lifting"]') && !p.$('[data-action="abandon-confirm"]'), 'Back returns to the sets, with no discard question open');
  await p.click('[data-action="finish-lifting"]'); await p.click('[data-action="finish-confirm"]');
  await p.click('[data-action="post-next"]');
  expect(cur(w).phase === 'post' && p.toasted('Pick how it went first'), 'Save before a pick says so and stays');
  await p.click('[data-action="post-diff"][data-v="3"]');
  expect(cur(w).post.difficulty === 3 && p.$('[data-action="post-diff"][data-v="3"]').getAttribute('aria-pressed') === 'true', 'the pick is stored and drawn as picked');
  await p.click('[data-action="post-next"]');
  const S = w.stored(), last = S.sessions[S.sessions.length - 1];
  expect(!S.current && last.post.difficulty === 3 && !last.cardio && S.program.dayIdx === 1, 'Save session logs it with the rating and moves the plan on', last.post);
});
test('A16-C2P3-map: setup: maxes typed without leaving the field, Back, the calculator asking for reps, a day swapped, and Finish opening Today', async () => {
  const w = new World(); const p = await w.tab('A').open();
  await p.click('[data-action="setup-next"]');
  for (const [l, v] of [['squat', 365], ['bench', 255], ['deadlift', 425]]) await p.type(`#d-${l}`, String(v));
  await p.click('[data-action="setup-next"]');
  expect(!p.$('#d-squat') && !p.toasts.length, 'maxes typed with no change event (the phone keeps the field focused) are taken by Next', p.toasts);
  await p.click('[data-action="setup-back"]');
  expect(!!p.$('#d-squat') && p.$('#d-squat').value === '365', 'Back shows the maxes again at once, as typed');
  await p.click('[data-action="setup-calc"][data-lift="bench"]');
  expect(!!p.$('#c-w-bench'), 'the calculator opens for bench at once');
  await p.type('#c-w-bench', '225'); await p.click('[data-action="setup-apply-calc"][data-lift="bench"]');
  expect(p.toasted('Enter weight and reps') && p.$('#d-bench').value === '255', 'a weight without reps is asked for, and the max stays');
  await p.click('[data-action="setup-calc"][data-lift="bench"]');
  expect(!p.$('#c-w-bench'), 'and the calculator closes again');
  { // C1P7-D01: a high-rep set or an RPE outside 5-10 is refused, and the max and the set stay as they were
    await p.click('[data-action="setup-calc"][data-lift="squat"]');
    await p.type('#c-w-squat', '225'); await p.type('#c-r-squat', '13'); await p.click('[data-action="setup-apply-calc"][data-lift="squat"]');
    expect(p.toasted('Use a set of 12 reps or fewer') && p.$('#d-squat').value === '365' && p.$('#c-r-squat').value === '13', '13 reps: refused with a toast, the max stays and so does the set');
    await p.type('#c-r-squat', '5'); await p.type('#c-e-squat', '15'); await p.click('[data-action="setup-apply-calc"][data-lift="squat"]');
    expect(p.toasted('RPE between 5 and 10') && p.$('#d-squat').value === '365', 'RPE 15: refused with a toast, the max stays');
    await p.type('#c-e-squat', '4.5'); await p.click('[data-action="setup-apply-calc"][data-lift="squat"]');
    expect(p.toasts.filter(t => t === 'RPE between 5 and 10').length === 2 && p.$('#d-squat').value === '365', 'RPE 4.5: refused too');
    await p.type('#c-r-squat', '12'); await p.type('#c-e-squat', '10'); await p.click('[data-action="setup-apply-calc"][data-lift="squat"]');
    const want = String(Math.round(E.e1rm(225, 12, 10) / 2.5) * 2.5);
    expect(p.$('#d-squat').value === want && !p.$('#c-w-squat'), '12 reps at RPE 10, the edges: taken, and the calculator closes', { got: p.$('#d-squat').value, want });
  }
  for (let k = 0; k < 5 && !p.$('[data-action="setup-day"]'); k++) await p.click('[data-action="setup-next"]');
  await p.click('[data-action="setup-day"][data-d="Mon"]'); await p.click('[data-action="setup-day"][data-d="Wed"]');
  for (let k = 0; k < 5 && !p.$('[data-action="setup-finish"]'); k++) await p.click('[data-action="setup-next"]');
  await p.click('[data-action="setup-finish"]');
  const S = w.stored();
  expect(S && S.setupDone && S.settings.days.slice().sort().join() === 'Fri,Thu,Tue,Wed' && S.lifts.bench.oneRM === 255, 'Mon off and Wed on: four days stored, and the maxes as typed', S && { days: S.settings.days, toasts: p.toasts });
  expect(!p.$('[data-action="ci-submit"]') && !!p.$('[data-action="checkin"]'), 'Finish opens Today, not a check-in');
});
test('A16-C2P3-map: buttons that store, on Today, Program and Settings: Push on, the Undo and backup offer dismissed, the dial back to 0, a plate and a day off, a bike ride removed, a big max asked about, Copy and Save backup, the data set aside', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0, pendingDeload: true }, { backupOffer: true }, { backupOffer: true, extraCardio: [{ date: iso(w.now), min: 30, kcal: 200 }] });
  w.local.set(KEY + '.unreadable', '{"not":"read"}');
  const p = await w.tab('A').open();
  await p.click('[data-action="deload-later"]');
  let S = w.stored(); expect(!S.program.pendingDeload && S.program.pushOn && /^Deload suggestion dismissed/.test((S.undo && S.undo.label) || ''), 'Push on is stored at once, with its Undo', S.program);
  await p.click('[data-action="undo-dismiss"]');
  expect(!w.stored().undo && !p.$('[data-action="undo"]'), 'dismissing the Undo is stored');
  await p.click('[data-action="offer-dismiss"]');
  expect(w.stored().backupOffer === false, 'dismissing the backup offer is stored');
  await p.click('#tabbar [data-view="program"]'); await p.change('#dial', '1'); await p.change('#dial', '0');
  S = w.stored(); expect(S.log[0].msg === 'Volume dial set to 0 by hand.' && S.log[1].msg === 'Volume dial set to +1 by hand.', 'the dial\'s log lines read +1, then 0', S.log.slice(0, 2));
  await p.click('#tabbar [data-view="settings"]');
  await p.click('[data-action="set-plate"][data-p="2.5"]');
  expect(!w.stored().settings.plates.includes(2.5) && w.stored().settings.plates.length === 5, 'a plate tapped off is stored without it', w.stored().settings.plates);
  const d0 = w.stored().settings.days[0]; await p.click(`[data-action="set-day"][data-d="${d0}"]`);
  expect(!w.stored().settings.days.includes(d0) && w.stored().settings.days.length === 3, 'the first training day tapped off is stored without it', w.stored().settings.days);
  await p.click('[data-action="extra-del"][data-i="0"]');
  expect(!(w.stored().extraCardio || []).length && p.toasted('Removed 30 min'), 'Remove takes the bike ride out of storage');
  await p.change('#set-1rm-squat', '450');
  expect(!!p.$('[data-action="max-apply"]'), 'a max 23% up is asked about');
  await p.click('[data-action="max-cancel"]');
  expect(!p.$('[data-action="max-apply"]') && w.stored().lifts.squat.oneRM === 365, 'Keep closes the question at once and keeps the max');
  await p.change('#set-1rm-squat', '450'); await p.click('[data-action="max-apply"]');
  expect(!p.$('[data-action="max-apply"]') && w.stored().lifts.squat.oneRM === 450, 'Set stores the new max and closes the question at once');
  await p.click('[data-action="export"]');
  expect(!p.downloads.length && p.toasted('Copy failed. Use Save backup file instead.'), 'Copy backup only copies: no file download starts', p.downloads);
  await p.click('[data-action="share-backup"]');
  expect(p.downloads.length === 1 && !p.$('#import-text') && w.stored().lastBackupKind === 'file', 'Save backup file downloads one file and opens nothing else', p.downloads);
  await p.click('[data-action="aside-copy"]');
  expect(p.toasted('Could not copy'), 'Copy it, with no clipboard, says it could not');
  await p.click('[data-action="aside-del-confirm"]');
  expect(!!p.$('[data-action="aside-del"]'), 'Delete asks "for good" first, at once');
  await p.click('[data-action="aside-del"]');
  expect(w.local.get(KEY + '.unreadable') == null && !p.$('[data-action="aside-copy"]'), 'Delete for good removes the copy set aside, and its card at once');
});
test('A16-C2P3-map: History, Program and the cards: one card folds alone, Collapse all leaves the log short, Show older, Edit leaves the sessions card open, a refused save stays in the editor, Delete\'s Keep, a past session leaves the layoff alone', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, {}, { log: Array.from({ length: 12 }, (_, i) => ({ date: iso(w.now - (i + 1) * 864e5), msg: `Line ${i + 1}.` })) });
  const p = await w.tab('A').open(); await playDays(p, w, 2);
  const folds = () => JSON.parse(w.local.get('readyset.folds') || '{}');
  await p.click('#tabbar [data-view="program"]');
  expect(!!p.$('[data-action="log-all"]'), 'the change log shows its newest lines first');
  await p.click('[data-action="fold-tab"]');
  expect(!!p.$('[data-action="log-all"]'), 'Collapse all folds the cards and leaves the log short');
  await p.click('[data-action="fold-tab"]'); await p.click('[data-action="log-all"]');
  expect(!p.$('[data-action="log-all"]') && /Line 12\./.test(p.$('#main').textContent), 'Show older shows the whole log at once');
  await p.click('#tabbar [data-view="history"]');
  const cards = p.$$('#main [data-fold]'), f0 = folds();
  await p.click(cards[0].querySelector('[data-action="card-fold"]'));
  const f1 = folds(), changed = Object.keys(Object.assign({}, f0, f1)).filter(k => !!f0[k] !== !!f1[k]);
  expect(cards.length > 1 && changed.join() === cards[0].dataset.fold, 'folding one card folds that card alone', { changed, cards: cards.map(c => c.dataset.fold) });
  await p.click(cards[0].querySelector('[data-action="card-fold"]'));
  const id = w.stored().sessions.filter(s => !s.skipped).slice(-1)[0].id; await openRow(p, id);
  await p.click(`[data-action="edit-session"][data-id="${id}"]`);
  expect(cur(w) && cur(w).phase === 'edit' && !folds()['hist-sessions'], 'Edit opens the editor and leaves History\'s sessions card as it was', folds());
  await p.change('#edit-date', iso(w.now + 3 * 864e5)); await p.click('[data-action="edit-save"]');
  expect(p.toasted('The date cannot be in the future') && cur(w) && cur(w).phase === 'edit' && !p.$('[data-action="edit-cancel-confirm"]'), 'a save refused for a future date stays in the editor and asks nothing else');
  await p.click('[data-action="edit-cancel"]'); if (p.$('[data-action="edit-cancel-confirm"]')) await p.click('[data-action="edit-cancel-confirm"]');
  expect(!cur(w), 'Cancel leaves the editor');
  if (!p.$(`[data-action="delete-session"][data-id="${id}"]`)) await openRow(p, id);
  await p.click(p.$$('[data-action="delete-session"]').find(b => b.dataset.id === id && !b.dataset.sure));
  expect(!!p.$('[data-action="delete-cancel"]'), 'Delete asks first');
  await p.click('[data-action="delete-cancel"]');
  expect(!p.$('[data-action="delete-cancel"]') && w.stored().sessions.some(s => s.id === id), 'Keep closes the question at once and keeps the session');
  await p.click('#tabbar [data-view="today"]'); await p.click('[data-action="backfill-open"]');
  expect(!!p.$('[data-action="backfill-start"]'), 'Log a past session opens its form');
  await p.click('[data-action="backfill-cancel"]');
  expect(!p.$('[data-action="backfill-start"]'), 'Cancel closes it at once');
  const B = w.stored(); await openBackfill(p); const S = w.stored();
  expect(S.current && S.current.backfill && S.program.layoffHandled === B.program.layoffHandled && canon(S.lifts) === canon(B.lifts) && !(S.undo && /layoff/.test(S.undo.label)), 'opening a past session changes nothing about a layoff', { lh: [B.program.layoffHandled, S.program.layoffHandled], undo: S.undo && S.undo.label });
});
// The session and view survivors of the mutation map (C2P4, R1-01): what the wizard stores by default, the Today cards, the
// check-in's light-week and two-red rules, a past session dated today, the bike total from a Monday, an Undo saved by an
// older build, the rest bar's next exercise, a rest gone stale over a reload, Undo delete and a carried weight, Cut the
// remaining sets counted for Restore, and the rest and backup-offer settings mid-session.
test('A16-C2P4-map: setup: the Peak block stays off unless ticked, a weight typed into a set calculator stays drawn, and the 55 lb plate is offered and kept', async () => {
  const w = new World(); const p = await w.tab('A').open();
  await p.click('[data-action="setup-next"]');
  for (const [l, v] of [['squat', 365], ['bench', 255], ['deadlift', 425]]) await p.change(`#d-${l}`, String(v));
  await p.click('[data-action="setup-calc"][data-lift="squat"]'); await p.change('#c-w-squat', '300');
  await p.click('[data-action="setup-calc"][data-lift="bench"]');
  expect(!!p.$('#c-w-squat') && p.$('#c-w-squat').value === '300', 'a weight typed into one calculator is still drawn after another opens', p.$('#c-w-squat') && p.$('#c-w-squat').value);
  await p.click('[data-action="setup-next"]');
  const chips = p.$$('[data-action="setup-plate"]').map(b => b.dataset.p).join();
  expect(chips === '55,45,35,25,15,10,5,2.5,1.25', 'the plate chips run from 55 down to 1.25 lb', chips);
  if (p.$('[data-action="setup-plate"][data-p="55"]').getAttribute('aria-pressed') !== 'true') await p.click('[data-action="setup-plate"][data-p="55"]');
  await p.click('[data-action="setup-next"]');
  expect(!!p.$('#d-peak') && !p.$('#d-peak').checked, 'the Peak block starts unticked (it is optional and off by default)');
  await p.click('[data-action="setup-finish"]');
  const S = w.stored();
  expect(S && S.setupDone && S.settings.includePeak === false && S.settings.plates.includes(55), 'the program is built with Peak off and the 55s in the plates', S && { peak: S.settings.includePeak, plates: S.settings.plates, toasts: p.toasts });
});
test('A16-C2P4-map: Today and the check-in: no deload card unless one is suggested outside a light week, the cardio total counts a Monday, one red day after a green one is not two, a past session dated today, a red check-in in an easy week runs as planned, an older Undo keeps the older log', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  expect(!p.$('[data-action="deload-now"]'), 'no deload card when none is suggested');
  await start(p, 'green');
  await p.click('[data-action="finish-lifting"]'); if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]');
  await p.click('[data-action="post-diff"][data-v="2"]'); await p.click('[data-action="post-next"]');
  await p.click('#tabbar [data-view="settings"]'); await p.change('#extra-cardio', '25'); await p.click('[data-action="extra-cardio"]'); await p.click('#tabbar [data-view="today"]');
  const week = txtOf(p.$('#main'));
  expect(new Date(w.now).getDay() === 1 && /Cardio you logged\s*25 min/.test(week), 'a ride logged by hand on a Monday counts in this week\'s total', week.slice(week.indexOf('Cardio you logged'), week.indexOf('Cardio you logged') + 50));
  await start(p, 'red');
  expect(cur(w).mode === 'light' && !w.stored().program.lightRestOfWeek, 'one red check-in after a green session is the first red of the week: the rest of the week is not made light', w.stored().program.lightRestOfWeek);
  await p.click('[data-action="abandon"]'); await p.click('[data-action="abandon-confirm"]');
  await p.click('[data-action="backfill-open"]'); await p.change('#bf-date', iso(w.now)); await p.click('[data-action="backfill-start"]');
  expect(!!cur(w) && cur(w).backfill && cur(w).date === iso(w.now), 'a past session may be dated today, the newest date allowed', { toasts: p.toasts, cur: cur(w) && cur(w).date });
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, null, null, (st) => { E.startActiveRest(st, 1); st.program.pendingDeload = true; });
  const q = await w2.tab('A').open();
  expect(!q.$('[data-action="deload-now"]'), 'an easy week shows no deload card, even with one suggested');
  await start(q, 'red');
  expect(cur(w2).isRest && cur(w2).mode === 'full', 'a red check-in in an easy week runs the session as planned', { mode: cur(w2).mode });
  const w3 = new World(); seed(w3, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, null, { log: ['Older 1', 'Older 2', 'Older 3'].map(msg => ({ date: '2026-11-10', msg })) });
  const T = w3.tab('A'); await skipDay(await T.open());
  const raw = JSON.parse(w3.raw()), sn = JSON.parse(raw.undo.snap); delete sn.logHead; raw.undo.snap = JSON.stringify(sn); w3.local.set(KEY, JSON.stringify(raw)); // as an older build saved it
  T.reload(); await w3.settle(); await T.page.click('[data-action="undo"]');
  const L = w3.stored().log.map(x => x.msg);
  expect(L.join('|') === 'Older 1|Older 2|Older 3' && w3.stored().program.dayIdx === 0, 'Undo of a skip saved without the log\'s top line takes off only the skip\'s own line', L);
});
test('A16-C2P4-map: the session: the rest after an exercise\'s last set names the next one with sets left, a weight typed after a rest went stale over a reload is saved, Undo delete keeps carried weights following their set, Cut the remaining sets counts them for Restore, and Restore, a delete and its Undo never cut (C2P4-01)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'); let p = await A.open(); await start(p, 'green');
  const ex = (i) => cur(w).exercises[i], wi = workIdx(ex(0));
  for (const si of [0, 1]) await logSet(p, 2, si, { w: 80, r: 10 });
  expect(w.stored().timer && w.stored().timer.label === ex(3).name, 'the rest after the leg curls\' last set names the exercise after them, not the squat above', w.stored().timer);
  await logSet(p, 0, wi[0], { rpe: 8 });
  w.now += 2 * 3600e3; A.reload(); await w.settle(); p = A.page;
  await p.change(`#w-0-${wi[1]}`, '250');
  expect(ex(0).sets[wi[1]].actualW === 250 && !w.stored().timer, 'back more than an hour after the rest ended: that rest is gone, and a weight typed then is saved', { w: ex(0).sets[wi[1]].actualW, timer: w.stored().timer });
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const q = await w2.tab('A').open(); await start(q, 'green');
  const e2 = () => cur(w2).exercises[0], wj = workIdx(e2());
  await q.change(`#w-0-${wj[0]}`, '260');
  await q.click(`[data-action="del-set"][data-ei="0"][data-si="${wj[0] - 1}"]`); await w2.advance(1000);
  await q.click('[data-action="undo-del"][data-ei="0"]');
  await q.change(`#w-0-${wj[0]}`, '265');
  expect(wj.every(si => e2().sets[si].actualW === 265), 'after Undo delete of the warm-up above them, the later work sets still follow the first one\'s weight', e2().sets.map(x => x.actualW));
  const w3 = new World(); seed(w3, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const r = await w3.tab('A').open(); await start(r, 'green');
  const e3 = () => cur(w3).exercises[0], wk = workIdx(e3()), reps = e3().sets[wk[0]].reps;
  await logSet(r, 0, wk[0], {}); await r.change(`#r-0-${wk[0]}`, String(reps - 1)); // short and unrated: a miss, read on a field edit, which never cuts
  await r.click('#tabbar [data-view="program"]'); await r.click('#tabbar [data-view="today"]');
  await r.click('#main [data-action="cut-sets"][data-ei="0"]');
  const rb = r.$('#main [data-action="restore-sets"][data-ei="0"]');
  expect(e3().cut === 2 && !!rb && /^Restore 2 cut sets/.test(txtOf(rb)), 'Cut the remaining sets counts the two it cut, and Restore offers them', { cut: e3().cut, btn: txtOf(rb) });
  await w3.advance(1000); await r.click('#main [data-action="restore-sets"][data-ei="0"]');
  expect(workIdx(e3()).length === 3 && !e3().cut, 'Restore brings both back at once: a stop still waiting for the next tick does not cut them again on the same tap (C2P4-01)', { work: workIdx(e3()).length, cut: e3().cut });
  const w4 = new World(); seed(w4, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const t4 = await w4.tab('A').open(); await start(t4, 'green');
  const e4 = () => cur(w4).exercises[0], wl = workIdx(e4());
  await logSet(t4, 0, wl[0], {}); await t4.change(`#r-0-${wl[0]}`, String(reps - 1));
  await t4.click(`[data-action="del-set"][data-ei="0"][data-si="${wl[2]}"]`);
  expect(workIdx(e4()).length === 2 && !e4().cut, 'with that miss waiting for the next tick, deleting one set removes that set only (C2P4-01)', { work: workIdx(e4()).length, cut: e4().cut, note: e4().adjNote });
  await w4.advance(1000); await t4.click('[data-action="undo-del"][data-ei="0"]');
  expect(workIdx(e4()).length === 3 && !e4().cut, 'and Undo delete brings it back with nothing cut', { work: workIdx(e4()).length, cut: e4().cut });
});
test('A16-R2-02: an untick never cuts: a stop left waiting by a field edit stays waiting, and a stop that fired lets its sets back when its set is unticked', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const e = () => cur(w).exercises[0], wk = workIdx(e());
  await logSet(p, 0, wk[0], { rpe: 8 }); await w.advance(1000); await logSet(p, 0, wk[1], { rpe: 8 }); await w.advance(1000);
  await p.change(`#r-0-${wk[0]}`, '0'); await w.advance(1000); // set 1 was a miss after all: the stop is now waiting for the next tick or rating
  await p.click(doneBtn(0, wk[1]));
  expect(workIdx(e()).length === 3 && !e().cut && !e().autoStopped && !e().sets[wk[1]].done, 'unticking set 2 leaves all three work sets, set 2 among them, and nothing cut', { work: workIdx(e()).length, cut: e().cut, note: e().adjNote });
  await w.advance(1000); await logSet(p, 0, wk[1], { rpe: 8 });
  expect(workIdx(e()).length === 2 && e().cut === 1 && e().autoStopped && p.toasts.filter(t => /remaining sets cut/.test(String(t))).length === 1, 'ticking it again is the set you log: the waiting stop cuts the last set, once (C2P4-D01)', { work: workIdx(e()).length, cut: e().cut, toasts: p.toasts.slice(-3) });
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const q = await w2.tab('A').open(); await start(q, 'green');
  const e2 = () => cur(w2).exercises[0], wj = workIdx(e2());
  await logSet(q, 0, wj[0], { r: 0 });
  expect(workIdx(e2()).length === 1 && e2().autoCut === 2, 'a first set ticked at 0 reps fires the stop and cuts the other two', { work: workIdx(e2()).length, autoCut: e2().autoCut });
  await w2.advance(1000); await q.click(doneBtn(0, wj[0]));
  expect(workIdx(e2()).length === 3 && !e2().cut && !e2().autoCut && !e2().autoStopped, 'unticking that set brings both cut sets back: the reading they were cut on is gone', { work: workIdx(e2()).length, cut: e2().cut, autoCut: e2().autoCut });
});
test('A16-R2-01: Program\'s macro card, folded, names an easy week as the header does, and a training week as before', async () => {
  for (const [prog, want] of [[{ blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4, special: { type: 'rest', weeksLeft: 1, macroEnd: true } }, 'Now: Easy week · 1 wk left'], [{ blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, special: { type: 'rest', weeksLeft: 2 }, volumeDial: 1 }, 'Now: Easy week · 2 wk left · dial +1'], [{ blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, 'Now: Week 2 of 4']]) {
    const w = new World(); seed(w, prog);
    const p = await w.tab('A').open(); await p.click('#tabbar [data-view="program"]');
    const sum = p.$('#main [data-fold="prog-macro"] .fold-sum');
    expect(!!sum && txtOf(sum) === want, `the summary reads "${want}"`, sum && txtOf(sum));
  }
});
test('A16-C2P4-map: Settings: turning the backup offer off drops the one waiting, and a main rest changed mid-session applies as typed in Build and a minute longer in a heavier block', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, { backupOffer: true }, { backupOffer: true });
  const p = await w.tab('A').open();
  await p.click('#tabbar [data-view="settings"]');
  const flip = async (on) => { const cb = p.$('[data-setting="backupOffer"]'); cb.checked = on; p.fire(cb, 'change', {}); await w.settle(); };
  await flip(false);
  expect(w.stored().settings.backupOffer === false && w.stored().backupOffer === false, 'off: the setting and the offer waiting on Today both go', { set: w.stored().settings.backupOffer, offer: w.stored().backupOffer });
  await flip(true);
  expect(w.stored().settings.backupOffer === true && w.stored().backupOffer === false, 'on again: offered after the next session, not brought back now');
  for (const [blockIdx, add, colour] of [[0, 0, 'green'], [1, 60, 'green'], [1, 0, 'red']]) { // a light session's sets are not heavy: no +60 s (audit 19, C1P1-D02)
    const v = new World(); seed(v, { blockIdx, week: 1, dayIdx: 0, macroPos: blockIdx * 2 });
    const q = await v.tab('A').open(); await start(q, colour);
    await q.click('#tabbar [data-view="settings"]'); await q.change('#set-r1', '200');
    const S = v.stored();
    expect(S.settings.restPrimary === 200 && S.current.exercises[0].rest === 200 + add, `block ${blockIdx}, ${colour} day: the open session's main lift now rests ${200 + add} s`, S.current.exercises.map(e => e.rest));
  }
});
// A17-C1P5-01: weights typed in before lifting are left alone by the correction, but the note said the next sets went
// down when they did not. It now gives the weight the correction aims at and says yours stay as typed.
// A17-C1P5-02: the note named "next sets" after the stop had cut them all, gave the floor as the reason for a miss, and
// called a cut you made yourself the fatigue stop's.
test('A17-C1P5-01/02: the note under an exercise says what is so: typed weights kept, the stop reason, a cut of your own', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const e = () => cur(w).exercises[0], wi = workIdx(e()), plan = e().sets[wi[0]].w;
  await logSet(p, 0, wi[0], { w: plan + 5, rpe: 10 });
  expect(e().sets.filter(x => x.kind === 'work' && !x.done).every(x => x.actualW === plan + 5) && !/next sets (down|up) to/.test(e().adjNote || '') && /keep the weight you typed/.test(e().adjNote || ''), 'typed sets stay as typed, and the note says so instead of a drop that is not made', e().adjNote);
  // Sets that follow the correction, still 2+ over after it: the stop names that reason.
  const w3 = new World(); seed(w3, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const r3 = await w3.tab('C').open(); await start(r3, 'green'); await w3.advance(1000);
  const e3 = () => cur(w3).exercises[0];
  await logSet(r3, 0, wi[0], { rpe: 10 }); await w3.advance(200000); await logSet(r3, 0, wi[1], { rpe: 10 });
  expect(e3().autoStopped && e3().autoCut === 1 && /^Estimate ~\d+\. Fatigue stop: the last set was RPE 10 against an aim of [\d.]+, so the last set is cut\. Restore below/.test(e3().adjNote || '') && !/next sets/.test(e3().adjNote) && r3.toasted(/fatigue stop, remaining sets cut/), 'a second set still far over: the last set is cut, and the note gives the reason', { note: e3().adjNote, cut: e3().autoCut, toasts: r3.toasts });
  // A miss on set 1: the reason is the miss, and nothing speaks of next sets.
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const q = await w2.tab('B').open(); await start(q, 'green'); await w2.advance(1000);
  const e2 = () => cur(w2).exercises[0];
  await logSet(q, 0, wi[0], { r: e2().sets[wi[0]].reps - 2 });
  expect(/Fatigue stop: reps were missed, so the last 2 sets are cut\./.test(e2().adjNote || '') && !/next sets|floor/i.test(e2().adjNote || ''), 'a miss: the note names the miss', e2().adjNote);
  expect((q.$('#main .ex[data-ei="0"] .ex-note.adj') || {}).textContent === e2().adjNote, 'the screen shows that note');
  // Restore, cut by hand, then a rating changed: the cut is yours, not the stop's.
  await q.click('#main [data-action="restore-sets"][data-ei="0"]');
  await q.click('#main [data-action="cut-sets"][data-ei="0"]');
  expect(e2().adjNote === '2 sets cut by you.', '"Cut the remaining sets": cut by you', e2().adjNote);
  await q.click(`#main [data-action="rpe"][data-ei="0"][data-si="${wi[0]}"]`); await q.click('#overlay [data-action="rpe-pick"][data-v="9"]');
  expect(/2 sets cut by you\.$/.test(e2().adjNote || '') && !/fatigue stop/i.test(e2().adjNote || ''), 'a rating changed after that: still yours', e2().adjNote);
});
test('A17-C1P5-03: with warm-ups off, the warm-up ramp leads to the weight on the first work set, typed or corrected', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, { warmupSets: false });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const e = () => cur(w).exercises[0], wi = workIdx(e()), plan = e().sets[wi[0]].w;
  const ramp = () => Array.from(p.$$('#main .ex[data-ei="0"] details.warm .num')).map(n => n.textContent);
  const top = (r) => Number(String(r[r.length - 1]).split(' ')[0]);
  const r0 = ramp();
  await p.change(`#w-0-${wi[0]}`, String(plan + 40));
  const r1 = ramp(), want = E.warmups(plan + 40, 45, 5, e().role, w.stored().settings.plates).map(x => `${x.w} × ${x.reps}`);
  expect(r0.length > 1 && JSON.stringify(r1) === JSON.stringify(want) && top(r1) > top(r0), 'the ramp is rebuilt for the typed weight', { r0, r1, want });
});
test("A17-C1P6-01: an undismissed week review keeps its own lines and only the newest session's max lines, not every session's since", async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 3, macroPos: 0 });
  const p = await w.tab('A').open();
  const easyDay = async () => { await start(p, 'green'); for (const [ei, e] of cur(w).exercises.entries()) if (e.lift) for (const si of workIdx(e)) await logSet(p, ei, si, { rpe: 5 }); await finish(p, 2); await w.advance(864e5); };
  await easyDay();
  const rev = w.stored().lastReport, own = rev.lines.filter(l => !/all under RPE 6\.5/.test(l));
  expect(rev.title === 'Week 1 review' && own.length >= 3, 'the fixture: a week 1 review', rev);
  const d3 = w.stored().sessions.slice(-1)[0].calibLines || [];
  expect(d3.length && JSON.stringify(rev.lines.slice(0, d3.length)) === JSON.stringify(d3), 'the review leads with the max lines of the session that ended the week', { d3, lines: rev.lines });
  await easyDay(); // Squat day: squat and bench sets all under RPE 6.5
  const day0 = w.stored().sessions.slice(-1)[0].calibLines || [];
  expect(day0.some(l => /^Squat: all under/.test(l)), 'the fixture: the squat day leaves a squat line', day0);
  await easyDay(); // Bench day: no squat
  const r = w.stored().lastReport, today = w.stored().sessions.slice(-1)[0].calibLines || [];
  expect(r.title === 'Week 1 review' && own.every(l => r.lines.includes(l)), "the review's own lines stay", r.lines);
  expect(!r.lines.some(l => /^Squat: all under/.test(l)) && r.lines.filter(l => /^Bench: .*under RPE 6.5/.test(l)).length === 1 && JSON.stringify(r.lines.slice(0, today.length)) === JSON.stringify(today), "only the newest session's max lines, first; the squat day's are gone", r.lines);
  await start(p, 'green'); await finish(p, 2); // nothing lifted: no max lines today
  const r2 = w.stored().lastReport;
  expect(r2 && r2.title === 'Week 1 review' && JSON.stringify(r2.lines) === JSON.stringify(own), "a session with no max lines leaves the review's own lines only", r2);
});
test('A17-C1P6-02: the report on Today marks in amber what eased off for fatigue and in green what was earned', async () => {
  const lines = ['Fatigue is stacking up (two red check-ins this week). Take the deload week now.', 'Squat: flagged (missed reps on 1 set); next week is the deload.', 'Volume dial -1 from the next block, until a clean Build block earns it back.', 'Volume is at its floor, so the Training Max drops to 87.5% of 1RM.', 'Bench: already at the fewest sets (session crushed you).', 'Deadlift did not move for two macros (400 to 401): its Build runs start one set higher.', 'A clean block: the Training Max comes back up to 90% of 1RM.', 'Volume dial back up to -1: a clean block earns a set back per barbell exercise.', 'Squat: holding (main sets on target).'];
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, { lastReport: { title: 'Week 1 review', lines } });
  const p = await w.tab('A').open();
  if (p.$('[data-action="report-all"]')) await p.click('[data-action="report-all"]');
  const cls = Array.from(p.$$('[data-fold="today-report"] .callout')).map(c => (c.className.includes('warn') ? 'warn' : c.className.includes('good') ? 'good' : ''));
  expect(JSON.stringify(cls) === JSON.stringify(['warn', 'warn', 'warn', 'warn', 'warn', 'warn', 'good', 'good', '']), 'each line has its colour', cls);
});
test('A17-C1P7-01: the second week of a two-week easy break does not show the first week\'s days as done', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0, mesoCount: 3, special: { type: 'rest', weeksLeft: 2, resumeDayIdx: 0, macroEnd: true } });
  const p = await w.tab('A').open();
  const dots = () => Array.from(p.$$('.week-dots .pill')).map(x => x.getAttribute('aria-label').replace(/^.*: /, ''));
  for (let i = 0; i < 4; i++) { await skipDay(p); await w.advance(864e5); }
  expect(/1 wk left/.test(p.$('#pos').textContent), 'the second easy week', p.$('#pos').textContent);
  expect(JSON.stringify(dots()) === JSON.stringify(['next', 'to come', 'to come', 'to come']), 'a fresh week: day 1 next, nothing done', dots());
  await skipDay(p); await w.advance(864e5);
  expect(JSON.stringify(dots()) === JSON.stringify(['skipped', 'next', 'to come', 'to come']), 'only this week\'s skip', dots());
});
test('A17-C1P7-D01: the report of a session finished today sits above the next plan; from the next day it sits below', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 3, macroPos: 0 });
  let p = await w.tab('A').open();
  await start(p, 'green'); for (const [ei, e] of cur(w).exercises.entries()) for (const si of workIdx(e)) await logSet(p, ei, si, { rpe: 8, w: e.sets[si].w == null ? 50 : undefined }); await finish(p, 2);
  const order = () => Array.from(p.$$('#main > section')).map(e => e.getAttribute('data-fold')).filter(x => x === 'today-report' || x === 'today-plan');
  expect(w.stored().lastReport && JSON.stringify(order()) === JSON.stringify(['today-report', 'today-plan']), 'just earned: the report first', order());
  await w.advance(864e5); p.tab.reload(); await w.settle(); p = p.tab.page;
  expect(JSON.stringify(order()) === JSON.stringify(['today-plan', 'today-report']), 'the next day: the plan first', order());
});
test('A17-C1P7-D02: This week shows the check-ins\' average readiness as the review reads it, and says when it counts toward a deload', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  const row = () => { const c = p.$('[data-fold="today-week"]'); return c ? c.textContent.replace(/\s+/g, ' ') : ''; };
  expect(!/Readiness/.test(row()), 'no check-in yet: no row', row());
  await start(p, 'green'); await finish(p, 2); await w.advance(864e5);
  expect(/Readiness\s*1 check-in, average\s*100(?!\d)/.test(row()) && !/for a deload/.test(row()), 'one green check-in', row());
  await start(p, 'red'); await finish(p, 2); await w.advance(864e5);
  await start(p, 'red'); await finish(p, 2); await w.advance(864e5);
  expect(/3 check-ins, average\s*33(?!\d)/.test(row()) && /Under 48: this week's review asks for a deload\./.test(row()), 'three check-ins under 48 in week 2: the review will ask for a deload', row());
  const pill = p.$('[data-fold="today-week"] .pill.red'); expect(pill && pill.textContent === '33', 'red pill', pill && pill.textContent);
});
test('A17-C1P8-01: Program\'s week plan shows the days still to come as Today will offer them (light, trimmed)', async () => {
  for (const [name, prog, sets] of [['plain', {}, null], ['pushOn', { pushOn: true }, null], ['lightRest', { lightRestOfWeek: true, dayIdx: 2 }, 2]]) {
    const w = new World(); seed(w, Object.assign({ blockIdx: 0, week: 2, dayIdx: 1, macroPos: 0 }, prog));
    const p = await w.tab('A').open();
    const st = w.stored(), P = st.program, mode = P.lightRestOfWeek ? 'light' : P.pushOn ? 'trim' : 'full';
    await p.click('#tabbar [data-view="program"]');
    const days = Array.from(p.$$('[data-fold="prog-week"] details'));
    for (let d = 0; d < 4; d++) {
      const s2 = clone(st); s2.program.dayIdx = d; const plan = E.buildSession(s2, d >= P.dayIdx ? mode : 'full'), e = plan.exercises[0], f = e.sets.find(x => x.kind === 'work');
      const row = days[d] && days[d].querySelector('tr'), cells = row ? Array.from(row.querySelectorAll('td')).map(c => c.textContent) : [];
      expect(cells[1] === `${e.sets.filter(x => x.kind === 'work' || x.kind === 'backoff').length}×${f.reps}${e.sets.some(x => x.plus > 0) ? '+' : ''}` && cells[2] === String(f.w), `${name} day ${d}: the plan matches buildSession(${d >= P.dayIdx ? mode : 'full'})`, cells);
    }
    if (sets) { const c = Array.from(days[P.dayIdx].querySelector('tr').querySelectorAll('td')).map(x => x.textContent); expect(c[1].startsWith(sets + '×'), `${name}: the light day shows ${sets} sets`, c); }
  }
});
test('A17-C1P8-02: with Peak unticked during the Peak block, the timeline still shows it and marks the week', async () => {
  const w = new World(); seed(w, { blockIdx: 2, week: 2, dayIdx: 1, macroPos: 4 }, { includePeak: false });
  const p = await w.tab('A').open(); await p.click('#tabbar [data-view="program"]');
  const now = Array.from(p.$$('.timeline .w.now')).map(x => x.getAttribute('title'));
  expect(now.length === 1 && /^Peak/.test(now[0]), 'the Peak week is marked now', now);
  expect(/Peak \+ test/.test(p.$('[data-fold="prog-macro"]').textContent), 'and the legend names it');
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 2, dayIdx: 1, macroPos: 0 }, { includePeak: false });
  const p2 = await w2.tab('A').open(); await p2.click('#tabbar [data-view="program"]');
  expect(!Array.from(p2.$$('.timeline .w')).some(x => /^Peak/.test(x.getAttribute('title'))) && !/Peak \+ test/.test(p2.$('[data-fold="prog-macro"]').textContent), 'Peak off and not in it: no Peak cells or legend');
});
function trendWeeks(st, calib) { // a hard squat session last week, only an easy squat triple (RPE 5) this week
  const wk0 = (() => { const d = new Date(T0); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); })();
  const mk = (id, ts, w, rpe, cb) => Object.assign({ id, ts, date: iso(ts), dayId: 'A', dayName: 'Squat day', blockName: 'Build', blockIdx: 0, mesoCount: 0, dayIdx: 0, week: 1, mode: 'full', post: { difficulty: 2 }, exercises: [{ ex: 'comp_squat', lift: 'squat', name: 'Competition Squat', role: 'primary', load: 'bar', slotKey: 'squat_primary', sets: [1, 2, 3].map(() => ({ kind: 'work', w, reps: 3, rpe, done: true })) }] }, cb ? { calib: cb } : {});
  st.sessions.push(mk('s_t1', wk0 - 2 * 864e5, 320, 8, calib ? { squat: [350, 355], bench: [255, 255], deadlift: [425, 425] } : null), mk('s_t2', wk0 + 3600e3, 185, 5, calib ? { squat: [365, 365], bench: [255, 255], deadlift: [425, 425] } : null));
}
test('A17-C1P8-03: a week with only easy sets (under RPE 6.5) gets no weekly average: the trend does not plunge in a test week', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, {}, {}, (st) => trendWeeks(st)); const p = await w.tab('A').open();
  await p.click('#tabbar [data-view="history"]');
  const head = txtOf(p.$('[data-fold="hist-trend"] .stack'));
  expect(/Last week ~\d+/.test(head) && !/This week/.test(head), 'the squat line ends at last week\'s hard session, not at this week\'s easy triple', head);
  const m = /Last week ~(\d+)/.exec(head); expect(m && Number(m[1]) > 340, 'the average is the hard week\'s', head);
});
test('A17-C1P8-D01: the 1RM chart line follows the max over time (steps), from what each session recorded; a flat line without a record', async () => {
  const runs = [];
  for (const calib of [true, false]) {
    const segs = []; let seg = null; const keep = { setLineDash: CTX2D.setLineDash, lineTo: CTX2D.lineTo, stroke: CTX2D.stroke };
    CTX2D.setLineDash = (a) => { seg = a && a[0] === 4 ? { n: 0 } : null; if (seg) segs.push(seg); }; CTX2D.lineTo = () => { if (seg) seg.n++; }; CTX2D.stroke = () => { seg = null; };
    try {
      const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, {}, {}, (st) => trendWeeks(st, calib)); const p = await w.tab('A').open();
      await p.click('#tabbar [data-view="history"]');
    } finally { Object.assign(CTX2D, keep); }
    runs.push(segs.map(s => s.n));
  }
  expect(runs[0].length && runs[0][0] === 7, 'with records: the squat line steps (350 -> 355 -> 365) and runs on to the last session at today\'s 365: 7 segments', runs[0]);
  expect(runs[1].length && runs[1].every(n => n === 1), 'without records: one flat line at the 1RM', runs[1]);
});
test('A17-C1P8-D02: the readiness chart draws each check-in as a dot and each program week\'s average, the number its review read, as the line (C1P8-03)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open();
  // Monday to Thursday finish week 2; Friday opens week 3 in the same calendar week
  for (const c of ['green', 'red', 'green', 'green', 'green']) { await start(p, c); await finish(p, 2); await w.advance(864e5); }
  const ss = w.stored().sessions.filter(s => !s.skipped);
  expect(ss.length === 5 && ss.slice(0, 4).every(s => s.week === 2) && ss[4].week === 3 && new Set(ss.map(s => { const d = new Date(s.ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); })).size === 1, 'five check-ins in one calendar week: four of week 2, one of week 3', ss.map(s => [s.week, s.date]));
  const strokes = []; let n = 0, first = null; const keep = { beginPath: CTX2D.beginPath, moveTo: CTX2D.moveTo, lineTo: CTX2D.lineTo, stroke: CTX2D.stroke };
  CTX2D.beginPath = () => { n = 0; first = null; }; CTX2D.moveTo = (x, y) => { first = y; }; CTX2D.lineTo = () => { n++; }; CTX2D.stroke = () => { strokes.push([n, first]); };
  try { await p.click('#tabbar [data-view="history"]'); } finally { Object.assign(CTX2D, keep); }
  const last = strokes[strokes.length - 1], avg = ss.slice(0, 4).reduce((a, s) => a + s.readiness.score, 0) / 4;
  expect(last[0] === 1, 'the readiness line joins the two program weeks\' averages (the last line drawn), not one calendar week\'s', strokes.slice(-3));
  expect(Math.abs((1 - (last[1] - 10) / 108) * 100 - avg) < 0.01, 'and starts at the average of week 2\'s four check-ins, the number its review read', { y: last[1], avg });
  const leg = txtOf(p.$('[data-fold="hist-ready"]'));
  expect(/weekly average/.test(leg) && /sessions/.test(leg), 'the readiness card has the legend', leg);
});
// ---------- Audit 17, package 10: gaps the mutation probes found in the check-in, session and review paths ----------
async function checkinAns(p, sore, sleep, energy, mot) { // answers by value: soreness 1-4, the other three 1-5
  await p.click('[data-action="checkin"]');
  for (const g of ['legs', 'push', 'hinge']) { const b = p.$(`[data-action="ci"][data-k="g:${g}"][data-v="${sore}"]`); if (b) await p.click(b); }
  for (const [k, v] of [['sleep', sleep], ['energy', energy], ['motivation', mot]]) await p.click(`[data-action="ci"][data-k="${k}"][data-v="${v}"]`);
  await p.click('[data-action="ci-submit"]');
}
const pastSess = (id, ts, week, dayIdx, extra) => Object.assign({ id, ts, date: iso(ts), dayId: E.DAYS[dayIdx].id, dayName: E.DAYS[dayIdx].name, blockName: 'Build', blockIdx: 0, mesoCount: 0, dayIdx, week, mode: 'light', readiness: { score: 20, color: 'red' }, soreness: { legs: 1, push: 1, hinge: 1 }, post: { difficulty: 2 }, exercises: [] }, extra || {});
test('A17-C1P10-01: the two-red rule counts this week\'s red check-ins after the last fatigue reset, on days 1 to 3; a second red on day 4 leaves the deload to the review', async () => {
  const redStart = async (prog, sessions) => { const w = new World(); seed(w, Object.assign({ blockIdx: 0, week: 2, macroPos: 0 }, prog), null, { sessions }); const p = await w.tab('A').open(); await start(p, 'red'); return { w, p }; };
  let r = await redStart({ dayIdx: 0 }, [pastSess('s_w1', T0 - 3 * 864e5, 1, 3)]);
  expect(!r.w.stored().program.lightRestOfWeek && r.w.stored().current.mode === 'light', 'a red last week and one today: not two this week', r.w.stored().program);
  r = await redStart({ dayIdx: 1 }, [pastSess('s_d0', T0 - 864e5, 2, 0)]);
  expect(r.w.stored().program.lightRestOfWeek === true, 'the control: two reds this week make the rest light (the red day itself is chosen light, not forced)', r.w.stored().program);
  r = await redStart({ dayIdx: 1, chronicSince: T0 - 3600e3 }, [pastSess('s_d0', T0 - 864e5, 2, 0)]);
  expect(!r.w.stored().program.lightRestOfWeek, 'a red before the fatigue reset (an early deload) does not count', r.w.stored().program);
  r = await redStart({ dayIdx: 3 }, [pastSess('s_d0', T0 - 3 * 864e5, 2, 0)]);
  expect(!r.w.stored().program.lightRestOfWeek && !r.w.stored().log.some(l => /Second red check-in/.test(l.msg)), 'a second red on the last day: no light rest of week, nothing logged', r.w.stored().program);
  await finish(r.p, 2);
  expect(r.w.stored().program.pendingDeload === true, 'the week\'s review then suggests the deload for two reds', r.w.stored().program.pendingDeload);
  r = await redStart({ dayIdx: 2, lightRestOfWeek: true }, [pastSess('s_d0', T0 - 2 * 864e5, 2, 0), pastSess('s_d1', T0 - 864e5, 2, 1)]);
  await r.p.click('[data-action="abandon"]'); await r.p.click('[data-action="abandon-confirm"]');
  expect(r.w.stored().program.lightRestOfWeek === true && !r.w.stored().log.some(l => /Second red check-in/.test(l.msg)), 'a third red day discarded: the light week the second one set stays', r.w.stored().program);
});
test('A17-C1P10-02: a yellow check-in runs trimmed; the soreness asked at the next check-in is stored on the session before; push-on ends with its week', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  await checkinAns(p, 1, 1, 1, 3); // readiness 35: yellow
  await p.click('[data-action="start-session"]');
  expect(cur(w).readiness.color === 'yellow' && cur(w).mode === 'trim', 'yellow: trimmed', [cur(w).readiness, cur(w).mode]);
  await finish(p, 2); await w.advance(864e5);
  await checkinAns(p, 3, 5, 5, 5);
  const prev = w.stored().sessions.slice(-1)[0];
  expect(canon(prev.soreness) === canon({ legs: 3, push: 3, hinge: 3 }), 'the soreness since the last session is stored on it', prev.soreness);
  const v = new World(); seed(v, { blockIdx: 0, week: 2, dayIdx: 3, macroPos: 0, pushOn: true });
  const q = await v.tab('A').open(); await start(q, 'green');
  expect(cur(v).mode === 'trim', 'pushing on: trimmed', cur(v).mode);
  await finish(q, 2);
  expect(v.stored().program.pushOn === false && v.stored().program.week === 3, 'the week ends: push-on ends with it', v.stored().program);
});
test('A17-C1P10-03: easy sets push a full session up but not a light one; a session logged after the fact is not re-aimed', async () => {
  const eff = (x) => (x.actualW != null ? x.actualW : x.w);
  const out = {};
  for (const color of ['green', 'red']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); await start(p, color);
    const e = () => cur(w).exercises[0], wi = workIdx(e()), plan = e().sets[wi[0]].w;
    await logSet(p, 0, wi[0], { rpe: 5, r: e().sets[wi[0]].reps + 4 }); // four reps more than planned, at RPE 5
    out[color] = { mode: cur(w).mode, plan, rest: wi.slice(1).map(i => eff(e().sets[i])) };
  }
  expect(out.green.mode === 'full' && out.green.rest.every(x => x > out.green.plan), 'full: easy sets move the next ones up', out.green);
  expect(out.red.mode === 'light' && out.red.rest.length && out.red.rest.every(x => x <= out.red.plan), 'light: never above the plan', out.red);
  const t = new World(); seed(t, { blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4 });
  const tp = await t.tab('A').open(); await start(tp, 'green');
  const bi = cur(t).exercises.findIndex(x => x.lift === 'bench' && x.pctTM != null), be = () => cur(t).exercises[bi], bw = workIdx(be() || { sets: [] });
  expect(cur(t).isTest && bi >= 0 && bw.length, 'the fixture: a test week with bench work sets', cur(t).exercises.map(x => x.lift));
  if (bi >= 0 && bw.length) { await logSet(tp, bi, bw[0], { rpe: 10 }); expect(bw.slice(1).every(i => be().sets[i].actualW == null) && !be().adjNote, 'a test week runs as written: no re-aim', be()); }
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await openBackfill(p);
  const e = () => cur(w).exercises[0], wi = workIdx(e());
  expect(cur(w).backfill === true, 'the fixture: a past session open', cur(w).backfill);
  await logSet(p, 0, wi[0], { rpe: 10 });
  expect(wi.slice(1).every(i => e().sets[i].actualW == null) && !e().adjNote && !e().autoCut, 'a record: the later sets keep the plan, no note, no cut', e());
});
test('A17-C1P10-04: the note under an exercise names the next sets when only some are typed, and none once the last set is done', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const e = () => cur(w).exercises[0], wi = workIdx(e()), plan = e().sets[wi[0]].w, lastI = wi[wi.length - 1];
  await p.change(`#w-0-${lastI}`, String(plan + 5));
  await logSet(p, 0, wi[0], { rpe: 9.5 });
  expect(e().sets[lastI].manualW && /[Nn]ext sets down to \d+/.test(e().adjNote || '') && !/keep the weight/.test(e().adjNote || ''), 'one set typed, the others re-aimed: the note names the drop', e().adjNote);
  const v = new World(); seed(v, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const q = await v.tab('B').open(); await start(q, 'green'); await v.advance(1000);
  const f = () => cur(v).exercises[0], aim = f().rpeTarget;
  for (const si of workIdx(f())) { await logSet(q, 0, si, { rpe: aim + 1 }); await v.advance(200000); }
  expect(f().sets.every(x => x.done || x.kind !== 'work') && !f().autoCut && !/next sets/i.test(f().adjNote || ''), 'every set done, none cut: no "next sets"', { note: f().adjNote, cut: f().autoCut, aim });
});
test('A17-C1P10-05: a past session dated before a max reset leaves the maxes; a skipped deload day shows as skipped; a review left with no lines goes', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, calibBaseTs: T0 - 3600e3 });
  const p = await w.tab('A').open(); const before = canon(w.stored().lifts);
  await p.click('[data-action="backfill-open"]'); await p.change('#bf-date', iso(T0 - 864e5)); await p.click('[data-action="backfill-start"]');
  for (const [ei, e] of cur(w).exercises.entries()) if (e.lift) for (const si of workIdx(e)) await logSet(p, ei, si, { rpe: 10 });
  await finish(p, 2);
  const S = w.stored();
  expect(canon(S.lifts) === before && S.log.some(l => /predates your last max reset, so the maxes stay/.test(l.msg)), 'the maxes stay, and the log says why', S.log.slice(0, 4));
  const v = new World(); seed(v, { blockIdx: 0, week: 5, dayIdx: 0, macroPos: 0 });
  expect(E.positionLabel(v.stored()).isDeload, 'the fixture: a deload week');
  const q = await v.tab('A').open(); await skipDay(q);
  const dots = Array.from(q.$$('.week-dots .pill')).map(x => x.getAttribute('aria-label').replace(/^.*: /, ''));
  expect(JSON.stringify(dots) === JSON.stringify(['skipped', 'next', 'to come', 'to come']), 'the skipped deload day', dots);
  const line = 'Squat: holding (main sets on target).';
  const u = new World(); seed(u, { blockIdx: 0, week: 2, dayIdx: 1, macroPos: 0 }, null, { lastReport: { title: 'Week 1 review', lines: [line] }, sessions: [pastSess('s_a', T0 - 864e5, 2, 0, { readiness: null, calibLines: [line] })] });
  const r = await u.tab('A').open(); await start(r, 'green'); await finish(r, 2);
  expect(u.stored().lastReport === null && !r.$('[data-fold="today-report"]'), 'its only line was the last session\'s: the empty review goes', u.stored().lastReport);
});
test('A17-C1P10-06: the Training Max a review lowers at the volume floor is applied, and a clean block brings it back with its line', async () => {
  const reds = [0, 1, 2, 3].map(d => pastSess('s_r' + d, T0 - (8 - d) * 864e5, 1, d));
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 3, macroPos: 0, volumeDial: -2 }, { tmPct: 0.9, tmPctChosen: 0.9 }, { sessions: reds });
  const p = await w.tab('A').open(); await start(p, 'green'); await finish(p, 2);
  let S = w.stored();
  expect(S.settings.tmPct === 0.875 && S.lifts.squat.tm === Math.round(S.lifts.squat.oneRM * 0.875 / 2.5) * 2.5 && S.lastReport.lines.some(l => /Training Max drops to 87.5%/.test(l)), 'four reds this block at the dial floor: the TM drops to 87.5%, stored and applied', { tm: S.settings.tmPct, sq: S.lifts.squat, lines: S.lastReport.lines });
  const v = new World(); seed(v, { blockIdx: 0, week: 5, dayIdx: 3, macroPos: 0 }, { tmPct: 0.875, tmPctChosen: 0.9 });
  const q = await v.tab('A').open(); await start(q, 'green'); await finish(q, 2);
  S = v.stored();
  expect(S.settings.tmPct === 0.9 && S.lastReport.lines.some(l => /^A clean block: the Training Max comes back up to 90% of 1RM\./.test(l)), 'a clean block: back to 90%, and the report says so', { tm: S.settings.tmPct, lines: S.lastReport.lines });
});
test('A17-C1P10-07: a fatigue stop for missed reps stays while the reps are retyped to another miss, under both blur models', async () => {
  for (const model of [false, true]) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); p.blurChange = model; await start(p, 'green'); await w.advance(1000);
    const e = () => cur(w).exercises[0], wi = workIdx(e()), planned = e().sets[wi[0]].reps;
    await logSet(p, 0, wi[0], { r: planned - 2 });
    const n = e().sets.length, cut = e().autoCut;
    expect(cut >= 1, 'the fixture: the miss cut the remaining sets', cut);
    // "6" becomes "5": the field is empty for a moment (the plan's reps, no miss), then holds another miss.
    await p.type(`#r-0-${wi[0]}`, ''); await w.advance(1000); await p.type(`#r-0-${wi[0]}`, String(planned - 3)); await w.advance(1000); await p.blur(); // each value past the save pause // (model N leaves the typed value waiting in the field: still a miss)
    expect(e().autoCut === cut && e().sets.length === n && [planned - 2, planned - 3].includes(e().sets[wi[0]].actualReps), `model ${model ? 'W' : 'N'}: still a miss, so the cut sets stay cut`, { cut: e().autoCut, was: cut, n, now: e().sets.length, reps: e().sets[wi[0]].actualReps });
  }
});
test('A17-C1P10-08: This week\'s readiness average is not rounded up past the line the review reads: 49, 50, 50 is under 50', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  for (const a of [[1, 4, 2], [1, 5, 1], [1, 5, 1]]) { await checkinAns(p, 1, ...a); await p.click('[data-action="start-session"]'); await finish(p, 2); await w.advance(864e5); }
  const S = w.stored(), scores = S.sessions.map(s => s.readiness.score);
  const row = txtOf(p.$('[data-fold="today-week"]'));
  expect(JSON.stringify(scores) === '[49,50,50]', 'the fixture: check-ins of 49, 50 and 50', scores);
  expect(/3 check-ins, average\s*49(?!\d)/.test(row) && /Under 50: 1 of the 2 weeks running that ask for a deload \(under 48, this week alone does\)\./.test(row) && Array.from(p.$$('[data-fold="today-week"] .pill')).some(x => x.textContent === '49' && x.classList.contains('yellow')), 'the average reads 49 in yellow, and says it counts toward a deload, as the review will read it', row);
  const v = new World(); seed(v, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
  const q = await v.tab('A').open();
  for (let i = 0; i < 3; i++) { await checkinAns(q, 1, 1, 5, 1); await q.click('[data-action="start-session"]'); await finish(q, 2); await v.advance(864e5); }
  const row2 = txtOf(q.$('[data-fold="today-week"]'));
  expect(/3 check-ins, average\s*50(?!\d)/.test(row2) && !/for a deload/.test(row2) && Array.from(q.$$('[data-fold="today-week"] .pill')).some(x => x.textContent === '50' && x.classList.contains('green')), 'three of 50: on the line, not under it, and green', row2);
});
test('C2P1-01 (R1-01): This week says what the review will do with readiness under the line, and the review does it', async () => {
  const row = (p) => txtOf(p.$('[data-fold="today-week"]'));
  const open = async (prog) => { const w = new World(); seed(w, Object.assign({ blockIdx: 0, dayIdx: 0, macroPos: 0 }, prog)); return [w, await w.tab('A').open()]; };
  // Fewer than 3 check-ins: it says what happens if the average holds.
  { const [w, p] = await open({ week: 2 }); await start(p, 'red'); await finish(p, 2); await w.advance(864e5);
    expect(/If it holds over 3\+ check-ins, under 48: this week's review asks for a deload\./.test(row(p)), 'one red check-in in week 2', row(p)); }
  { const [w, p] = await open({ week: 1 }); await start(p, 'red'); await finish(p, 2); await w.advance(864e5);
    expect(/If it holds over 3\+ check-ins, under 50: 1 of the 2 weeks running that ask for a deload\./.test(row(p)) && !/this week alone/.test(row(p)), 'week 1 only counts toward the two weeks', row(p)); }
  { const [w, p] = await open({ week: 4 }); await start(p, 'red'); await finish(p, 2); await w.advance(864e5);
    expect(/under 50 in the block's last week: no extra deload, the deload week comes next\./.test(row(p)), 'the block\'s last week', row(p)); }
  for (const [bi, test] of [[0, false], [2, true]]) { // a logged low day in a test week (Peak, week 3) shows its average, with no hint: no review runs there
    const w = new World(); seed(w, { blockIdx: bi, week: 3, dayIdx: 1, macroPos: test ? 4 : 0 }, null, { sessions: [pastSess('s_d1', T0 - 864e5, 3, 0, test ? { blockIdx: 2, blockName: 'Peak & Test', isTest: true } : {})] }); const p = await w.tab('A').open();
    expect(/Readiness\s*1 check-in, average\s*20/.test(row(p)) && (test ? !/for a deload|no extra deload/.test(row(p)) : /for a deload/.test(row(p))), test ? 'a test week: the average, no hint' : 'week 3 of Build: the hint', row(p)); }
  // A second week under 50 (49, 50, 50 after a low week 2): the line says the review asks, and the review asks.
  { const [w, p] = await open({ week: 3, readinessLowWeeks: 1 });
    for (const a of [[1, 4, 2], [1, 5, 1], [1, 5, 1]]) { await checkinAns(p, 1, ...a); await p.click('[data-action="start-session"]'); await finish(p, 2); await w.advance(864e5); }
    expect(/Under 50 for 2 weeks running: this week's review asks for a deload\./.test(row(p)), 'the second week under 50', row(p));
    await checkinAns(p, 1, 1, 5, 1); await p.click('[data-action="start-session"]'); await finish(p, 2);
    const S = w.stored(); expect(S.program.pendingDeload === true && S.lastReport && S.lastReport.lines.some(l => /readiness has sat at 49 for 2 weeks/.test(l)), 'the review asks for the deload the line promised', S.lastReport && S.lastReport.lines); }
  // The first week at 49 (week 2): the line says one more such week asks, and this review does not ask.
  { const [w, p] = await open({ week: 2 });
    for (const a of [[1, 4, 2], [1, 5, 1], [1, 5, 1], [1, 5, 1]]) { await checkinAns(p, 1, ...a); await p.click('[data-action="start-session"]'); await finish(p, 2); await w.advance(864e5); }
    const S = w.stored(); expect(S.program.pendingDeload === false && S.program.readinessLowWeeks === 1, 'one week under 50: counted, no deload asked yet', { pd: S.program.pendingDeload, lw: S.program.readinessLowWeeks, lines: S.lastReport && S.lastReport.lines }); }
});
// A18 C1P5-01: a weight typed into an undone set carries to the later sets, except when it was the plan's own number
// typed over a weight the correction had moved: set 2 kept 255 as yours, sets 3 and 4 went back to the corrected 225.
// It now carries like any other typed weight, and a slip on a later set offers it back as carried. Under both blur models.
test('A18-C1P5-01: the plan\'s own weight typed over a corrected one carries to the later sets, on a desktop and the phone\'s way', async () => {
  for (const how of ['desktop', 'phone']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
    const ex = () => cur(w).exercises[0], wi = workIdx(ex()), plan = ex().sets[wi[1]].w;
    await logSet(p, 0, wi[0], { rpe: 10 }); await w.advance(2000);
    const t = ex().target; expect(t < plan && ex().sets[wi[2]].actualW === t, `${how}: an RPE 10 first set moves the later sets down`, { t, plan });
    if (how === 'desktop') await p.change(`#w-0-${wi[1]}`, String(plan));
    else { await p.type(`#w-0-${wi[1]}`, String(plan)); await p.trustedTap('#main [data-action="edit-sets"][data-ei="1"]', [340, 571], 600); } // the phone: another session button leaves the field first (decision 15)
    const sets = ex().sets, later = wi.slice(2);
    expect(later.length > 0 && later.every(i => sets[i].actualW === plan && sets[i].manualW && sets[i].carriedFrom === wi[1] && !sets[i].done), `${how}: ${plan} typed into set 2 carries to the later sets, as yours`, setsOf(ex()));
    expect(p.$(`#w-0-${later[0]}`).value === String(plan), `${how}: the next undone set's field shows ${plan}`, p.$(`#w-0-${later[0]}`).value);
    if (how === 'desktop') { // a slip on set 3 offers the carried weight back, and "Use" puts it back as carried
      await p.change(`#w-0-${wi[2]}`, '25');
      expect(new RegExp(`Use ${plan} lb`).test(checkFor(p) || ''), `${how}: a slip on set 3 offers ${plan}, the weight it carried`, checkFor(p));
      await p.click('#overlay [data-action="check-use"]');
      const y = ex().sets[wi[2]]; expect(y.actualW === plan && y.carriedFrom === wi[1] && p.$(`#w-0-${wi[2]}`).value === String(plan), `${how}: "Use" puts ${plan} back, still carried`, y);
    }
  }
});
// A18 C1P5-02: swapping an exercise whose ticked warm-up started the running rest left the rest bar naming the old exercise.
test('A18-C1P5-02: a swap after a warm-up started the rest names the new exercise on the rest bar', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const ei = 1, wsi = cur(w).exercises[ei].sets.findIndex(x => x.kind === 'warm'), old = cur(w).exercises[ei].name;
  await p.click(doneBtn(ei, wsi)); await w.advance(500);
  expect(w.stored().timer && w.stored().timer.label === old, 'the warm-up starts a rest naming its exercise', w.stored().timer);
  const sel = p.el(`#main select[data-action="swap"][data-ei="${ei}"]`); sel.value = sel.querySelectorAll('option')[1].value; p.fire(sel, 'change', {}); await w.settle(); await w.advance(1100);
  const now = cur(w).exercises[ei].name;
  expect(now !== old && w.stored().timer && w.stored().timer.label === now && new RegExp(now.replace(/[()]/g, '.')).test(p.$('#timer .t-sub').textContent), 'after the swap the rest bar and the stored rest name the new exercise', { now, label: w.stored().timer && w.stored().timer.label, bar: p.$('#timer .t-sub').textContent });
});
// A18 C1P6-01: in an easy week inserted mid-week, This week showed the paused week's check-ins (2, average 42) and
// never the easy week's own; an early deload showed none. Each light week now reads its own check-ins, with no hint.
test("A18-C1P6-01: an easy week or an early deload shows its own check-ins' readiness, not the paused week's", async () => {
  for (const act of ['rest', 'deload']) {
    const mk = (i, sc) => pastSess('s_r' + i, T0 - (5 - i) * 3600e3, 2, i, { mode: 'full', readiness: { score: sc, color: 'yellow' } });
    const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 2, macroPos: 0 }, null, { sessions: [mk(0, 41), mk(1, 43)] }); const p = await w.tab('A').open();
    const row = () => txtOf(p.$('#main [data-fold="today-week"]'));
    expect(/2 check-ins, average\s*42(?!\d)/.test(row()), `${act}: before, the week's two check-ins`, row());
    await p.click('#tabbar [data-view="program"]'); await p.click(`[data-action="${act}-now-confirm"]`); await p.click(`[data-action="${act}-now"]`); await p.click('#tabbar [data-view="today"]');
    expect(!/Readiness/.test(row()), `${act}: a fresh light week has no check-ins yet`, row());
    await start(p, 'green'); await finish(p, 2);
    expect(/1 check-in, average\s*100(?!\d)/.test(row()) && !/deload\./.test(row()), `${act}: its own green check-in, no hint`, row());
  }
});
// ---------- Audit 18, package 7: History and editing a logged session ----------
// The week before a week across a clock change: the trend card still says "last week" and gives the change (C1P7-01).
test('A18-C1P7-01: the trend card and the chart details find the week before across a clock change', async () => {
  const wkOf = (ts) => { const d = new Date(ts); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d.getTime(); };
  let mon = wkOf(T0); // a Monday whose week before is not 7 x 24 hours long, where the phone's zone has one; else T0's week
  for (let t = wkOf(new Date(2026, 0, 5).getTime()); t < T0 + 400 * 864e5; t = wkOf(t + 8 * 864e5)) if (t - wkOf(t - 864e5) !== 7 * 864e5) { mon = t; break; }
  const w = new World(); w.now = mon + 34 * 3600e3; // Tuesday 10:00
  const mk = (id, ts, wt) => Object.assign({ id, ts, date: iso(ts), dayId: 'A', dayName: 'Squat day', blockName: 'Build', blockIdx: 0, mesoCount: 0, dayIdx: 0, week: 1, mode: 'full', post: { difficulty: 2 }, exercises: [{ ex: 'comp_squat', lift: 'squat', name: 'Competition Squat', role: 'primary', load: 'bar', slotKey: 'squat_primary', sets: [1, 2, 3].map(() => ({ kind: 'work', w: wt, reps: 3, rpe: 8, done: true })) }] });
  seed(w, { blockIdx: 0, week: 2, dayIdx: 1, macroPos: 0 }, {}, {}, (st) => { st.sessions.push(mk('s_a', mon - 5 * 864e5 + 10 * 3600e3, 300), mk('s_b', mon + 10 * 3600e3, 310)); });
  const p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]');
  const head = txtOf(p.$('[data-fold="hist-trend"] .stack'));
  expect(/This week ~\d+, \d+ over the week before/.test(head), 'this week\'s average with its change from last week', head);
  await p.click('[data-action="chart-pick"][data-lift="squat"]'); // one tap picks the nearest dot
  if (/1 of 2/.test(txtOf(p.$('#trend-card .pt-card')))) await p.click('#trend-card [data-action="chart-step"][data-dir="1"]');
  const det = txtOf(p.$('#trend-card .pt-card'));
  expect(/2 of 2/.test(det) && /\(\+\d+ vs the week before\)/.test(det), 'the later session\'s details compare its week with the week before', det);
  w.now = mon + 7 * 864e5 + 34 * 3600e3; await p.click('#tabbar [data-view="today"]'); await p.click('#tabbar [data-view="history"]');
  expect(/Last week ~\d+, \d+ over the week before/.test(txtOf(p.$('[data-fold="hist-trend"] .stack'))), 'a week on, the same week reads "Last week"', txtOf(p.$('[data-fold="hist-trend"] .stack')));
});
// An edit re-derives an accessory's starting weight the way the session first set it: from its first weight (C1P7-02).
test('A18-C1P7-02: an edit of a light day keeps the accessory starting weight its first set gave', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open();
  await openBackfill(p, 'light');
  const ex = cur(w).exercises, ai = ex.findIndex(e => !e.lift && e.load !== 'bw' && workIdx(e).length >= 2), li = ex.findIndex(e => e.lift && workIdx(e).length);
  expect(ai >= 0 && li >= 0 && cur(w).mode === 'light', 'a light day with an accessory and a lift', { ai, li, mode: cur(w).mode });
  for (const si of workIdx(ex[li])) await logSet(p, li, si, { rpe: 7 });
  const aw = workIdx(ex[ai]); for (const [k, si] of aw.entries()) await logSet(p, ai, si, { w: 40 + 5 * k, rpe: 8 });
  await finish(p, 2);
  const st = w.stored(), name = ex[ai].ex, id = st.sessions[st.sessions.length - 1].id;
  expect(st.acc[name] && st.acc[name].weight === 40, 'the light day gives the first weight as the start', st.acc[name]);
  await p.click('#tabbar [data-view="history"]'); await openRow(p, id); await p.click(`[data-action="edit-session"][data-id="${id}"]`);
  const s0 = workIdx(cur(w).exercises[li])[0]; await p.change(`#r-${li}-${s0}`, String(cur(w).exercises[li].sets[s0].actualReps - 1)); await p.click('[data-action="edit-save"]');
  const ed = w.stored();
  expect(!ed.current && ed.acc[name].weight === 40 && !ed.lastReport.lines.some(l => /next time/.test(l)), 'an edit of the lift leaves the accessory at its first weight', { acc: ed.acc[name], lines: ed.lastReport.lines });
});
// ---------- Run ----------
// ---------- Audit 18, package 10: gaps the mutation run on app.js found ----------
// A18 C1P10-M: each test below fails on a mutant of src/app.js the suite let through: a cleared or deleted carry source, the
// kept weight's okW, the Use label after a correction, the deload-week check-in text, a half-answered check-in, the block end's
// pendingDeload, the week dots' week filter and the past-session date guard.
test('A18-C1P10-M1: clearing a weight that carried releases the later sets, and deleting that set does too', async () => {
  for (const how of ['clear', 'delete']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
    const ex = () => cur(w).exercises[0], wi = workIdx(ex()), plan = ex().sets[wi[1]].w;
    await p.change(`#w-0-${wi[1]}`, String(plan + 10)); await w.advance(500);
    const later = wi.slice(2);
    expect(later.length > 0 && later.every(i => ex().sets[i].actualW === plan + 10 && ex().sets[i].carriedFrom === wi[1]), `${how}: ${plan + 10} carries first`, setsOf(ex()));
    if (how === 'clear') await p.change(`#w-0-${wi[1]}`, '');
    else { await p.click(`#main [data-action="del-set"][data-ei="0"][data-si="${wi[1]}"]`); }
    await w.advance(500);
    const rest = how === 'clear' ? later : later.map(i => i - 1), sets = ex().sets;
    expect(rest.every(i => sets[i].actualW == null && !sets[i].manualW && sets[i].carriedFrom == null), `${how}: the later sets go back to the plan`, sets.map(x => [x.kind, x.actualW, !!x.manualW, x.carriedFrom]));
  }
});
test('A18-C1P10-M2: a weight kept on the check is not asked about again on the sets it carried to', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const ex = () => cur(w).exercises[0], wi = workIdx(ex());
  await p.change(`#w-0-${wi[1]}`, '95');
  expect(!!checkFor(p), 'a far-off weight is asked about', checkFor(p));
  await p.click('#overlay [data-action="check-keep"]'); await w.advance(500);
  expect(ex().sets[wi[2]].actualW === 95 && ex().sets[wi[2]].okW === 95, 'the kept weight carries as confirmed', ex().sets[wi[2]]);
  await p.click(doneBtn(0, wi[2])); await w.advance(300);
  expect(!checkFor(p) && ex().sets[wi[2]].done, 'ticking a set it carried to does not ask again', { sheet: checkFor(p), set: ex().sets[wi[2]] });
});
test('A18-C1P10-M3: "Use" on a slip names the weight it stores (the corrected one, not the plan\'s)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green'); await w.advance(1000);
  const ex = () => cur(w).exercises[0], wi = workIdx(ex()), plan = ex().sets[wi[2]].w;
  await logSet(p, 0, wi[0], { rpe: 10 }); await w.advance(2000);
  const t = ex().target;
  await p.change(`#w-0-${wi[2]}`, '25');
  const m = /Use (\d+(?:\.\d+)?) lb/.exec(checkFor(p) || '');
  expect(t < plan && m && Number(m[1]) === t, `the button offers ${t}, the corrected weight`, { t, plan, sheet: checkFor(p) });
  await p.click('#overlay [data-action="check-use"]'); await w.advance(500);
  const y = ex().sets[wi[2]];
  expect((y.actualW === t) && !y.manualW && p.$(`#w-0-${wi[2]}`).value !== '25', `"Use" stores ${t} back on the plan`, y);
});
test('A18-C1P10-M4: the check-in explains a deload week, asks for every answer, and a block end clears a deload suggestion', async () => {
  { const w = new World(); seed(w, { blockIdx: 0, week: 5, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await checkin(p, 'green');
    expect(/Deload week: already as light as it gets/.test(txtOf(p.$('#main'))), 'a deload week says readiness is just recorded', txtOf(p.$('#main')).slice(0, 300)); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open();
    await p.click('[data-action="checkin"]');
    for (const g of ['legs', 'push', 'hinge']) { const b = p.$(`[data-action="ci"][data-k="g:${g}"][data-v="1"]`); if (b) await p.click(b); }
    for (const k of ['sleep', 'motivation']) await p.click(`[data-action="ci"][data-k="${k}"][data-v="5"]`);
    await p.click('[data-action="ci-submit"]');
    expect(!p.$('[data-action="start-session"]') && p.toasted('Answer every question'), 'energy unanswered: no result, a toast asks', p.toasts); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 5, dayIdx: 3, macroPos: 0, pendingDeload: true }); const p = await w.tab('A').open();
    await start(p, 'green'); await finish(p, 2);
    const P = w.stored().program; expect(P.week === 1 && !P.pendingDeload, 'the block\'s end leaves no deload suggestion', { week: P.week, blockIdx: P.blockIdx, pendingDeload: P.pendingDeload }); }
});
test("A18-C1P10-M5: the week dots count only this week's sessions", async () => {
  const mk = (id, h, week, d) => pastSess(id, T0 - h * 3600e3, week, d, { mode: 'full', readiness: { score: 70, color: 'green' } });
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 2, macroPos: 0 }, null, { sessions: [mk('a', 200, 1, 0), mk('b', 180, 1, 1), mk('c', 30, 2, 0)] }); const p = await w.tab('A').open();
  const dots = [...p.$('#main .week-dots').querySelectorAll('.pill')].map(x => x.getAttribute('class'));
  expect(dots.length === 4 && /green/.test(dots[0]) && !/green/.test(dots[1]), 'Monday done this week, Tuesday not (its session was last week)', dots);
});
test('A18-C1P10-M6: a past session dated after today or before the earliest allowed day is refused, whatever the picker let through', async () => {
  for (const [d, what] of [[864e5, 'tomorrow'], [-61 * 864e5, '61 days ago']]) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open();
    await p.click('[data-action="backfill-open"]'); await p.change('#bf-date', iso(T0 + d)); await p.click('[data-action="backfill-start"]');
    expect(!cur(w) && p.toasted(/^Pick a date from /), `${what}: no session starts, a toast says which dates`, { cur: !!cur(w), toasts: p.toasts });
  }
});
// R1-01: ui.histOpen is keyed by session id; with a prototype, ids such as "constructor" and "toString" read as open.
test('History: sessions with ids named like Object.prototype keys load closed, open on tap, close again (R1-01)', async () => {
  const ids = ['constructor', 'toString'];
  const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, {}, {}, (st) => { ids.forEach((id, i) => st.sessions.push({ id, ts: T0 - (5 - i) * 864e5, date: iso(T0 - (5 - i) * 864e5), dayId: 'A', dayName: 'Squat day', blockName: 'Build', blockIdx: 0, mesoCount: 0, dayIdx: 0, week: 1, mode: 'full', exercises: [{ ex: 'comp_squat', lift: 'squat', name: 'Competition Squat', role: 'primary', load: 'bar', slotKey: 'squat_primary', sets: [{ kind: 'work', w: 300, reps: 5, done: true, actualW: 300, actualReps: 5, rpe: 8 }] }] })); });
  const p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]');
  const row = (id) => p.$(`.session-item[data-id="${id}"]`), body = (id) => row(id) && row(id).querySelector(':scope > .hist-body');
  for (const id of ids) {
    expect(!!row(id) && !row(id).open && !body(id).firstChild, `"${id}" loads closed, its body not built`);
    await openRow(p, id); expect(row(id).open && /300×5/.test(txtOf(body(id))), `"${id}" opens on tap with its sets`);
    await p.click(row(id).querySelector(':scope > summary')); expect(!row(id).open, `"${id}" closes again`);
    await p.click('#tabbar [data-view="today"]'); await p.click('#tabbar [data-view="history"]'); expect(!row(id).open, `"${id}" stays closed after a re-render`);
  }
});
// ---------- Audit 19, package 6: the session and post screens ----------
// C1P6-02: "Remove sets" was drawn before the Swap menu, which remove mode does not draw, so the same button, as "Done",
// jumped to the card's right edge (229 px at 393 px wide). It is now the footer's last control in both states.
test('A19-P6: "Remove sets" is the footer\'s last control, before and after the tap (C1P6-02)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const ei = Number(p.$('#main select[data-action="swap"]').dataset.ei), tools = () => p.$$(`#main .ex[data-ei="${ei}"] .foot-tools [data-action]`).map(b => b.dataset.action);
  expect(tools().length >= 2 && tools().slice(-1)[0] === 'edit-sets', 'with Swap drawn, Remove sets comes last', tools());
  await p.click(`#main [data-action="edit-sets"][data-ei="${ei}"]`);
  expect(tools().join() === 'edit-sets' && p.$(`#main [data-action="edit-sets"][data-ei="${ei}"]`).textContent.trim() === 'Done', 'in remove mode Done stands alone, still last', tools());
});
// A17 C1P6-D03: the post screen named each estimate without the max it is read against.
test('A19-P6: the post screen reads each lift against its max (A17 C1P6-D03)', async () => {
  const seen = new Set(); let moved = 0, held = 0;
  for (const [rpe, dr] of [[10, -3], [9.5, 0], [8, 2], [7, 2], [6.5, 2]]) {
    const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 });
    const p = await w.tab('A').open(); await start(p, 'green');
    const e = cur(w).exercises[0], si = workIdx(e)[0];
    await logSet(p, 0, si, { r: e.sets[si].reps + dr, rpe });
    if (p.$('#overlay [data-action="check-keep"]')) { await p.click('#overlay [data-action="check-keep"]'); const sh = p.sheet(); if (sh && sh.querySelector('.rpegrid')) await p.click(sh.querySelector(`[data-action="rpe-pick"][data-v="${rpe}"]`)); }
    await p.click('[data-action="finish-lifting"]'); if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]');
    const r = E.sessionEstimate(cur(w), 'squat', 365), box = p.$('#main .post-est'), pill = box && box.querySelector('.pill');
    if (!r || !box) { expect(false, `RPE ${rpe}, ${dr} reps: an estimate and its row`, { r, box: !!box }); continue; }
    const pct = Math.round((r.est / 365 - 1) * 1000) / 10, cls = pct >= 0 ? 'green' : r.est < 365 * E.TUNE.calibrate.downAt ? 'yellow' : 'plain';
    const pc = pill.getAttribute('class'); seen.add(cls);
    // A20: where saving will move the max, an arrow and the new max follow it; the arrow is the calibration's own answer, so saving stores that number.
    const mv = box.querySelector('.post-move'), to = mv ? Number(mv.textContent.replace(/[^\d.]/g, '')) : null; if (mv) moved++; else held++;
    expect(txtOf(box) === `Today's estimate against your maxSquat~${Math.round(r.est)}max 365${mv ? ` \u2192 ${to}` : ''}${pct === 0 ? 'level' : (pct > 0 ? '+' : '') + pct.toFixed(1) + '%'}${mv ? '\u2192 the max once you save this session. The rest hold.' : ''}`, `RPE ${rpe}, ${dr} reps: the estimate, the max, where saving moves it and the difference`, txtOf(box));
    expect(cls === 'plain' ? !/green|yellow/.test(pc) : pc.split(' ').includes(cls), `RPE ${rpe}, ${dr} reps: ${cls}`, pc);
    expect(!mv || mv.getAttribute('class').split(' ').includes(to > 365 ? 'up' : 'down'), `RPE ${rpe}, ${dr} reps: a rise is marked up, a drop down`, mv && mv.getAttribute('class'));
    await p.click('[data-action="post-diff"][data-v="2"]'); await p.click('[data-action="post-next"]');
    expect(!w.stored().current && w.stored().lifts.squat.oneRM === (mv ? to : 365), `RPE ${rpe}, ${dr} reps: saving stores the max the post screen showed (${mv ? to : 'unchanged'})`, w.stored().lifts.squat.oneRM);
  }
  expect(seen.has('green') && seen.has('yellow'), 'the cases cover an estimate at or over the max and one under the drop line', [...seen]);
  expect(moved > 0 && held > 0, 'the cases cover a max that saving moves and one it holds', { moved, held });
  // an easy week is not read into the maxes: the same rows, no colour, and the caption says so
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0, special: { type: 'rest' } });
  const p = await w.tab('A').open(); await start(p, 'green');
  const e = cur(w).exercises[0], si = workIdx(e)[0];
  await logSet(p, 0, si, { r: Math.max(1, e.sets[si].reps - 2), rpe: 10 });
  await p.click('[data-action="finish-lifting"]'); if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]');
  const box = p.$('#main .post-est'), pc = box && box.querySelector('.pill') ? box.querySelector('.pill').getAttribute('class') : null;
  expect(cur(w).isRest === true && !!box && /An easy week leaves your maxes alone./.test(txtOf(box)) && pc != null && !/green|yellow/.test(pc), 'an easy week: the estimate without a colour, and why', { isRest: cur(w).isRest, txt: txtOf(box), pc });
});
// C1P6-D04: the reason a session runs trimmed or light was on the check-in's result only, gone once the session starts.
test('A19-P6: the session says why it runs trimmed or light (C1P6-D04)', async () => {
  const why = (p) => p.$$('#main .callout').map(txtOf).filter(t => /^(Trimmed|Light) today/.test(t));
  const cases = [
    ['green', {}, null],
    ['yellow', {}, /^Trimmed today after a so-so check-in: loads 2\.5% down, no bonus reps or earned sets\. Same reps, same planned sets\.$/],
    ['red', {}, /^Light today after a rough check-in: fewer sets, lighter loads\. It clears fatigue better than a day off or grinding through\.$/],
    ['green', { pushOn: true }, /^Trimmed today while you push on past a deload suggestion: loads 2\.5% down/],
    ['green', { lightRestOfWeek: true }, /^Light today: the rest of this week runs light after two red check-ins\.$/],
    ['red', {}, /^Light today after a rough check-in: .* A second red check-in this week, so the rest of the week runs light too\.$/, { sessions: [pastSess('s_r1', T0 - 864e5, 2, 0)] }],
  ];
  for (const [color, prog, re, extra] of cases) {
    const w = new World(); seed(w, Object.assign({ blockIdx: 0, week: 2, dayIdx: 1, macroPos: 0 }, prog), null, extra);
    const p = await w.tab('A').open();
    if (color === 'yellow') {
      await p.click('[data-action="checkin"]');
      for (const [k, v] of [['g:legs', 3], ['sleep', 3], ['energy', 2], ['motivation', 3]]) await p.click(`[data-action="ci"][data-k="${k}"][data-v="${v}"]`);
      await p.click('[data-action="ci-submit"]'); expect(!!p.$('#main .pill.yellow'), 'the check-in reads yellow'); await p.click('[data-action="start-session"]');
    } else await start(p, color);
    const got = why(p), name = `${color}${Object.keys(prog).length ? ' with ' + Object.keys(prog).join() : ''}${extra ? ', a red session already this week' : ''} (${cur(w).mode})`;
    expect(re ? got.length === 1 && re.test(got[0]) : got.length === 0, `${name}: ${re ? 'one line with the reason' : 'no such line'}`, got);
  }
});
// C1P6-D05: what was done the last time the exercise came up, under its name.
test('A19-P6: each exercise shows what was done last time (C1P6-D05)', async () => {
  const w = new World();
  seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, null, (st) => {
    const ex0 = E.buildSession(st, 'full').exercises[0];
    const mk = (id, days, extra, rows) => pastSess(id, T0 - days * 864e5, 1, 0, Object.assign({ mode: 'full', readiness: null, exercises: [{ ex: ex0.ex, slotKey: ex0.slotKey, name: ex0.name, lift: ex0.lift, role: ex0.role, load: ex0.load,
      sets: [{ kind: 'warm', w: 45, reps: 5, done: true }].concat(rows.map(([wt, r, done]) => ({ kind: 'work', w: wt, reps: 8, actualReps: r, done: done !== false }))) }] }, extra));
    st.sessions.push(mk('s_old', 14, {}, [[240, 8], [240, 8]]), mk('s_last', 7, { mode: 'light' }, [[250, 8], [250, 7], [245, 8], [245, 8, false]]), mk('s_dl', 3, { isDeload: true }, [[150, 8]]));
  });
  const p = await w.tab('A').open(); await start(p, 'green');
  const m0 = p.$$('#main .ex[data-ei="0"] .meta').map(txtOf), m1 = p.$$('#main .ex[data-ei="1"] .meta').map(txtOf);
  expect(m0.length === 2 && /^Last time, .+ \(light\): 250 × 8, 7 · 245 × 8$/.test(m0[1]), 'the newest session that is not a deload: its ticked work sets, grouped by weight, marked light', m0);
  expect(m1.length === 1, 'an exercise never logged has no such line', m1);
  const roles = cur(w).exercises.map((e, ei) => [e.role, txtOf(p.$(`#main .ex[data-ei="${ei}"] .meta`))]);
  expect(roles.some(([r]) => r === 'primary') && roles.some(([r]) => r !== 'primary') && roles.every(([r, t]) => t.startsWith(r === 'primary' ? 'Main lift' : r === 'secondary' ? 'Second lift' : 'Accessory')), 'the line above it names each exercise by its role', roles);
});
// C1P6-D06: reps over the plan on a "+" set were taken without the session saying so.
test('A19-P6: bonus reps taken are named in the note under the exercise (C1P6-D06)', async () => {
  let tried = false;
  for (const week of [1, 2, 3, 4]) {
    const open = async () => { const w = new World(); seed(w, { blockIdx: 0, week, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green'); return { w, p }; };
    const a = await open(), si = cur(a.w).exercises[0].sets.findIndex(x => x.plus > 0); if (si < 0) continue;
    const x = cur(a.w).exercises[0].sets[si]; tried = true;
    await logSet(a.p, 0, si, { r: x.reps + x.plus, rpe: 9 });
    const note = cur(a.w).exercises[0].adjNote || '';
    expect(note.startsWith(`${x.plus} bonus rep${x.plus > 1 ? 's' : ''} taken. `) && txtOf(a.p.$('#main .ex[data-ei="0"] .ex-note.adj')) === note, `week ${week}: ${x.plus} over the plan on the + set is named`, note);
    const b = await open(); await logSet(b.p, 0, si, { rpe: 8.5 });
    const plain = cur(b.w).exercises[0].adjNote || '';
    expect(!!plain && !/bonus/.test(plain), `week ${week}: the planned reps name none`, plain);
    const c = await open(), sj = cur(c.w).exercises[0].sets.findIndex(y => y.kind === 'work' && !(y.plus > 0));
    if (sj >= 0) await logSet(c.p, 0, sj, { r: cur(c.w).exercises[0].sets[sj].reps + 1, rpe: 9 });
    const over = cur(c.w).exercises[0].adjNote || '';
    expect(sj >= 0 && !!over && !/bonus/.test(over), `week ${week}: a rep over the plan on a set that offers none is not a bonus rep`, { sj, over });
    break;
  }
  expect(tried, 'a Build week offers bonus reps on the first set');
});
// ---------- Audit 19, package 7: Today, Program, Settings and setup ----------
test('A19-P7: a deload suggestion left unanswered runs the week trimmed, as Push on does, and the card names the review\'s reasons (C1P5-D02, C1P7-D01)', async () => {
  const why = 'Fatigue is stacking up (two red check-ins this week, readiness has sat at 44 for 2 weeks). Take the deload week now.';
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, pendingDeload: true }, null, { log: [{ date: '2026-11-16', msg: 'Volume dial set to 0 by hand.' }, { date: '2026-11-15', msg: why }, { date: '2026-11-08', msg: 'Fatigue is stacking up (two crushing sessions). Take the deload week now.' }] });
  const p = await w.tab('A').open();
  const card = () => { const c = Array.from(p.$$('#main .card')).find(x => /Deload suggested/.test(x.textContent)); return c ? c.textContent.replace(/\s+/g, ' ') : ''; };
  expect(/Fatigue is stacking up: two red check-ins this week, readiness has sat at 44 for 2 weeks\./.test(card()) && !/crushing/.test(card()), 'the card gives the newest review\'s reasons', card());
  expect(/Until you choose, sessions run trimmed/.test(card()), 'and says what an unanswered card does', card());
  expect(/Trimmed/.test(p.$('.pv-time').textContent), 'Today previews the trimmed session', p.$('.pv-time').textContent);
  await p.click('[data-action="backfill-open"]');
  expect(p.$('#bf-mode').value === 'trim', 'a past session is offered as trimmed', p.$('#bf-mode').value);
  await p.click('[data-action="backfill-cancel"]');
  await checkin(p, 'green');
  expect(/Runs trimmed while a deload suggestion waits for your answer/.test(p.$('#main').textContent), 'a green check-in says why it runs trimmed', p.$('#main').textContent.slice(0, 300));
  await p.click('[data-action="start-session"]');
  expect(cur(w).mode === 'trim' && cur(w).exercises.every(e => e.sets.every(x => !(x.plus > 0))), 'the session is trimmed: no bonus reps', cur(w).mode);
  expect(/Trimmed today while a deload suggestion waits for your answer/.test(p.$('#main').textContent), 'and the session says why');
  const P = w.stored().program; expect(P.pendingDeload === true && !P.pushOn, 'the suggestion still stands, so the deload can be taken later in the week', { pd: P.pendingDeload, po: P.pushOn });
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, pendingDeload: true }); const q = await w2.tab('A').open();
  const c2 = Array.from(q.$$('#main .card')).find(x => /Deload suggested/.test(x.textContent));
  expect(c2 && /Fatigue stacked up in your weekly review \(see Program\)\./.test(c2.textContent), 'with no review line in the log the card points to Program', c2 && c2.textContent);
  await q.click('#tabbar [data-view="program"]');
  const wk = E.buildSession(Object.assign(clone(w2.stored())), 'trim').exercises[0].sets.find(x => x.kind === 'work').w;
  const cell = q.$$('[data-fold="prog-week"] details[open] tr td.num')[1];
  expect(cell && cell.textContent === String(wk), 'Program\'s week plan shows the trimmed load', { wk, cell: cell && cell.textContent });
});
test('A19-P7: the layoff card words a short gap as the rule will run it; Deload now in Peak is named an easy week (C1P7-01, C1P7-02)', async () => {
  const cardAfter = async (dayIdx, week) => { const w = new World(); seed(w, { blockIdx: 0, week, dayIdx, macroPos: 0 }); const A = w.tab('A'), p = await A.open(); await start(p, 'green'); await finish(p, 2);
    w.now += 8 * 864e5; A.reload(); await w.settle(); const c = Array.from(A.page.$$('#main .card')).find(x => /days since your last session/.test(x.textContent)); return { text: c ? c.textContent.replace(/\s+/g, ' ') : '', w, q: A.page }; };
  const mid = await cardAfter(0, 2); // one session done: day 2 of the week is next
  expect(/this week starts again 5% lighter, earned sets cleared/.test(mid.text), 'mid-week: the week starts again', mid.text);
  await mid.q.click('[data-action="layoff-ease"]');
  expect(/this week starts again 5% lighter/.test(mid.w.stored().lastReport.lines[0]), 'as the rule then reports it', mid.w.stored().lastReport.lines);
  const fresh = await cardAfter(3, 1); // the week's last session done: a new week is next
  expect(/the coming week runs 5% lighter, earned sets cleared/.test(fresh.text) && !/repeat|starts again/.test(fresh.text), 'on day 1 nothing is repeated: the coming week runs lighter', fresh.text);
  await fresh.q.click('[data-action="layoff-ease"]');
  expect(/the coming week runs 5% lighter/.test(fresh.w.stored().lastReport.lines[0]), 'as the rule then reports it', fresh.w.stored().lastReport.lines);
  const peak = { blockIdx: E.BLOCKS.findIndex(b => b.id === 'peak'), week: 1, dayIdx: 1, macroPos: E.MACRO.findIndex(m => m.block === 'peak') };
  const w = new World(); seed(w, peak); const p = await w.tab('A').open(); await p.click('#tabbar [data-view="program"]');
  await p.click('[data-action="deload-now-confirm"]'); await p.click('[data-action="deload-now"]');
  const st = w.stored();
  expect(E.positionLabel(st).isRest && st.log[0].msg === 'Easy week inserted: Peak has no deload week.' && st.undo && st.undo.label === 'Easy week inserted', 'in Peak the week, its log line and its Undo are an easy week\'s', { log: st.log[0], undo: st.undo && st.undo.label });
  const w2 = new World(); seed(w2, Object.assign({ pendingDeload: true }, peak)); const q = await w2.tab('A').open();
  expect(txtOf(q.$('[data-action="deload-now"]')) === 'Easy week now', 'and Today\'s card offers an easy week there', txtOf(q.$('[data-action="deload-now"]')));
  const w3 = new World(); seed(w3, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, pendingDeload: true }); const r = await w3.tab('A').open();
  expect(txtOf(r.$('[data-action="deload-now"]')) === 'Deload this week', 'a block with a deload week keeps "Deload this week"');
});
test('A19-P7: an accessory weight Settings will not keep is said and the field shows what was kept; each wizard max has its own example (C1P7-03, C1P7-04)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, { acc: { db_row: { weight: 40, updated: null } } });
  const p = await w.tab('A').open(); await p.click('#tabbar [data-view="settings"]');
  await p.change('#acc-db_row', '3000');
  expect(w.stored().acc.db_row.weight === 40 && p.$('#acc-db_row').value === '40' && p.toasted(/A weight from 0 to 2000 lb/), '3000 lb is refused aloud and the field goes back to 40', { v: p.$('#acc-db_row').value, toasts: p.toasts });
  await p.change('#acc-db_row', '');
  expect(w.stored().acc.db_row.weight === 40 && p.$('#acc-db_row').value === '40', 'an emptied field keeps 40 and shows it', p.$('#acc-db_row').value);
  await p.change('#acc-db_row', '45');
  expect(w.stored().acc.db_row.weight === 45 && p.$('#acc-db_row').value === '45', 'a weight in range is kept', w.stored().acc.db_row);
  const w2 = new World(), q = await w2.tab('A').open(); await q.click('[data-action="setup-next"]');
  const ph = ['squat', 'bench', 'deadlift'].map(l => q.$('#d-' + l).getAttribute('placeholder'));
  expect(new Set(ph).size === 3 && ph.every(x => /^e\.g\. \d+$/.test(x)) && Number(ph[1].slice(5)) < Number(ph[0].slice(5)) && Number(ph[0].slice(5)) < Number(ph[2].slice(5)), 'three examples, the bench\'s the smallest', ph);
});
test('A19-P7: Today\'s report leads with what changed; lines that only hold come last (C1P7-D03)', async () => {
  const lines = ['Squat 1RM held at 365.', 'Bench 1RM held at 255.', 'Squat: holding (main sets on target).', 'Bench: +1 set next week (main sets on target, session rated easy).', 'Deadlift: 9 -> 8 sets next week (session crushed you).', 'Deadlift: 3 sessions under RPE 6.5. Too easy? Raise 425 in Settings, or rate a heavier top set.', 'Accessories: holding (the required work would pass 75 minutes).'];
  const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, null, { lastReport: { title: 'Week 2 review', lines } });
  const p = await w.tab('A').open();
  const shown = () => Array.from(p.$$('[data-fold="today-report"] .callout')).map(c => c.textContent);
  expect(JSON.stringify(shown()) === JSON.stringify([lines[3], lines[4].replace('->', '→'), lines[5]]) || JSON.stringify(shown().map(x => x.slice(0, 12))) === JSON.stringify([lines[3], lines[4], lines[5]].map(x => x.slice(0, 12))), 'the three lines shown are the set earned, the set cut and the max to raise', shown());
  expect(/^Bench: \+1 set/.test(txtOf(p.$('[data-fold="today-report"] .fold-sum'))), 'the folded card\'s line is the first change', txtOf(p.$('[data-fold="today-report"] .fold-sum')));
  await p.click('[data-action="report-all"]');
  const all = shown(); expect(all.length === 7 && /^Squat 1RM held/.test(all[3]) && /holding/.test(all[all.length - 1]), 'Show all gives every line, the holds last', all);
});
// ---------- Audit 19, package 8: History's charts and rows ----------
function chartSpy(o) { const keep = {}; for (const k of Object.keys(o)) { keep[k] = CTX2D[k]; CTX2D[k] = o[k]; } return () => Object.assign(CTX2D, keep); }
const weeklySquat = (st, n, w0) => { for (let k = n; k >= 1; k--) { const ts = T0 - k * 7 * 864e5 + 3600e3, wt = w0 + 2 * (n - k); st.sessions.push({ id: 's_w' + k, ts, date: iso(ts), dayId: 'A', dayName: 'Squat day', blockName: 'Build', blockIdx: 0, mesoCount: 0, dayIdx: 0, week: 1, mode: 'full', post: { difficulty: 2 }, exercises: [{ ex: 'comp_squat', lift: 'squat', name: 'Competition Squat', role: 'primary', load: 'bar', slotKey: 'squat_primary', sets: [1, 2, 3].map(() => ({ kind: 'work', w: wt, reps: 3, rpe: 8, done: true })) }] }); } };
test('A19-P8: a session of only easy sets does not stretch a chart\'s scale and is a ring on its edge; the scale steps in multiples of 5 (C1P8-01, C1P8-02)', async () => {
  for (const easy of [true, false]) {
    const ticks = []; let rings = 0, arc = false;
    const undo = chartSpy({ fillText: (t, x) => { if (x === 4) ticks.push(Number(t)); }, beginPath: () => { arc = false; }, arc: () => { arc = true; }, fill: () => { arc = false; }, stroke: () => { if (arc) rings++; arc = false; } });
    try {
      const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, {}, {}, (st) => { trendWeeks(st); if (!easy) st.sessions.pop(); }); const p = await w.tab('A').open();
      await p.click('#tabbar [data-view="history"]');
    } finally { undo(); }
    expect(ticks.length === 5 && ticks.every(t => t % 5 === 0), `${easy ? 'with' : 'without'} the easy triple: five labels, each a multiple of 5`, ticks);
    if (easy) expect(Math.min(...ticks) > 300 && rings === 1, 'the easy triple (about 236 against a max of 365) leaves the scale at the hard sets and is drawn as one ring', { ticks, rings });
    else expect(rings === 0, 'no ring without it', rings);
  }
});
test('A19-P8: History says the year of a date that is not this year, and a session logged after the fact has no stray separator (C1P8-04, C1P8-05)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, {}, {}, (st) => { kindsOfWeek(st); const s = st.sessions[0]; s.ts = T0 - 400 * 864e5; s.date = iso(s.ts); s.backfill = true; s.durationMin = 0; st.sessions.sort((a, b) => a.ts - b.ts); });
  const p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]');
  const row = (id) => txtOf(p.$(`.session-item[data-id="${id}"] .hist-main .small`));
  expect(/, 2025 · Build wk 2/.test(row('s_k1')), 'a row of last year says 2025', row('s_k1'));
  expect(!/20\d\d/.test(row('s_k5')), 'a row of this year says the day only', row('s_k5'));
  await openRow(p, 's_k1');
  const foot = txtOf(p.$('.session-item[data-id="s_k1"] .hist-body div.small.muted'));
  expect(foot === 'logged after the fact', 'the line under a session logged after the fact starts with its text, not " · "', foot);
  await p.click('[data-action="chart-pick"][data-lift="squat"]');
  while (p.$('#trend-card [data-action="chart-step"][data-dir="-1"]') && !p.$('#trend-card [data-action="chart-step"][data-dir="-1"]').disabled) await p.click('#trend-card [data-action="chart-step"][data-dir="-1"]');
  expect(/, 2025 · Build wk 2$/.test(txtOf(p.$('#trend-card .pt-title'))), 'the chart details of that session say the year too, and no mode for a full session', txtOf(p.$('#trend-card .pt-title')));
  expect(/Week of [^:]+, 2025: average ~\d+ from 1 session\./.test(txtOf(p.$('#trend-card .pt-card'))), 'and so does its week\'s line, of one session', txtOf(p.$('#trend-card .pt-card')));
  expect(!p.$('[data-action="hist-all"]'), 'five sessions: no "Show all"');
  const v = new World(); seed(v, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, {}, {}, (st) => { kindsOfWeek(st); st.sessions.length = 1; const s = st.sessions[0]; s.ts = T0 - 400 * 864e5; s.date = iso(s.ts); });
  const q = await v.tab('A').open(); await q.click('#tabbar [data-view="history"]');
  expect(/^1 logged, latest .+, 2025$/.test(txtOf(q.$('[data-fold="hist-sessions"] .fold-sum'))), 'the folded sessions card dates its latest session with the year', txtOf(q.$('[data-fold="hist-sessions"] .fold-sum')));
  expect(/^Squat ~\d+$/.test(txtOf(q.$('#trend-card .fold-sum'))), 'the folded trend card gives the latest estimate', txtOf(q.$('#trend-card .fold-sum')));
});
test('A19-P8: deload, easy and test weeks are shaded on the charts and named in their keys, only when the log has them (C1P8-D01)', async () => {
  const count = async (mod) => { let rects = 0; const undo = chartSpy({ fillRect: () => { rects++; } }); let p;
    try { const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, {}, {}, mod); p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]'); } finally { undo(); }
    return { rects, trend: txtOf(p.$('[data-fold="hist-trend"] .chart-key')), ready: txtOf(p.$('[data-fold="hist-ready"] .chart-key')) }; };
  const a = await count(kindsOfWeek); // one training session, two deloads (one early), an easy week, a test week: all with a check-in
  expect(a.rects === 3 + 4 + 4, 'four weeks shaded on the squat chart and four on the readiness chart, over its three bands', a.rects);
  expect(/deload or easy week/.test(a.trend) && /test week/.test(a.trend) && /deload or easy week/.test(a.ready) && /test week/.test(a.ready), 'both keys name them', a);
  const b = await count((st) => { kindsOfWeek(st); st.sessions.length = 1; });
  expect(b.rects === 3 && !/deload|test week/.test(b.trend + b.ready), 'a log of training weeks only: nothing shaded, nothing in the keys', b);
});
test('A19-P8: the trend card spells out the week\'s change, compares the latest four weeks with the first four from eight weeks on, and past a year draws the weekly line without its dots (C1P8-D02, C1P8-D03, C1P8-D04)', async () => {
  const run = async (n) => { let dots = 0; const undo = chartSpy({ arc: (x, y, r) => { if (r === 3.5) dots++; } }); let p, w;
    try { w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, {}, {}, (st) => weeklySquat(st, n, 300)); p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]'); } finally { undo(); }
    return { dots, p, w }; };
  const est = (s) => E.sessionEstimate(s, 'squat', 365, { minRpe: 4, clamp: [0.5, 1.5] }).est, avg = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const a = await run(9), ests = a.w.stored().sessions.map(est), want = Math.round(avg(ests.slice(-4)) - avg(ests.slice(0, 4)));
  const gain = txtOf(a.p.$('#trend-card .trend-gain')), wk = txtOf(a.p.$('#trend-card .trend-wk'));
  expect(want > 0 && gain === `Latest 4 weeks against the first 4: Squat +${want}`, 'nine weeks: the squat\'s gain, and no other lift', { gain, want });
  expect(new RegExp(`^Last week ~${Math.round(ests[8])}, ${Math.round(ests[8] - ests[7])} over the week before$`).test(wk), 'the week\'s change in words', wk);
  expect(!/\(\+?-?\d+\)/.test(txtOf(a.p.$('#trend-card .stack'))), 'no bare "(+2)" beside the 1RM', txtOf(a.p.$('#trend-card .stack')));
  expect(a.dots === 9, 'nine weekly dots', a.dots);
  const b = await run(7); expect(!b.p.$('#trend-card .trend-gain') && b.dots === 7, 'seven weeks: no comparison yet', b.dots);
  const c = await run(60); expect(c.dots === 1, 'sixty weeks: the line, with a dot on the last week only', c.dots);
});
test('A19-P10: an open edit, reloaded, writes nothing on the way out (C1P10-04)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
  const T = w.tab('A'), p = await T.open();
  await start(p, 'green');
  for (const si of workIdx(cur(w).exercises[0])) await logSet(p, 0, si, { rpe: 8 });
  await finish(p, 2);
  if (p.$('[data-action="dismiss-report"]')) await p.click('[data-action="dismiss-report"]');
  const id = w.stored().sessions[0].id;
  await p.click('#tabbar [data-view="history"]');
  await openRow(p, id);
  await p.click(`[data-action="edit-session"][data-id="${id}"]`);
  await p.show(false); await p.show(true);
  const bytes = w.raw(), raw = JSON.parse(bytes);
  expect(raw.current && raw.current.phase === 'edit', 'an edit is open', raw.current && raw.current.phase);
  w.now += 5000; T.reload(); await w.settle(); await w.advance(1500);
  const p2 = T.page; await p2.show(false); await p2.show(true);
  const n = p2.writes.filter(x => x.k === KEY).length;
  expect(n === 0 && w.raw() === bytes, 'the reloaded window writes nothing', { writes: n, same: w.raw() === bytes, startedAt: JSON.parse(w.raw()).current.startedAt });
});
// Audit 19, package 11 (app-shell).
test('A19-P11-01: a button that redraws the screen keeps the keyboard focus, never on a control that took its place (C1P6-03)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  await p.click('[data-action="checkin"]');
  const sel = '[data-action="ci"][data-k="sleep"][data-v="2"]', b = p.el(sel); p.focusAs(b); const mark = p.focusLog.length; await p.click(b);
  const a = p.active, f = p.focusLog.slice(mark);
  expect(a !== b && a.tagName === 'BUTTON' && a.matches(sel) && a.getAttribute('aria-pressed') === 'true', 'a check-in answer: the focus is on the same answer after the redraw (it fell to the page)', { tag: a.tagName, action: a.dataset && a.dataset.action });
  expect(f.length === 1 && f[0].opts && f[0].opts.preventScroll === true, 'given without scrolling the page', f.length);
  for (const k of ['energy', 'motivation']) await p.click(`[data-action="ci"][data-k="${k}"][data-v="5"]`);
  for (const g of ['legs', 'push', 'hinge']) { const x = p.$(`[data-action="ci"][data-k="g:${g}"][data-v="1"]`); if (x) await p.click(x); }
  const sub = p.el('[data-action="ci-submit"]'); p.focusAs(sub); await p.click(sub);
  expect(p.active === p.doc.body, 'a button the redraw takes away leaves the focus on the page, as before', p.active.tagName);
  await p.click('[data-action="start-session"]'); for (const si of workIdx(cur(w).exercises[0])) await logSet(p, 0, si, { rpe: 8 }); await finish(p, 2);
  if (p.$('[data-action="dismiss-report"]')) await p.click('[data-action="dismiss-report"]');
  const id = w.stored().sessions[0].id; await p.click('#tabbar [data-view="history"]'); await openRow(p, id);
  const del = p.el(`[data-action="delete-session"][data-id="${id}"]`); p.focusAs(del); await p.click(del);
  const sure = p.$(`[data-action="delete-session"][data-id="${id}"][data-sure]`);
  expect(!!sure && p.active !== sure && w.stored().sessions.length === 1, 'Delete: the focus is not moved onto the button that confirms it', { sure: !!sure, active: p.active.tagName });
  await p.click('[data-action="delete-cancel"]'); await p.click('#tabbar [data-view="today"]');
  const sk = p.el('[data-action="skip-session"]'); p.focusAs(sk); await p.click(sk);
  expect(p.active === p.doc.body || p.active.textContent === sk.textContent, 'a button that now says something else ("tap again") is not given the focus', p.active.textContent);
});
test('A19-P11-02: removing the copy set aside saves again what a full storage refused', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); w.local.set(KEY + '.unreadable', '{"old":');
  const p = await w.tab('A').open(), ls = p.win.localStorage, setItem = ls.setItem;
  ls.setItem = () => { throw new Error('QuotaExceededError'); };
  await skipDay(p);
  const before = w.raw();
  expect(!!p.$('#save-bar') && w.stored().sessions.length === 0, 'a refused save: the bar, and nothing stored');
  ls.setItem = setItem; await w.advance(5000);
  expect(!!p.$('#save-bar') && w.raw() === before, 'no retry on a timer (decided: a change, a hide and freed room each retry)');
  await p.click('#tabbar [data-view="settings"]'); await p.click('[data-action="aside-del-confirm"]'); await p.click('[data-action="aside-del"]');
  expect(!w.local.has(KEY + '.unreadable') && !p.$('#save-bar') && w.stored().sessions.length === 1, 'the copy removed: the skipped day is stored at once and the bar goes', { bar: !!p.$('#save-bar'), n: w.stored().sessions.length });
});
test('A19-P11-03: a copy that fails names Save backup file only where that button exists (not on the claude.ai copy)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await p.click('#tabbar [data-view="settings"]'); await p.click('[data-action="export"]');
  expect(!!p.$('[data-action="share-backup"]') && p.toasted('Copy failed. Use Save backup file instead.'), 'the phone app: the button is there and the message names it', p.toasts);
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const q = await w2.tab('A', { claude: accountOf(new Map(), []) }).open(); await q.click('#tabbar [data-view="settings"]'); await q.click('[data-action="export"]');
  expect(!q.$('#main [data-action="share-backup"]') && q.toasted('Copy failed. Try again.') && !q.toasts.some(t => /Save backup file/.test(t)), 'the claude.ai copy: no such button, and the message does not send you to it', q.toasts);
});
test('A19-P11-04: framed, the page blanks itself, except where the host provides the account store (the claude.ai copy)', async () => {
  const run = (claude) => { const html = { innerHTML: 'page' }, g = { document: { documentElement: html } }; g.window = g; g.self = g; g.top = {}; if (claude) g.claude = claude; vm.createContext(g); let threw = false; try { CODE[3].runInContext(g); } catch (e) { threw = true; } return { blank: html.innerHTML === '', threw }; };
  const plain = run(null), fake = run({ use: 'not a function' }), hosted = run({ use() {} });
  expect(plain.blank && !plain.threw, 'in another site\'s frame: blank, and nothing else runs', plain);
  expect(fake.blank && !fake.threw, 'a window.claude without the store call does not count', fake);
  expect(!hosted.blank, 'framed by the host that provides the account store: the page is kept', hosted);
});
test('A19-P11-05: two different buttons worked from the keyboard one after the other both act; the same one twice still acts once', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open();
  const key = async (sel, after) => { await w.advance(after); p.fire(p.el(sel), 'click', { isTrusted: true, detail: 0, clientX: 0, clientY: 0, timeStamp: w.perf }); await w.settle(); }; // Enter or Space on a focused button
  const on = (sel) => p.el(sel).getAttribute('aria-pressed') === 'true';
  await p.click('[data-action="checkin"]');
  const s2 = '[data-action="ci"][data-k="sleep"][data-v="2"]', e4 = '[data-action="ci"][data-k="energy"][data-v="4"]';
  await key(s2, 500); await key(e4, 150);
  expect(on(s2) && on(e4), 'a second answer 150 ms after the first is taken (it was dropped as a double tap: a keyboard click is always at 0, 0)', { s2: on(s2), e4: on(e4) });
  await p.click('[data-action="ci-cancel"]');
  await key('[data-action="skip-session"]', 500); await key('[data-action="skip-session"]', 100);
  expect(w.stored().sessions.length === 0 && !!p.$('[data-action="skip-session"]'), 'the same button twice within the guard (a held key) acts once: the two-tap skip is not confirmed', w.stored().sessions.length);
  await key('[data-action="skip-session"]', 500);
  expect(w.stored().sessions.length === 1 && w.stored().sessions[0].skipped === true, 'and a deliberate second press confirms it', w.stored().sessions.length);
  const bare = async (sel) => { await w.advance(600); p.fire(p.el(sel), 'click', { isTrusted: true, detail: 0, clientX: 0, clientY: 0, timeStamp: 0 }); await w.settle(); }; // an event that carries no time: the page's clock is read
  await bare('[data-action="skip-session"]'); await bare('[data-action="skip-session"]');
  expect(w.stored().sessions.length === 2, 'two presses 600 ms apart with no time on the event are still two presses', w.stored().sessions.length);
});
test('A19-P11-06: Tab stays inside an open sheet (C1P6-04)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 1, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const s1 = workIdx(cur(w).exercises[0])[0]; await p.click(doneBtn(0, s1));
  const sheet = p.sheet(), btns = sheet.querySelectorAll('button'), first = btns[0], last = btns[btns.length - 1];
  const tab = (shift) => p.fire(p.active, 'keydown', { key: 'Tab', shiftKey: !!shift });
  last.focus(); let ev = tab(false);
  expect(ev.defaultPrevented && p.active === first, 'Tab on the last button goes to the first, not to the page behind', p.active.dataset && p.active.dataset.action);
  ev = tab(true);
  expect(ev.defaultPrevented && p.active === last, 'Shift+Tab on the first goes to the last');
  first.focus(); ev = tab(false);
  expect(!ev.defaultPrevented && p.active === first, 'Tab on the first is left to the browser');
  btns[1].focus(); ev = tab(false);
  expect(!ev.defaultPrevented && p.active === btns[1], 'between them Tab is left to the browser');
  await p.click('#overlay [data-action="rpe-pick"][data-v="skip"]'); ev = p.fire(p.el(doneBtn(0, s1)), 'keydown', { key: 'Tab' });
  expect(!p.sheet() && !ev.defaultPrevented, 'with no sheet open Tab is left alone');
});
// ---------- Audit 19, package 14: gaps the mutation run over this audit's changes found (dev/mutate.js) ----------
test('A19-P14-M1: card titles are second-level headings: the folding cards, the past-session form and the layoff card', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 });
  const A = w.tab('A'), p = await A.open();
  const heads = p.$$('#main .fold-top .fold-h').map(h => h.tagName);
  expect(heads.length > 0 && heads.every(t => t === 'H2'), 'each folding card on Today is headed by an h2', heads);
  await p.click('[data-action="backfill-open"]');
  expect(p.$$('#main h2.card-h').map(txtOf).includes('Log a past session'), 'the past-session form too', p.$$('#main h2.card-h').map(txtOf));
  await p.click('[data-action="backfill-cancel"]');
  await start(p, 'green'); await finish(p, 2); w.now += 8 * 864e5; A.reload(); await w.settle();
  const lay = A.page.$$('#main h2.card-h').map(txtOf);
  expect(lay.some(t => /days since your last session/.test(t)), 'and the layoff card', lay);
});
test('A19-P14-M2: a red check-in while a deload suggestion waits, or while pushing on, offers trimmed as the other choice; an easy week is previewed as planned', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, pendingDeload: true });
  const p = await w.tab('A').open(); await checkin(p, 'red');
  const t = txtOf(p.$('#main')), b = p.$('[data-action="ci-choice"][data-v="trim"]');
  expect(/A deload suggestion is waiting, so the alternative is trimmed, not full\./.test(t) && !/Runs trimmed/.test(t), 'the red day\'s text names the waiting suggestion (it is not the green day\'s "Runs trimmed")', t.slice(0, 500));
  expect(!!b && /^Trimmed/.test(txtOf(b)) && b.getAttribute('aria-pressed') === 'false' && !p.$('[data-action="ci-choice"][data-v="full"]'), 'the other choice is Trimmed, not pressed; As planned is not offered', b && [txtOf(b), b.getAttribute('aria-pressed')]);
  if (b) await p.click(b);
  const b2 = p.$('[data-action="ci-choice"][data-v="trim"]'), go = p.$('[data-action="start-session"]');
  expect(!!b2 && b2.getAttribute('aria-pressed') === 'true' && !!go && go.dataset.mode === 'trim', 'picked: it is the pressed one, and the session would start trimmed', go && go.dataset.mode);
  const v = new World(); seed(v, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, pushOn: true });
  const q = await v.tab('A').open(); await checkin(q, 'red');
  expect(/Pushing on this week, so the alternative is trimmed, not full\./.test(txtOf(q.$('#main'))) && !!q.$('[data-action="ci-choice"][data-v="trim"]'), 'pushing on: the same choice, with its own reason');
  const u = new World(); seed(u, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, pendingDeload: true, special: { type: 'rest', weeksLeft: 1, resumeDayIdx: 0 } });
  const r = await u.tab('A').open(), pv = r.$('.pv-time');
  expect(!!pv && !/Trimmed|Light/.test(pv.textContent), 'an easy week with a suggestion still waiting is previewed as planned', pv && pv.textContent);
});
test('A19-P14-M3: the charts: a scale of four steps for any range, weekly readiness dots, shaded weeks fainter than a test week and none off the chart, a session dot sized by its evidence', async () => {
  const hist = async (mod, spy) => { const undo = chartSpy(spy); try { const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, {}, {}, mod); const p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]'); } finally { undo(); } };
  for (const wt of [280, 290, 300, 310, 320, 330]) {
    const ticks = []; await hist((st) => weeklySquat(st, 1, wt), { fillText: (t, x) => { if (x === 4) ticks.push(Number(t)); } });
    expect(ticks.length === 5 && ticks.every(t => t % 5 === 0), `one session of triples at ${wt}: five labels, each a multiple of 5`, ticks);
  }
  const radii = async (ready) => { const rs = []; await hist((st) => { weeklySquat(st, 3, 300); st.sessions.forEach((s, i) => { s.week = i + 1; if (ready) s.readiness = { score: 60 + i, color: 'green' }; }); }, { arc: (x, y, r) => { rs.push(r); } }); return rs; };
  const r0 = await radii(false), r1 = await radii(true), big = (rs) => rs.filter(r => r === 3.5).length;
  expect(big(r1) - big(r0) === 3, 'three weeks of check-ins add three weekly dots to the readiness chart', { without: big(r0), with: big(r1) });
  expect(r0.some(r => r > 2.5 && r < 3.5 && r !== 3) || r0.some(r => r > 3.5), 'a session dot of three rated sets is drawn larger than the smallest dot', r0);
  const shade = async (mod) => { const a = []; await hist(mod, { fillRect() { a.push(CTX2D.globalAlpha); } }); return a; };
  const a = await shade(kindsOfWeek);
  expect(a.length === 11 && a.filter(x => x === 0.55).length === 6, 'the two deloads and the easy week are shaded at 0.55 on both charts; the test week and the bands are solid', a);
  const late = await shade((st) => { kindsOfWeek(st); const s = clone(st.sessions[1]); delete s.readiness; Object.assign(s, { id: 's_late', ts: T0 - 3600e3, date: iso(T0 - 3600e3) }); Object.assign(s.exercises[0], { ex: 'comp_bench', lift: 'bench', name: 'Competition Bench', slotKey: 'bench_primary' }); st.sessions.push(s); });
  expect(late.length - a.length <= 1, 'a deload week after the last squat session and the last check-in is not shaded on their charts (at most once, on the bench chart)', { before: a.length, after: late.length });
});
// ---------- Audit 19, cycle 2 package 1: the chart's last label beside a ring, and a layoff inside a week ----------
test('A19-C2P1: the last value\'s label sits just under its point when it cannot sit above it, whatever ring is on the chart\'s edge below (C1P14-05)', async () => {
  const labels = [], dots = [], rings = []; let arc = null;
  const undo = chartSpy({ fillText: (t, x, y) => { if (x !== 4 && /^\d+$/.test(String(t))) labels.push([x, y]); }, beginPath: () => { arc = null; }, arc: (x, y, r) => { arc = [x, y, r]; }, fill: () => { if (arc && arc[2] === 3.5) dots.push(arc); arc = null; }, stroke: () => { if (arc) rings.push(arc); arc = null; } });
  try { // ten weeks of hard triples from 345 to 525 (the last the highest, over the 1RM of 600), then only an easy triple at 135 the Monday after
    const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, {}, { lifts: { squat: { oneRM: 600 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } } }, (st) => { weeklySquat(st, 11, 0); st.sessions.forEach((s, i) => s.exercises[0].sets.forEach(x => { x.w = i < 10 ? 345 + 20 * i : 135; if (i === 10) x.rpe = 5; })); });
    const p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]');
  } finally { undo(); }
  const last = dots[dots.length - 1], label = labels[0], ring = rings[0];
  expect(dots.length === 10 && rings.length === 1 && labels.length === 1, 'ten weekly dots, one ring (the easy triple) and one label', { dots: dots.length, rings: rings.length, labels });
  if (!last || !label || !ring) return;
  expect(last[1] < 26 && dots.every(d => d[1] >= last[1]), 'the last weekly dot is the highest and too near the top for a label above it', last);
  expect(ring[1] > Math.max(...dots.map(d => d[1])) && ring[0] >= label[0] - 6 && ring[0] <= label[0] + 16, 'the ring is on the bottom edge, within the label\'s width', { ring, label });
  expect(label[1] === last[1] + 16, 'the label is drawn 16 px under its point, not at the foot of the chart under the ring', { label, last });
});
test('A19-C2P1: a week started again after a layoff is two points on the readiness chart, as its review read it; a week carried on, or six days apart, is one week still (R1-01)', async () => {
  // o: week, before (sessions before the gap, 2), act (the layoff card's button: ease or skip), skipDay (the first day after the gap skipped)
  const run = async (gap, o) => { o = o || {}; const w = new World(); seed(w, { blockIdx: 0, week: o.week || 3, dayIdx: 0, macroPos: 0 }); const A = w.tab('A'); await A.open();
    const day = async (color, days) => { await start(A.page, color); await finish(A.page, 2); w.now += days * 864e5; A.reload(); await w.settle(); };
    for (let i = 1; i < (o.before || 2); i++) await day('green', 1);
    await day('green', gap);
    if (o.act) await A.page.click(`[data-action="layoff-${o.act}"]`);
    if (o.skipDay) { await skipDay(A.page); w.now += 864e5; A.reload(); await w.settle(); }
    await day('red', 1); await day('red', 1);
    const dots = []; let rects = 0; const undo = chartSpy({ arc: (x, y, r) => { if (r === 3.5) dots.push(y); }, fillRect: () => { rects++; } });
    try { await A.page.click('#tabbar [data-view="history"]'); } finally { undo(); }
    const S = w.stored().sessions;
    return { dots, rects, weeks: S.map(s => s.week).join(), days: S.map(s => s.dayIdx + (s.skipped ? 's' : '')).join(), dayIdx: w.stored().program.dayIdx }; };
  const a = await run(9, { act: 'ease' });
  expect(a.weeks === '3,3,3,3' && a.dayIdx === 2, 'nine days off, Ease back in: week 3 starts again (two sessions before, two after, all week 3)', a);
  expect(a.dots.length === 2 && a.dots[0] < a.dots[1], 'two weekly dots: the green check-ins before the gap, the red ones after', a.dots);
  const b = await run(6);
  expect(b.weeks === '3,3,3,3' && b.dots.length === 1, 'six days apart is no layoff: the four check-ins of week 3 are one dot', b);
  const c = await run(9, { act: 'skip' });
  expect(c.weeks === '3,3,3,3' && c.days === '0,1,2,3' && c.dayIdx === 0, 'nine days off, Carry on as planned: the week goes on with its third day', c);
  expect(c.dots.length === 1, 'a week carried on is one dot: its review read the check-ins on both sides of the gap', c.dots);
  const d = await run(15, { week: 1, act: 'ease' });
  expect(d.weeks === '1,1,1,1' && d.days === '0,1,0,1', 'fifteen days off in week 1, Ease back in: the block restarts at week 1, the same week again', d);
  expect(d.dots.length === 2 && d.dots[0] < d.dots[1], 'two weekly dots for the two week 1s', d.dots);
  const e = await run(9, { act: 'ease', before: 1 });
  expect(e.days === '0,0,1' && e.dots.length === 2, 'started again after one session (day 1, then day 1 again): two dots', e);
  const f = await run(9, { act: 'ease', before: 1, skipDay: true });
  expect(f.days === '0,0s,1,2' && f.dots.length === 2, 'started again after one session with its new day 1 skipped: the skipped day still shows the week began again, two dots', f);
  const g = await run(9, { week: E.BLOCKS[0].weeks + 1 }), h = await run(2, { week: E.BLOCKS[0].weeks + 1 });
  expect(g.days === '0,1,2,3' && g.dots.length === 1 && g.rects === h.rects, 'nine days apart inside a deload week (no layoff card): one week still, shaded once on each chart as with two days apart', [g, h]);
});
// ---------- Audit 20 (2026-12-10): the session screen without warm-up ticks, time left, your pace, and the lines added to Today, the post screen and Program ----------
// A lifter who never ticks a warm-up: the marker of the next set sat on warm-up 1 for the whole exercise, the warm-up rows never
// folded and a finished exercise never did (the screen read "every set done" only once the warm-ups were ticked too).
test('A20: warm-ups left unticked stop counting once a work set is ticked', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const e0 = cur(w).exercises[0], wi = workIdx(e0), warm = e0.sets.filter(x => x.kind === 'warm').length;
  expect(warm >= 2 && p.$('#main .ex[data-ei="0"] .set.next').dataset.si === '0', 'before any tick the next set is the first warm-up', warm);
  await logSet(p, 0, wi[0], { rpe: e0.sets[wi[0]].rpeTarget });
  const sum = p.$('#main .ex[data-ei="0"] .warm-sum');
  expect(!!sum && /^W\s*Warm-up · \d+ sets?, up to \d/.test(txtOf(sum)) && !/done/.test(txtOf(sum)) && sum.querySelector('.n').getAttribute('class').split(' ').includes('open'), 'the first work set ticked: the unticked warm-ups fold into one row that does not say done', txtOf(sum));
  expect(cur(w).exercises[0].sets.filter(x => x.kind === 'warm').every(x => !x.done), 'and nothing ticked them');
  expect(p.$$('#main .set.next').length === 1 && p.$('#main .ex[data-ei="0"] .set.next').dataset.si === String(wi[1]), 'the next set is the second work set, not a warm-up', p.$$('#main .set.next').map(r => r.dataset.si));
  await p.click(sum); expect(p.$$('#main .ex[data-ei="0"] .set.is-warm').length === warm, 'Show brings the warm-up rows back');
  await p.click('#main .ex[data-ei="0"] .warm-sum');
  for (const si of wi.slice(1)) await logSet(p, 0, workIdx(cur(w).exercises[0])[wi.indexOf(si)], { rpe: e0.sets[si].rpeTarget });
  const e1 = cur(w).exercises[1], w1 = workIdx(e1);
  expect(!p.$('#main .ex.collapsed[data-ei="0"]') && !!p.$('#main .ex[data-ei="1"] .set.next'), 'its work sets done: the marker moves to the next exercise while this one stays open until you move on', p.$$('#main .set.next').map(r => r.closest('.ex').dataset.ei));
  await logSet(p, 1, w1[0], { rpe: e1.sets[w1[0]].rpeTarget });
  const c0 = p.$('#main .ex.collapsed[data-ei="0"]');
  expect(!!c0 && !c0.getAttribute('class').split(' ').includes('todo') && !!c0.querySelector('.tick svg'), 'the finished exercise folds with its tick once you are on the next one, warm-ups unticked or not', c0 && c0.getAttribute('class'));
  // every warm-up ticked: the row still says done
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const q = await w2.tab('A').open(); await start(q, 'green');
  const f0 = cur(w2).exercises[0];
  for (let si = 0; si < f0.sets.length; si++) if (f0.sets[si].kind === 'warm') await logSet(q, 0, si);
  await logSet(q, 0, workIdx(f0)[0], { rpe: f0.sets[workIdx(f0)[0]].rpeTarget });
  expect(/^W\s*Warm-up done · /.test(txtOf(q.$('#main .ex[data-ei="0"] .warm-sum'))) && !q.$('#main .warm-sum .n').getAttribute('class').split(' ').includes('open'), 'warm-ups all ticked: "Warm-up done"', txtOf(q.$('#main .warm-sum')));
});
test('A20: the session says how many minutes are left, and only of what is left', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await start(p, 'green');
  const prog = () => txtOf(p.$('#main .sess-prog')), left = () => E.minutesLeft(cur(w));
  const m0 = left(), all = E.estimateMinutes(cur(w), true);
  expect(m0.req > 0 && m0.opt > 0 && m0.req === all - 8 && new RegExp(`sets\\s*~${m0.req} min left$`).test(prog()), 'a fresh session: the required work, less the 8 min the plan allows for getting started', { m0, all, t: prog() });
  const e0 = cur(w).exercises[0], wi = workIdx(e0);
  await logSet(p, 0, wi[0], { rpe: e0.sets[wi[0]].rpeTarget });
  const m1 = left(), warm = e0.sets.filter(x => x.kind === 'warm').length;
  expect(m1.req < m0.req && Math.abs(m0.req - m1.req - (warm * 1.1 + 0.5 + e0.rest / 60 + 0.75)) <= 1 && new RegExp(`~${m1.req} min left$`).test(prog()), 'a work set ticked: its own minutes and the warm-ups it passed come off', { m0, m1, t: prog() });
  for (const [ei, e] of cur(w).exercises.entries()) if (!e.optional) for (let k = 0; k < e.sets.length; k++) { const x = cur(w).exercises[ei].sets[k]; if (x && !x.done && x.kind !== 'warm') await logSet(p, ei, k, { rpe: 8, w: x.w == null && e.load !== 'bw' ? 50 : undefined }); }
  expect(left().req === 0 && left().opt > 0 && /sets\s*optional left$/.test(prog()), 'only the optional exercise left: it says so', prog());
  const oi = cur(w).exercises.findIndex(e => e.optional); await p.click(`#main [data-action="toggle-skip"][data-ei="${oi}"]`);
  expect(/sets$/.test(prog()) && left().req === 0 && left().opt === 0, 'nothing left: the count alone', prog());
  // a session logged after the fact is a record, not a clock
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const q = await w2.tab('A').open(); await openBackfill(q);
  expect(!!q.$('#main .sess-prog') && /sets$/.test(txtOf(q.$('#main .sess-prog'))), 'a past session shows no minutes left', txtOf(q.$('#main .sess-prog')));
});
// The plan's "~63 min lifting" is one figure for every lifter. Logged sessions say how long this lifter takes.
test('A20: time estimates learn your pace from the sessions you timed', async () => {
  const logged = (n, factor) => (st) => { for (let i = 0; i < n; i++) { const s = E.buildSession(st, 'full'), ts = T0 - (n - i) * 864e5; s.exercises.forEach(e => e.sets.forEach(x => { x.done = true; x.actualW = x.w; x.actualReps = x.reps; })); Object.assign(s, { id: 's_p' + i, ts, date: iso(ts), mesoCount: 0, blockIdx: 0, dayIdx: 0, durationMin: Math.round(s.estMinutes * factor), savedAt: ts }); st.sessions.push(s); } };
  const pills = (p) => p.$$('#main .hero .pv-pill').map(txtOf);
  for (const [n, factor, want] of [[4, 1.25, 1.25], [3, 1.25, 1], [5, 3, 1.5], [5, 0.3, 0.75], [6, 1.03, 1]]) {
    const w = new World(); const st = seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, null, null, logged(n, factor));
    const p = await w.tab('A').open();
    const plan = E.buildSession(st, 'full'), req = E.estimateMinutes(plan, true), ratio = n >= 4 ? Math.min(1.5, Math.max(0.75, st.sessions[0].durationMin / st.sessions[0].estMinutes)) : 1, mine = Math.round(req * ratio);
    const said = pills(p).find(t => /at your pace/.test(t));
    if (want === 1) expect(!said && Math.abs(mine - req) < 4, `${n} sessions at ${factor}x: no pace line (fewer than four timed sessions, or within 4 min of the plan)`, pills(p));
    else expect(said === `~${mine} at your pace` && pills(p)[0] === `~${req} min lifting` && Math.abs(ratio - want) < 0.03, `${n} sessions at ${factor}x: "~${mine} at your pace" beside the plan's ~${req}, held to 0.75-1.5`, { pills: pills(p), ratio });
    if (factor === 1.25 && n === 4) { await start(p, 'green'); const m = E.minutesLeft(cur(w)).req; expect(new RegExp(`~${Math.round(m * ratio)} min left$`).test(txtOf(p.$('#main .sess-prog'))) && Math.round(m * ratio) > m, 'and the minutes left in the session run at that pace', txtOf(p.$('#main .sess-prog'))); }
  }
  // a session logged after the fact has no clock, and a skipped day none either: neither is read
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, null, null, (st) => { logged(5, 1.4)(st); st.sessions.forEach(s => { s.backfill = true; }); });
  const p = await w.tab('A').open();
  expect(!pills(p).some(t => /at your pace/.test(t)), 'sessions logged after the fact teach no pace', pills(p));
});
test('A20: the check-in\'s result opens at its top', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 });
  const p = await w.tab('A').open(); await p.click('[data-action="checkin"]');
  for (const k of ['sleep', 'energy', 'motivation']) await p.click(`[data-action="ci"][data-k="${k}"][data-v="5"]`);
  for (const g of ['legs', 'push', 'hinge']) { const b = p.$(`[data-action="ci"][data-k="g:${g}"][data-v="1"]`); if (b) await p.click(b); }
  const sc = p.$('#scroller'); sc.scrollTop = 240; // scrolled down to reach "See today's plan"
  await p.click('[data-action="ci-submit"]');
  expect(/^Readiness \d+/.test(txtOf(p.$('#main h2'))) && sc.scrollTop === 0, 'the readiness score leads the result and the screen is at its top', { h: txtOf(p.$('#main h2')), top: sc.scrollTop });
});
test('A20: This week names its counts once, and Program shows each max against the block\'s start', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, null, (st) => { st.lifts.squat.beganRM = 355; st.lifts.bench.beganRM = 255; st.lifts.deadlift.beganRM = 437.5; });
  const p = await w.tab('A').open();
  expect(txtOf(p.$('#main [data-fold="today-week"] .kpi-cap')) === 'Planned working sets / weekly cap' && p.$$('#main [data-fold="today-week"] .kpi .tiny').map(txtOf).join() === 'Squat,Bench,Deadlift', 'This week: one caption, then the three lifts by name (no label wraps beside its neighbours)', p.$$('#main [data-fold="today-week"] .kpi .tiny').map(txtOf));
  await p.click('#tabbar [data-view="program"]');
  const bm = p.$('#main .block-moves');
  expect(txtOf(bm) === '1RM since this block began: Squat +10 \u00b7 Bench level \u00b7 Deadlift \u221212.5', 'Program: each 1RM against the block\'s start', txtOf(bm));
  expect(bm.querySelectorAll('b')[0].getAttribute('class') === 'up' && bm.querySelectorAll('b')[1].getAttribute('class') === '' && bm.querySelectorAll('b')[2].getAttribute('class') === 'down', 'a rise is marked up, a drop down, level neither');
});
// The arrow on the post screen is the calibration's answer, so where the calibration will not run it must not show one.
test('A20: the post screen shows no new max where saving will not set one', async () => {
  for (const [what, settings, program] of [['calibration switched off', { autoCalibrate: false }, {}], ['a session from before the last max reset', {}, { calibBaseTs: T0 + 30 * 864e5 }], ['calibration on (the control)', {}, {}]]) {
    const w = new World(); seed(w, Object.assign({ blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, program), settings);
    const p = await w.tab('A').open(); await start(p, 'green');
    const e = cur(w).exercises[0], si = workIdx(e)[0];
    await logSet(p, 0, si, { r: e.sets[si].reps - 3, rpe: 10 });
    if (p.$('#overlay [data-action="check-keep"]')) { await p.click('#overlay [data-action="check-keep"]'); const sh = p.sheet(); if (sh && sh.querySelector('.rpegrid')) await p.click(sh.querySelector('[data-action="rpe-pick"][data-v="10"]')); }
    await p.click('[data-action="finish-lifting"]'); if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]');
    const box = p.$('#main .post-est'), mv = box && box.querySelector('.post-move'), control = /control/.test(what);
    expect(!!box && !!mv === control && /once you save this session/.test(txtOf(box)) === control, `${what}: ${control ? 'an arrow and the max it leads to' : 'the estimate and the max, no arrow'}`, txtOf(box));
    await p.click('[data-action="post-diff"][data-v="2"]'); await p.click('[data-action="post-next"]');
    expect(!w.stored().current && (w.stored().lifts.squat.oneRM !== 365) === control, `${what}: and saving ${control ? 'moves' : 'leaves'} the max`, w.stored().lifts.squat.oneRM);
  }
});
// One stored weight per accessory was reused when a block changed the rep range: two to four reps easy going into Strength,
// short of the range coming back into Build. The weight now carries the range it was earned at, and the plan converts it.
test('A20: an accessory\'s weight follows the block\'s rep range', async () => {
  const logAll = async (p, w) => { for (const [ei, e] of cur(w).exercises.entries()) for (const si of workIdx(e)) await logSet(p, ei, si, { rpe: 8, w: e.sets[si].w == null && e.load !== 'bw' ? 50 : undefined }); };
  // a Build session: the weight is stored with the range it was done at
  const w1 = new World(); seed(w1, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, null, { acc: { lat_pulldown: { weight: 100, updated: iso(T0 - 3 * 864e5) } } });
  const p1 = await w1.tab('A').open(); await start(p1, 'green');
  const i1 = cur(w1).exercises.findIndex(e => e.ex === 'lat_pulldown'), lo1 = cur(w1).exercises[i1].repRange[0];
  expect(i1 >= 0 && p1.$(`#w-${i1}-0`).value === '100' && !/keeps the effort/.test(txtOf(p1.$(`#main .ex[data-ei="${i1}"]`))), 'a weight with no range on record is planned as stored, with no note', p1.$(`#w-${i1}-0`).value);
  await logAll(p1, w1); await finish(p1, 2);
  expect(JSON.stringify(w1.stored().acc.lat_pulldown) === JSON.stringify({ weight: 100, updated: iso(w1.now), reps: lo1, goal: 13 }) && lo1 === 12, 'finishing stores the weight with the lower end of the range it was done in, and the reps to aim for next', w1.stored().acc.lat_pulldown);
  // a Strength session: the plan converts it, says why, and stores the new range
  const w2 = new World(); seed(w2, { blockIdx: 1, week: 1, dayIdx: 0, macroPos: 2 }, null, { acc: { lat_pulldown: { weight: 100, updated: iso(T0 - 3 * 864e5), reps: 12 } } });
  const A2 = w2.tab('A'), p2 = await A2.open();
  expect(/Lat Pulldown.*105\s*lb/.test(txtOf(p2.$('#main .hero .pv-list'))), 'Today previews the converted weight', txtOf(p2.$('#main .hero .pv-list')).slice(0, 300));
  await start(p2, 'green');
  const i2 = cur(w2).exercises.findIndex(e => e.ex === 'lat_pulldown'), card = () => p2.$(`#main .ex[data-ei="${i2}"]`);
  expect(p2.$(`#w-${i2}-0`).value === '105' && /10\u201313 reps now, 12\u201315 last time: 105 lb keeps the effort 100 lb had\./.test(txtOf(card())), 'Strength after Build: 105 lb for 10-13 in place of 100 lb for 12-15, and the session says why', { v: p2.$(`#w-${i2}-0`).value, t: txtOf(card()).slice(0, 260) });
  await logAll(p2, w2); await finish(p2, 2);
  const a2 = w2.stored().acc.lat_pulldown, sid = w2.stored().sessions[w2.stored().sessions.length - 1].id;
  expect(a2.weight === 105 && a2.reps === 10, 'and finishing stores 105 lb with its range', a2);
  // an edit of that session re-reads its weight and keeps the range
  await p2.click('#tabbar [data-view="history"]'); await openRow(p2, sid);
  await p2.click(`[data-action="edit-session"][data-id="${sid}"]`); await p2.change(`#r-${i2}-0`, '11'); await p2.click('[data-action="edit-save"]'); // a changed set: the edit re-reads the exercise's weight
  expect(JSON.stringify(Object.keys(w2.stored().acc.lat_pulldown)) === '["weight","updated","reps","goal"]' && w2.stored().acc.lat_pulldown.reps === 10 && w2.stored().acc.lat_pulldown.weight === 105, 'an edited session keeps the weight\'s range', w2.stored().acc.lat_pulldown);
  // a reload reads back what was stored: nothing is rewritten
  const before = w2.raw(); A2.reload(); await w2.settle();
  expect(JSON.stringify(JSON.parse(w2.raw()).acc) === JSON.stringify(JSON.parse(before).acc), 'a reload keeps the stored range as written');
});
// Review of the A20 change: sets all under RPE 6.5 give no estimate row, yet the second such session in a row can raise the
// max (the easy-sets rise). The post screen said "The rest hold" while that max went up on save.
test('A20: a max that saving moves has its row on the post screen even with no estimate', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, null, (st) => { st.lifts.squat.lbHits = 1; st.lifts.squat.lbKey = iso(T0 - 3 * 864e5); });
  const p = await w.tab('A').open(); await start(p, 'green');
  const keep = async (rpe) => { if (p.$('#overlay [data-action="check-keep"]')) { await p.click('#overlay [data-action="check-keep"]'); const sh = p.sheet(); if (sh && sh.querySelector('.rpegrid')) await p.click(sh.querySelector(`[data-action="rpe-pick"][data-v="${rpe}"]`)); } };
  for (const si of workIdx(cur(w).exercises[0])) { await logSet(p, 0, si, { r: 14, rpe: 6 }); await keep(6); }
  await p.click('[data-action="finish-lifting"]'); if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]');
  const box = p.$('#main .post-est'), mv = box && box.querySelector('.post-move'), to = mv ? Number(mv.textContent.replace(/[^\d.]/g, '')) : null;
  expect(!E.sessionEstimate(cur(w), 'squat', 365) && !!mv && to > 365 && txtOf(box) === `Today's estimate against your maxSquat–max 365 → ${to}easy sets→ the max once you save this session. The rest hold.`, 'easy sets only: no estimate, but the row shows the max the session will set', txtOf(box));
  await p.click('[data-action="post-diff"][data-v="2"]'); await p.click('[data-action="post-next"]');
  expect(w.stored().lifts.squat.oneRM === to && w.stored().lifts.bench.oneRM === 255 && w.stored().lifts.deadlift.oneRM === 425, 'saving stores that max, and the rest did hold', w.stored().lifts);
});
// Review of the A20 change: every seeded session of the pace test had one ratio and every set ticked, so the median, the
// window of eight, what counts as done and the memo could each be broken without a check failing.
test('A20: the pace is the median of the last eight timed sessions, of the work done in them', async () => {
  const ratios = [0.8, 0.8, 1.2, 1.2, 1.25, 1.3, 1.5, 1.5, 1.5, 1.2]; // oldest first: the first two are outside the window of eight
  const made = (st) => ratios.forEach((r, i) => {
    const s = E.buildSession(st, 'full'), ts = T0 - (ratios.length - i) * 864e5, opt = s.exercises.find(e => e.optional);
    s.exercises.forEach(e => e.sets.forEach(x => { x.done = x.kind !== 'warm' || i % 2 === 0; x.actualW = x.w; x.actualReps = x.reps; })); // every other session leaves its warm-ups unticked
    s.skippedSlots = [];
    if (i % 3 === 0) opt.sets.forEach(x => { x.done = false; }); // an optional exercise not done
    else if (i % 3 === 1) s.skippedSlots = [opt.slotKey]; // or skipped after its sets were ticked
    const did = { exercises: s.exercises.filter(e => e !== opt || i % 3 === 2) }; // what the lifter did: its warm-ups count ticked or not
    Object.assign(s, { id: 's_q' + i, ts, date: iso(ts), mesoCount: 0, blockIdx: 0, dayIdx: 0, durationMin: Math.round(E.estimateMinutes(did) * r), savedAt: ts });
    st.sessions.push(s); wants.push(E.estimateMinutes(did));
  });
  const wants = [];
  const w = new World(); const st = seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, null, null, (x) => { made(x); const short = x.sessions[x.sessions.length - 1]; x.sessions.push(Object.assign(JSON.parse(JSON.stringify(short)), { id: 's_short', ts: T0 - 3600e3, savedAt: T0 - 3600e3, date: iso(T0 - 3600e3), durationMin: 9 })); }); // a 9-minute session is no measure of a pace
  const A = w.tab('A'), p = await A.open();
  const rs = st.sessions.slice(0, ratios.length).map((s, i) => s.durationMin / wants[i]).slice(-8).sort((a, b) => a - b), med = (rs[3] + rs[4]) / 2;
  const req = E.estimateMinutes(E.buildSession(st, 'full'), true), pills = () => p.$$('#main .hero .pv-pill').map(txtOf), mean = rs.reduce((a, b) => a + b, 0) / 8;
  expect(Math.abs(med - 1.275) < 0.03 && Math.round(req * med) !== Math.round(req * mean) && Math.round(req * med) !== Math.round(req * rs[0]), 'the case tells the median from the mean and the lowest', { med, mean, req });
  expect(pills().includes(`~${Math.round(req * med)} at your pace`), `ten sessions: the median of the last eight (${med.toFixed(3)}), of the sets done and the warm-ups of the lifts done, a skipped or undone exercise and a 9-minute session left out`, pills());
  // the pace follows the log: a newly finished session moves it
  await start(p, 'green'); await w.advance(200 * 60e3);
  for (const [ei, e] of cur(w).exercises.entries()) for (const si of workIdx(e)) await logSet(p, ei, si, { rpe: 8, w: e.sets[si].w == null && e.load !== 'bw' ? 50 : undefined });
  await finish(p, 2);
  const last = w.stored().sessions[w.stored().sessions.length - 1];
  expect(last.durationMin >= 200 && !pills().includes(`~${Math.round(req * med)} at your pace`) && pills().some(t => /at your pace/.test(t)), 'a long session just finished: the figure on Today has moved with it', { dur: last.durationMin, pills: pills() });
  // an edit shows the record, not a clock
  await p.click('#tabbar [data-view="history"]'); await openRow(p, last.id); await p.click(`[data-action="edit-session"][data-id="${last.id}"]`);
  expect(/sets$/.test(txtOf(p.$('#main .sess-prog'))), 'a session being edited shows no minutes left', txtOf(p.$('#main .sess-prog')));
});
// ---------- Energy balance and the volume card (2026-12-15; tests named EB and VOL) ----------
test('EB: the Eating control on Program is stored with its date and a log line, the plan follows it, and Today and History say so', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open();
  const notes = () => [...p.$$('#main .pv-note')].map(txtOf).join(' | '), weekCard = () => txtOf(p.$('[data-fold="today-week"]'));
  expect(!/deficit/i.test(notes()) && /Eating\s*Maintenance: the plan as written/.test(weekCard()), 'at maintenance Today names it, and the plan carries no note', [notes(), weekCard()]);
  await p.click('#tabbar [data-view="program"]');
  const note = () => txtOf(p.$('.energy-note')), plan = () => txtOf([...p.$$('[data-fold="prog-week"] details')][0].querySelector('tr'));
  expect(p.$('#energy').value === '' && /^Maintenance: the plan as written: full sets, bonus reps on a good day, and a set earned when a week goes well\. Strength still climbs at maintenance/.test(note()) && /4×7/.test(plan()), 'Program opens on Maintenance, the plan as written', [p.$('#energy').value, note(), plan()]);
  await p.change('#energy', 'deficit');
  let S = w.stored();
  expect(S.settings.energy === 'deficit' && S.settings.energySince === iso(w.now) && /^Eating set to a deficit: /.test(S.log[0].msg), 'a deficit is stored with today\'s date and a line in the log', [S.settings.energy, S.settings.energySince, S.log[0]]);
  expect(/^Deficit: one set fewer on every barbell lift/.test(note()) && /Build in a deficit holds muscle/.test(note()) && /Since /.test(note()) && /3×8(?!\+)/.test(plan()) && p.$('#energy').value === 'deficit', 'the note says what it does and the week plan shows it: 3 × 8, no bonus reps', [note(), plan()]);
  expect(/Squat 5\/14 · Bench 7\/18 · Deadlift 3\/10/.test(txtOf(p.$('[data-fold="prog-sets"]'))) && / · deficit/.test(txtOf(p.$('[data-fold="prog-macro"] .fold-sum'))), 'the weekly sets and the macro card\'s summary follow', [txtOf(p.$('[data-fold="prog-sets"] .fold-sum')), txtOf(p.$('[data-fold="prog-macro"] .fold-sum'))]);
  await p.click('#tabbar [data-view="today"]');
  expect(/In a deficit: one set fewer on each barbell lift, loads as planned\./.test(notes()) && /Eating\s*Deficit: fewer sets, loads kept/.test(weekCard()), 'Today says why the session is shorter', [notes(), weekCard()]);
  await checkin(p, 'green');
  expect(/Loads and sets as planned\. In a deficit: one set fewer on each barbell lift, no bonus reps\./.test(txtOf(p.$('#main'))) && !/bonus reps if it moves well/.test(txtOf(p.$('#main'))), 'the check-in\'s result says what a green day means in a deficit, and promises no bonus reps', txtOf(p.$('#main .card p')));
  await p.click('[data-action="start-session"]');
  const c = cur(w), wi = workIdx(c.exercises[0]);
  expect(c.energy === 'deficit' && wi.length === 3 && !c.exercises[0].sets.some(x => x.plus > 0), 'the session opened in a deficit: three squat sets, no bonus reps', [c.energy, wi.length]);
  expect(p.toasts.length >= 0 && workIdx(c.exercises[1]).length === 2, 'and two sets of the second bench');
  await p.click('#tabbar [data-view="program"]'); await p.change('#energy', 'surplus');
  expect(p.toasted('Applies from the next session') && workIdx(cur(w).exercises[0]).length === 3 && cur(w).energy === 'deficit' && w.stored().settings.energy === 'surplus', 'changed with a session open: said so, and the open session keeps its sets', p.toasts.slice(-1));
  await p.click('#tabbar [data-view="today"]');
  // a swap made in the open session rebuilds that exercise as the session was opened: in a deficit still (two sets, no earned set)
  const sw = p.$('select[data-action="swap"][data-ei="1"]'), other = sw && [...sw.querySelectorAll('option')].map(o => o.value).find(v => v && v !== cur(w).exercises[1].ex);
  if (sw && other) { await p.change(sw, other); expect(cur(w).exercises[1].ex === other && workIdx(cur(w).exercises[1]).length === 2 && cur(w).energy === 'deficit', 'an exercise swapped after the change keeps the deficit\'s two sets: the new setting waits for the next session', [cur(w).exercises[1].ex, workIdx(cur(w).exercises[1]).length]); }
  else expect(false, 'the second lift offers a swap', !!sw);
  for (const [ei, e] of cur(w).exercises.entries()) for (const si of workIdx(e)) await logSet(p, ei, si, { rpe: 7, w: e.sets[si].w == null && e.load !== 'bw' ? 50 : undefined });
  await finish(p, 2);
  S = w.stored(); const done = S.sessions[S.sessions.length - 1];
  expect(done.energy === 'deficit', 'the logged session keeps the setting it ran under', done.energy);
  expect(/Eating\s*Surplus: the plan as written/.test(weekCard()) && !/In a deficit/.test(notes()), 'in a surplus Today names it and the deficit\'s note is gone', [weekCard(), notes()]);
  // the deficit ended after a session trained in it: the next pass through the days gives the main lifts their set back, the second lifts after it
  const ease = w.stored().program.easeBack, benchDay = E.buildSession(E.sanitizeState(w.stored(), { trusted: true }), 'full');
  expect(ease === 7 && /Easing back from the deficit.*from week 4\./.test(notes()) && workIdx(benchDay.exercises[0]).length === 4 && workIdx(benchDay.exercises[1]).length === 2, 'in Build week 2 the second lifts wait until week 3 is over (7 days left): bench day shows 4 main sets (back) and 2 on the second lift (not yet), and Today says so', { ease, notes: notes(), sets: benchDay.exercises.slice(0, 2).map(e => workIdx(e).length) });
  await p.click('#tabbar [data-view="history"]');
  expect(/ · deficit/.test(txtOf(p.$(`.session-item[data-id="${done.id}"] .hist-main .small`))), 'History\'s row names the deficit', txtOf(p.$(`.session-item[data-id="${done.id}"] .hist-main`)));
  await p.click('#tabbar [data-view="program"]');
  expect(/^Surplus: the plan as written, at the same careful pace\. After a week with no sign of fatigue, an earned set need not wait/.test(note()) && /rise no more than a fifth/.test(note()) && /Build is the block a surplus pays for most/.test(note()) && /^Eating set to a surplus: the plan as written; after a clean week an earned set need not wait\. Back from the deficit in two steps: the main lifts get their set back now, the second lifts after Build week 3, when the plan adds a set of its own\.$/.test(w.stored().log.find(l => /^Eating/.test(l.msg)).msg), 'the surplus note and its log line, which says how the deficit\'s set comes back', [note(), w.stored().log.find(l => /^Eating/.test(l.msg)).msg]);
  await p.change('#energy', '');
  const raw = JSON.parse(w.raw()).settings;
  expect(!raw.energy && !raw.energySince && /^Maintenance: /.test(note()) && /^Eating set to maintenance: the plan as written\.$/.test(w.stored().log[0].msg), 'back at maintenance nothing is stored for it', [raw.energy, raw.energySince, note()]);
  // a select change clears a waiting Undo, as the dial does (its snapshot would put the old setting back)
  const w2 = new World(); seed(w2, { blockIdx: 1, week: 2, dayIdx: 0, macroPos: 2 }); const q = await w2.tab('A').open(); await skipDay(q);
  expect(!!w2.stored().undo, 'a skip leaves an Undo');
  await q.click('#tabbar [data-view="program"]');
  expect(/^Maintenance: /.test(txtOf(q.$('.energy-note'))) && !/Build block/.test(txtOf(q.$('.energy-note'))) && !/Since /.test(txtOf(q.$('.energy-note'))), 'in Strength the maintenance note says nothing about Build, and carries no date', txtOf(q.$('.energy-note')));
  await q.change('#energy', 'deficit');
  expect(!w2.stored().undo && /Heavy sets at low volume are what a cut is best spent on\./.test(txtOf(q.$('.energy-note'))), 'the Undo goes with the change; in Strength the note says what a cut is best spent on', txtOf(q.$('.energy-note')));
  await q.change('#energy', 'deficit');
  expect(w2.stored().log.filter(l => /^Eating set/.test(l.msg)).length === 1, 'choosing the same setting again logs nothing');
});
test('EB: a week reviewed in a deficit holds every lift and says why; the same week at maintenance adds, never on top of the plan\'s own step', async () => {
  for (const energy of ['deficit', '']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, { energy }); const p = await w.tab('A').open();
    for (let d = 0; d < 4; d++) { await start(p, 'green'); for (const [ei, e] of cur(w).exercises.entries()) for (const si of workIdx(e)) await logSet(p, ei, si, { rpe: e.sets[si].rpeTarget, w: e.sets[si].w == null && e.load !== 'bw' ? 50 : undefined }); await finish(p, 1); await w.advance(26 * 3600e3); }
    const S = w.stored(), lines = S.lastReport ? S.lastReport.lines : [];
    if (energy) expect(S.program.week === 3 && S.program.setAdj.squat === 0 && S.program.setAdj.acc === 0 && lines.filter(l => /no sets are added in a deficit\.$/.test(l)).length === 3 && S.program.blockDeficit === true && S.program.macroDeficit === true, 'a deficit: the week ends with no set added and the review saying so', [S.program.setAdj, lines]);
    else expect(S.program.week === 3 && S.program.setAdj.deadlift === 1 && S.program.setAdj.squat === 0 && lines.some(l => /^Deadlift: \+1 set next week/.test(l)) && lines.some(l => /^Squat(, Bench)?: recovering well, holding \(the plan adds a set of its own next week, so none goes on top; next week's review can add one\)\.$/.test(l)) && !S.program.blockDeficit, 'maintenance: the same week earns the deadlift a set at once; the squat\'s waits a week, because the plan itself adds one to week 3', [S.program.setAdj, lines]);
  }
});
// A logged week for the volume card: four sessions (or fewer), each 3 x 5 squats and 2 x 5 bench with a warm-up, a set that
// did not go up, two pulldown sets and a bodyweight set. Per session: squat 3 sets, bench 2, accessories 3.
function volWeek(st, o) {
  const days = o.days || [0, 1, 2, 3];
  days.forEach((di, j) => {
    const ts = o.t0 + j * 864e5, sq = o.w || 300;
    st.sessions.push(Object.assign({ id: `v${o.id}_${j}`, ts, date: iso(ts), dayId: 'ABCD'[di], dayName: 'Squat day', blockName: 'Build', blockIdx: 0, mesoCount: 0, dayIdx: di, week: o.week, mode: 'full', post: { difficulty: 2 }, exercises: [
      { ex: 'comp_squat', lift: 'squat', name: 'Competition Squat', role: 'primary', load: 'bar', slotKey: 'squat_primary', sets: [{ kind: 'warm', w: 135, reps: 5, done: true }].concat([1, 2, 3].map(() => ({ kind: 'work', w: sq, reps: 5, rpe: 8, done: true })), [{ kind: 'work', w: sq, reps: 5, done: true, actualReps: 0 }, { kind: 'work', w: sq, reps: 5 }]) },
      { ex: 'comp_bench', lift: 'bench', name: 'Competition Bench', role: 'secondary', load: 'bar', slotKey: 'bench_secondary', sets: [1, 2].map(() => ({ kind: 'work', w: 200, reps: 5, actualW: 210, actualReps: 4, rpe: 8, done: true })) },
      { ex: 'lat_pulldown', name: 'Lat Pulldown', role: 'accessory', load: 'machine', slotKey: 'back_vertical', repRange: [12, 15], sets: [1, 2].map(() => ({ kind: 'work', w: 100, reps: 12, done: true })) },
      { ex: 'hanging_raise', name: 'Hanging Knee Raise', role: 'accessory', load: 'bw', slotKey: 'abs', optional: true, sets: [{ kind: 'work', w: null, reps: 12, done: true }] }] }, o.extra || {}));
  });
}
function volSpy(o) { const keep = {}; for (const k of Object.keys(o)) { keep[k] = CTX2D_VOL[k]; CTX2D_VOL[k] = o[k]; } return () => Object.assign(CTX2D_VOL, keep); } // as chartSpy, on the volume charts' context
test('VOL: History\'s volume card adds each program week\'s barbell load and working sets, names the week picked and compares whole training weeks', async () => {
  const D = 864e5, W0 = T0 - 70 * D;
  const w = new World(); seed(w, { blockIdx: 0, week: 4, dayIdx: 1, macroPos: 0 }, {}, {}, (st) => {
    volWeek(st, { id: 1, t0: W0, week: 1, w: 300 });
    volWeek(st, { id: 2, t0: W0 + 7 * D, week: 2, w: 330, extra: { energy: 'deficit' } });
    volWeek(st, { id: 3, t0: W0 + 14 * D, week: 3, w: 300, days: [0, 1] });                      // two days, then a deload taken early
    volWeek(st, { id: 4, t0: W0 + 21 * D, week: 3, w: 150, extra: { isDeload: true } });
    volWeek(st, { id: 5, t0: W0 + 28 * D, week: 3, w: 300, days: [2, 3] });                      // the week it paused, resumed
    volWeek(st, { id: 6, t0: W0 + 35 * D, week: 1, w: 150, extra: { isRest: true, blockName: 'Easy week' } });
    volWeek(st, { id: 7, t0: W0 + 42 * D, week: 1, w: 150, extra: { isRest: true, blockName: 'Easy week' } }); // a second easy week: the days start again
    volWeek(st, { id: 8, t0: W0 + 49 * D, week: 4, w: 300, days: [0] });                         // this week, one session in
  });
  const dots = [], rings = [], dashes = [], ticks = [], labels = []; let arc = null;
  const fd = (t) => new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(iso(t) + 'T00:00:00Z')); // a date as the app writes it
  const undo = (() => { const k = ['fillText', 'beginPath', 'arc', 'fill', 'stroke', 'setLineDash']; const o = { fillText: (t, x) => { if (x === 4) ticks.push(String(t)); else labels.push(String(t)); }, beginPath: () => { arc = null; }, arc: (x, y, r) => { arc = [x, y, r]; }, fill: () => { if (arc) dots.push(arc); arc = null; }, stroke: () => { if (arc) rings.push(arc); arc = null; }, setLineDash: (a) => { dashes.push((a || []).join()); } }; Object.assign(CTX2D_VOL, o); return () => k.forEach(n => { delete CTX2D_VOL[n]; }); })();
  try {
    const p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]');
    const card = () => p.$('#vol-card'), det = () => txtOf(p.$('.vol-detail')), rows = () => [...p.$$('.vol-t tr')].map(r => [...r.querySelectorAll('td')].map(txtOf).join(' '));
    const cvs = [...p.$$('#vol-card canvas')];
    expect(!!card() && card().getAttribute('data-fold') === 'hist-vol' && cvs.length === 2 && cvs.every(c => c.getAttribute('role') === 'img' && /for each week of the program\. Tap a week for its numbers\.$/.test(c.getAttribute('aria-label') || '')) && /^Barbell volume load/.test(cvs[0].getAttribute('aria-label')) && /^Working sets/.test(cvs[1].getAttribute('aria-label')), 'the card holds two named charts: barbell load and working sets', cvs.map(c => c.getAttribute('aria-label')));
    expect(/one week of the program/.test(txtOf(card().querySelector('.chart-key'))) && !/4-week average/.test(txtOf(card().querySelector('.chart-key'))), 'under eight whole training weeks the weeks themselves are the line: no average yet', txtOf(card().querySelector('.chart-key')));
    const order = [...p.$$('#main [data-fold]')].map(s => s.getAttribute('data-fold'));
    expect(order.join() === 'hist-trend,hist-best,hist-vol,hist-ready,hist-sessions', 'it sits under the 1RM and best-sets cards and above Readiness', order);
    // eight runs: week 1, week 2, half of week 3, the deload, the other half, two easy weeks, this week
    expect(/8 of 8/.test(det()) && /^Build wk 4/.test(det()) && /Week in progress: 1 of 4 sessions so far\./.test(det()) && !p.$('[data-action="vol-close"]'), 'it opens on the latest week, still in progress, with nothing picked', det());
    expect(txtOf(p.$('.vol-detail .pt-title .small')) === `${fd(W0 + 49 * D)} · 1 session`, 'a week of one session shows its one date, not a range', txtOf(p.$('.vol-detail .pt-title')));
    expect(labels.includes('6.2k') && labels.includes('8') && !labels.includes('6180'), 'the last week\'s value is labelled in the scale\'s own form: 6.2k lb, 8 sets', labels);
    expect(rows().slice(1).join(' | ') === 'Squat 3 4,500 | Bench 2 1,680 | Deadlift 0 0 | Accessories 3 – | Total 8 6,180', 'one session: 3 squat sets at 300 x 5, 2 bench sets as lifted (210 x 4), 3 accessory sets with no load; the warm-up, the set with no rep and the set not done left out', rows());
    expect(/Last full week: 26\.5k lb · 32 sets/.test(txtOf(card().querySelector('.fold-sum'))), 'folded, it quotes the last whole training week (week 2: 4 x (3 x 330 x 5 + 1,680) = 26,520)', txtOf(card().querySelector('.fold-sum')));
    // the drawing: one dot per finished week on each chart, a ring and a dashed join for the week in progress, a scale from 0
    expect(dots.length === 14 && rings.length === 2 && dashes.filter(d => d === '3,4').length === 2, 'seven dots and one ring on each chart; the open week is joined by a dashed line', { dots: dots.length, rings: rings.length, dashes });
    expect(ticks.length === 10 && ticks[0] === '0' && ticks[1] === '7.5k' && ticks[4] === '30k' && ticks[5] === '0' && ticks[6] === '10' && ticks[9] === '40', 'each scale runs from 0 in four round steps, just over its highest week: to 30k lb and to 40 sets', ticks);
    // a tap picks the nearest week on either chart
    const xs = dots.slice(0, 7).map(d => d[0]);
    dots.length = 0; labels.length = 0;
    await p.trustedTap('#c-vol-load', [xs[1] + 2, 60]);
    expect(dots.filter(a => a[2] === 7 && Math.abs(a[0] - xs[1]) < 1).length === 2 && labels.includes('26.5k') && labels.includes('32'), 'the picked week is ringed on both charts and labelled with its own value (26.5k lb, 32 sets)', labels);
    expect(det().includes(`${fd(W0 + 7 * D)} – ${fd(W0 + 10 * D)} · 4 sessions`), 'its dates run from its first session to its last', det());
    expect(/^Build wk 2/.test(det()) && /2 of 8/.test(det()) && /4 sessions · in a deficit/.test(det()) && !!p.$('[data-action="vol-close"]'), 'a tap on the second dot picks week 2, and names the deficit it ran under', det());
    expect(rows().slice(1).join(' | ') === 'Squat 12 19,800 | Bench 8 6,720 | Deadlift 0 0 | Accessories 12 – | Total 32 26,520' && /Against Build wk 1, the training week before: load 7% up, the same sets\./.test(det()), 'week 2: its table, and the change against week 1 (24,720 to 26,520)', [rows(), det()]);
    await p.trustedTap('#c-vol-sets', [xs[3] - 1, 40], 500);
    expect(/^Build deload/.test(det()) && /A light week on purpose/.test(det()), 'a tap on the sets chart picks too: the deload, named as a light week', det());
    await p.click('[data-action="vol-step"][data-dir="-1"]');
    expect(/3 of 8/.test(det()) && /^Build wk 3/.test(det()) && /2 sessions/.test(det()) && /Part of a week: it was split or cut short \(an early deload, a restart after time off\), so it is not compared\./.test(det()), 'Earlier: the first half of week 3, a part of a week', det());
    await p.click('[data-action="vol-step"][data-dir="1"]'); await p.click('[data-action="vol-step"][data-dir="1"]');
    expect(/5 of 8/.test(det()) && /Part of a week/.test(det()), 'the half after the deload is a part too', det());
    await p.click('[data-action="vol-step"][data-dir="1"]'); const e1 = det(); await p.click('[data-action="vol-step"][data-dir="1"]'); const e2 = det();
    expect(/6 of 8/.test(e1) && /7 of 8/.test(e2) && /^Easy week/.test(e1) && /^Easy week/.test(e2) && /4 sessions/.test(e1) && /4 sessions/.test(e2), 'a second easy week is a week of its own, not one week of eight sessions', [e1, e2]);
    await p.click('[data-action="vol-step"][data-dir="1"]');
    expect(/8 of 8/.test(det()) && p.$('[data-action="vol-step"][data-dir="1"]').disabled, 'Later stops at the newest week', det());
    // Earlier tapped twice quickly at the same place steps twice (as on the 1RM charts), and so does a second pick
    await p.trustedTap('[data-action="vol-step"][data-dir="-1"]', [80, 500], 500); await p.trustedTap('[data-action="vol-step"][data-dir="-1"]', [80, 500], 120);
    expect(/6 of 8/.test(det()), 'two quick taps on Earlier step two weeks', det());
    await p.trustedTap('#c-vol-load', [xs[0], 60], 500); await p.trustedTap('#c-vol-load', [xs[0] + 1, 60], 120);
    expect(/1 of 8/.test(det()), 'and a chart tapped twice quickly still picks', det());
    await p.click('[data-action="vol-close"]');
    expect(!p.$('[data-action="vol-close"]') && /8 of 8/.test(det()), 'Close goes back to the latest week with nothing picked');
    await p.trustedTap('#c-vol-load', [xs[0], 60], 500); await p.click('#tabbar [data-view="today"]'); await p.click('#tabbar [data-view="history"]');
    expect(!p.$('[data-action="vol-close"]') && /8 of 8/.test(det()), 'leaving History lets go of the week picked');
    expect(JSON.parse(w.raw()).volSel === undefined && !/volSel/.test(w.raw()), 'the pick is never stored');
  } finally { undo(); }
  // eight whole training weeks: the latest four against the four before; an empty log says so
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0, mesoCount: 2 }, {}, {}, (st) => { for (let i = 0; i < 8; i++) volWeek(st, { id: 'a' + i, t0: T0 - (60 - i * 7) * D, week: (i % 4) + 1, w: i < 4 ? 300 : 240, extra: { mesoCount: i < 4 ? 0 : 1 } }); });
  const avgLabels = [], lines = []; let nLine = 0;
  const spyOff = volSpy({ fillText: (t, x) => { if (x !== 4) avgLabels.push(String(t)); }, beginPath: () => { nLine = 0; }, lineTo: () => { nLine++; }, stroke: () => { if (nLine) lines.push(nLine); nLine = 0; } });
  let q; try { q = await w2.tab('A').open(); await q.click('#tabbar [data-view="history"]'); } finally { spyOff(); }
  expect(/4-week average of training weeks/.test(txtOf(q.$('#vol-card .chart-key'))) && /each week/.test(txtOf(q.$('#vol-card .chart-key'))) && avgLabels.includes('21.1k') && avgLabels.includes('32') && !avgLabels.includes('5.3k') && lines.filter(n => n === 4).length === 2 && lines.filter(n => n === 7).length === 2, 'eight whole weeks: the four-week average is the labelled line on both charts (five points, ending at 21.1k lb and 32 sets) over the eight weeks themselves', { avgLabels, lines });
  expect(/Latest 4 training weeks against the 4 before: load 15% down · sets level/.test(txtOf(q.$('#vol-card .trend-gain'))), 'eight whole weeks: 4 x 5,280 = 21,120 against 4 x 6,180 = 24,720, the same 32 sets', txtOf(q.$('#vol-card .trend-gain')));
  expect(/Against Build wk 3, the training week before: /.test(txtOf(q.$('.vol-detail'))) && !/Week in progress/.test(txtOf(q.$('.vol-detail'))), 'the newest week is finished: compared, not in progress', txtOf(q.$('.vol-detail')));
  // weeks out of the ordinary (independent review, 2026-12-15)
  const card = async (program, mod) => { const wx = new World(); seed(wx, program, {}, {}, mod); const px = await wx.tab('A').open(); await px.click('#tabbar [data-view="history"]'); return { det: () => txtOf(px.$('.vol-detail')), sum: txtOf(px.$('#vol-card .fold-sum')), p: px }; };
  // a session re-dated ahead of an earlier day of its week is still the same week
  let v = await card({ blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, (st) => { volWeek(st, { id: 1, t0: W0, week: 1 }); volWeek(st, { id: 2, t0: W0 + 7 * D, week: 2, days: [0, 2, 1, 3] }); });
  expect(/2 of 2/.test(v.det()) && /^Build wk 2/.test(v.det()) && /4 sessions/.test(v.det()) && /Last full week: 24\.7k lb · 32 sets/.test(v.sum), 'days logged out of order (0, 2, 1, 3) are one week of four sessions, not two halves', [v.det(), v.sum]);
  // an early deload has ended and the week it paused is not yet resumed: its first half is a part, not a whole week
  v = await card({ blockIdx: 0, week: 2, dayIdx: 2, macroPos: 0 }, (st) => { volWeek(st, { id: 1, t0: W0, week: 1 }); volWeek(st, { id: 2, t0: W0 + 7 * D, week: 2, days: [0, 1] }); volWeek(st, { id: 3, t0: W0 + 14 * D, week: 2, w: 150, extra: { isDeload: true } }); });
  await v.p.click('[data-action="vol-step"][data-dir="-1"]');
  expect(/2 of 3/.test(v.det()) && /Part of a week/.test(v.det()) && /Last full week: 24\.7k lb/.test(v.sum), 'the half done before an early deload is a part of a week even before the week resumes; the last full week is week 1', [v.det(), v.sum]);
  // a week started again after time off: the half before the break is a part, and the restarted week is compared with week 1
  v = await card({ blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, (st) => { volWeek(st, { id: 1, t0: W0, week: 1 }); volWeek(st, { id: 2, t0: W0 + 7 * D, week: 2, days: [0, 1] }); volWeek(st, { id: 3, t0: W0 + 20 * D, week: 2 }); });
  expect(/3 of 3/.test(v.det()) && /Against Build wk 1, the training week before: load level, the same sets\./.test(v.det()), 'the week started again is compared with week 1, not with the half before the break', v.det());
  await v.p.click('[data-action="vol-step"][data-dir="-1"]');
  expect(/2 of 3/.test(v.det()) && /2 sessions/.test(v.det()) && /Part of a week/.test(v.det()), 'and that half is a part of a week', v.det());
  // a week with a skipped day is a whole week; a second easy week whose first day was skipped does not reopen the first
  v = await card({ blockIdx: 0, week: 1, dayIdx: 1, macroPos: 0, special: { type: 'rest', weeksLeft: 1, resumeDayIdx: 0 } }, (st) => {
    volWeek(st, { id: 1, t0: W0, week: 1, days: [0, 1, 3] }); st.sessions.push({ id: 'vsk1', ts: W0 + 2.5 * D, date: iso(W0 + 2.5 * D), skipped: true, blockIdx: 0, mesoCount: 0, dayIdx: 2, week: 1, exercises: [] });
    volWeek(st, { id: 2, t0: W0 + 7 * D, week: 1, w: 150, extra: { isRest: true, blockName: 'Easy week' } });
    st.sessions.push({ id: 'vsk2', ts: W0 + 14 * D, date: iso(W0 + 14 * D), skipped: true, isRest: true, block: 'rest', blockIdx: 0, mesoCount: 0, dayIdx: 0, week: 1, exercises: [] }); st.sessions.sort((a, b) => a.ts - b.ts); });
  expect(/2 of 2/.test(v.det()) && /^Easy week/.test(v.det()) && /A light week on purpose/.test(v.det()) && !/Week in progress/.test(v.det()), 'the first easy week is finished: a skipped first day of the second does not show it as in progress', v.det());
  await v.p.click('[data-action="vol-step"][data-dir="-1"]');
  expect(/1 of 2/.test(v.det()) && /3 sessions/.test(v.det()) && !/Part of a week/.test(v.det()), 'a week with one day skipped is a whole week of three sessions', v.det());
  // a deload week in progress is open too
  v = await card({ blockIdx: 0, week: 5, dayIdx: 2, macroPos: 0 }, (st) => { volWeek(st, { id: 1, t0: W0, week: 4 }); volWeek(st, { id: 2, t0: W0 + 7 * D, week: 5, w: 150, days: [0, 1], extra: { isDeload: true } }); });
  expect(/2 of 2/.test(v.det()) && /^Build deload/.test(v.det()) && /Week in progress: 2 of 4 sessions so far\./.test(v.det()), 'a deload week two sessions in is a week in progress', v.det());
  // a week only partly run in a deficit says so
  v = await card({ blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, (st) => { volWeek(st, { id: 1, t0: W0, week: 1 }); st.sessions[0].energy = 'deficit'; });
  expect(/4 sessions · partly in a deficit/.test(v.det()), 'one session of four in a deficit: "partly in a deficit"', v.det());
  const w3 = new World(); seed(w3, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const r = await w3.tab('A').open(); await r.click('#tabbar [data-view="history"]');
  expect(/No sessions yet/.test(txtOf(r.$('#vol-card'))) && !r.$('#vol-card canvas'), 'with nothing logged the card says so and draws no chart', txtOf(r.$('#vol-card')));
});
test('Settings ends with the Check for updates button alone (2026-12-15): no build, credit or device lines, and the counts behind them are cleared', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); w.local.set(KEY + '.opens', JSON.stringify({ cold: 6, paint: 144, thaw: 781, thawMs: 45 }));
  const p = await updateTab(w, { v: 'aaaaaa000001' }).open(); await p.click('#tabbar [data-view="settings"]');
  const foot = p.$('#main .set-foot'), text = txtOf(p.$('#main'));
  expect(!!foot && txtOf(foot) === 'Check for updates' && foot.querySelectorAll('button').length === 1 && !!foot.querySelector('button.btn[data-action="check-update"]') && !foot.querySelector('.sm'), 'the footer is one button of the usual size', foot && txtOf(foot));
  expect(!/build [0-9a-f]{4}|Israetel|medical advice|Mid-session returns|Screen: \d/.test(text) && [...p.$$('#main > *')].pop() === foot, 'nothing else is under the last card', text.slice(-160));
  expect(w.local.get(KEY + '.opens') == null, 'the stored counts of mid-session returns are removed at boot', w.local.get(KEY + '.opens'));
  await p.click('[data-action="check-update"]');
  await w.advance(200);
  expect(p.toasted('You have the latest version (build aaaaaa0)'), 'the button still checks, and names the build only in its answer', p.toasts.slice(-2));
});
// ---------- In-session refinements from the reviews of 2026-12-15 (tests named R2) ----------
test('R2: a cut undone by a rating says which way the sets on screen moved; sets easier than planned that cannot go up say so', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green');
  const sq = cur(w).exercises[0], s1 = workIdx(sq)[0], planned = sq.sets[s1].w;
  await logSet(p, 0, s1, { r: sq.sets[s1].reps - 1 }); // one rep short, no rating: a miss, and the fatigue stop cuts the rest
  expect(cur(w).exercises[0].autoStopped === true && workIdx(cur(w).exercises[0]).length === 1, 'a first set one rep short with no rating cuts the remaining sets', workIdx(cur(w).exercises[0]).length);
  p.toasts.length = 0;
  await p.click(`#main button[data-action="rpe"][data-ei="0"][data-si="${s1}"]`); await p.click(p.sheet().querySelector('[data-action="rpe-pick"][data-v="8.5"]'));
  const e = cur(w).exercises[0], next = e.sets[workIdx(e)[1]], shown = next.actualW != null ? next.actualW : next.w;
  expect(!e.autoStopped && workIdx(e).length === sq.sets.filter(x => x.kind === 'work').length && shown < planned && /sets down to/.test(e.adjNote || ''), 'rated 8.5 it stopped short, not a miss: the sets are back, a little lighter, and the note says down', [shown, planned, e.adjNote]);
  expect(!p.toasts.some(t => /remaining sets up to/.test(t)) && p.toasts.some(t => new RegExp(`remaining sets down to ${shown} lb`).test(t)), 'the toast says down too, as the note does (it used to say "up")', p.toasts);
  // the second lift: three sets rated two under the plan, on a load whose next plate step is over the +2.5% cap
  const be = cur(w).exercises[1], bi = workIdx(be), bw = be.sets[bi[0]].w, easy = Math.max(4, be.sets[bi[0]].rpeTarget - 2);
  for (const si of bi.slice(0, 2)) await logSet(p, 1, si, { rpe: easy });
  const b = cur(w).exercises[1], left = b.sets[bi[2]];
  expect(bw < 200 && (left.actualW == null || left.actualW === bw) && /^Easier than planned.*: the weight stays, since the next plate step would pass the \+2\.5% cap\.$/.test(b.adjNote || '') && !/On target/.test(b.adjNote || ''), 'bench sets two under the plan that cannot go up say "easier than planned", not "on target"', [bw, b.adjNote]);
});
test('R2: after the opener the first triple is no cold first set: still two over its aim, it stops the exercise', async () => {
  const w = new World(); seed(w, { blockIdx: 1, week: 3, dayIdx: 0, macroPos: 2 }); const p = await w.tab('A').open(); await start(p, 'green');
  const e0 = cur(w).exercises[0], op = e0.sets.findIndex(x => x.kind === 'single'), t1 = workIdx(e0)[0], n = workIdx(e0).length;
  await logSet(p, 0, op, { rpe: 9.5 });
  const mid = cur(w).exercises[0], x1 = mid.sets[t1], w1 = x1.actualW != null ? x1.actualW : x1.w;
  expect(op >= 0 && w1 < e0.sets[t1].w && !mid.autoStopped, 'an opener at RPE 9.5 brings the triples down and stops nothing', [w1, e0.sets[t1].w]);
  await logSet(p, 0, t1, { rpe: Math.min(10, x1.rpeTarget + 2) });
  const end = cur(w).exercises[0];
  expect(end.autoStopped === true && workIdx(end).length === 1 && end.cut === n - 1 && /Fatigue stop: the last set was RPE/.test(end.adjNote || ''), 'the first triple, already lightened and still two over its aim, ends the exercise (one grinding triple fewer than before)', [end.autoStopped, workIdx(end).length, end.adjNote]);
});
test('R2: a working set removed from an accessory is a set not done: the weight holds, and Undo delete takes the count back', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, {}, { acc: { leg_curl: { weight: 90, reps: 12 }, lat_pulldown: { weight: 120, reps: 12 } } });
  const p = await w.tab('A').open(); await start(p, 'green');
  const ei = cur(w).exercises.findIndex(e => e.ex === 'leg_curl'), idx = workIdx(cur(w).exercises[ei]);
  expect(idx.length === 3 && cur(w).exercises[ei].sets[idx[0]].w === 90, 'leg curl: three sets at 90', idx.length);
  await p.click(`#main button[data-action="edit-sets"][data-ei="${ei}"]`); await w.advance(900);
  await p.click(`#main button.del[data-action="del-set"][data-ei="${ei}"][data-si="${idx[2]}"]`); await w.advance(900);
  expect(cur(w).exercises[ei].del === 1 && workIdx(cur(w).exercises[ei]).length === 2, 'the removed set is counted on the exercise', cur(w).exercises[ei].del);
  await p.click(`#main button[data-action="undo-del"][data-ei="${ei}"]`); await w.advance(900);
  expect(!cur(w).exercises[ei].del && workIdx(cur(w).exercises[ei]).length === 3, 'Undo delete puts the set back and takes the count off', cur(w).exercises[ei].del);
  await p.click(`#main button[data-action="edit-sets"][data-ei="${ei}"]`); await w.advance(900);
  await p.click(`#main button.del[data-action="del-set"][data-ei="${ei}"][data-si="${idx[2]}"]`); await w.advance(900);
  for (const si of workIdx(cur(w).exercises[ei])) await logSet(p, ei, si, { r: 15 });
  await finish(p, 2);
  const S = w.stored(), done = S.sessions[S.sessions.length - 1];
  expect(S.acc.leg_curl.weight === 90 && done.exercises[ei].del === 1, 'two sets at the top of the range with the third removed: the weight holds at 90 (all three done would have made it 95)', [S.acc.leg_curl, done.exercises[ei].del]);
});
test('R2: with no opener the first working set still counts half; a swap after a deficit is chosen keeps the open session as it was; the dial is named when a deficit ends below zero', async () => {
  // Build week 3, squat set 1 one RPE over its aim: the next sets take half the correction, as the engine's own arithmetic gives it
  const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green');
  const sq = cur(w).exercises[0], i0 = workIdx(sq)[0], x0 = sq.sets[i0], st = E.sanitizeState(w.stored(), { trusted: true }), C = E.TUNE.correction;
  await logSet(p, 0, i0, { rpe: x0.rpeTarget + 1 });
  const half = E.liftCorrection([{ w: x0.w, reps: x0.reps, rpe: x0.rpeTarget + 1, first: true, planned: x0.reps }], x0.w, x0.reps, sq.rpeTarget, { down: C.floor, up: C.ceil, inc: st.settings.increment });
  const whole = E.liftCorrection([{ w: x0.w, reps: x0.reps, rpe: x0.rpeTarget + 1, first: false, planned: x0.reps }], x0.w, x0.reps, sq.rpeTarget, { down: C.floor, up: C.ceil, inc: st.settings.increment });
  const nx = cur(w).exercises[0].sets[workIdx(cur(w).exercises[0])[1]], shown = nx.actualW != null ? nx.actualW : nx.w;
  expect(half.conf === 0.5 && shown === E.correctedLoad(st, half.w, x0.w, C.ceil) && shown > E.correctedLoad(st, whole.w, x0.w, C.ceil) && shown < x0.w, 'a first set one RPE over moves the next set half way (a session with no opener)', { shown, half: Math.round(half.w), whole: Math.round(whole.w), plan: x0.w });
  // the session was opened at maintenance; a deficit chosen now waits for the next session, also for an exercise swapped in
  const n1 = workIdx(cur(w).exercises[1]).length;
  await p.click('#tabbar [data-view="program"]'); await p.change('#energy', 'deficit'); await p.click('#tabbar [data-view="today"]');
  const sw = p.$('select[data-action="swap"][data-ei="1"]'), other = sw && [...sw.querySelectorAll('option')].map(o => o.value).find(v => v && v !== cur(w).exercises[1].ex);
  expect(!!sw && !!other, 'the second lift offers a swap');
  await p.change(sw, other);
  expect(cur(w).exercises[1].ex === other && workIdx(cur(w).exercises[1]).length === n1 && !cur(w).energy && w.stored().settings.energy === 'deficit', 'the swapped-in exercise has the sets the session opened with, not the deficit\'s one fewer', [n1, workIdx(cur(w).exercises[1]).length]);
  // a deficit ended with the dial below zero says the dial is still down
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0, volumeDial: -1 }, { energy: 'deficit' }); const q = await w2.tab('A').open();
  await q.click('#tabbar [data-view="program"]'); await q.change('#energy', '');
  expect(/^Eating set to maintenance: the plan as written\. The volume dial is still at -1: raise it here once you feel recovered\.$/.test(w2.stored().log[0].msg) && !w2.stored().program.easeBack, 'the log names the dial left at -1 (nothing was trained in this deficit, so nothing is eased)', w2.stored().log[0].msg);
  const w3 = new World(); seed(w3, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, { energy: 'deficit' }); const r = await w3.tab('A').open();
  await r.click('#tabbar [data-view="program"]'); await r.change('#energy', '');
  expect(w3.stored().log[0].msg === 'Eating set to maintenance: the plan as written.', 'and says nothing about the dial when it is at 0', w3.stored().log[0].msg);
});
// ---- 2026-12-21: sustainable sets and each variation's own ratio, as the app shows and stores them ----
test('SUS: each set shows its own rising target, on-target ratings keep the weight, and a removed set renumbers the rest', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 4, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open();
  const plan0 = E.buildSession(w.stored(), 'full').exercises[0], pw = plan0.sets.filter(x => x.kind === 'work');
  expect(pw.length === 4 && pw[0].reps === 6 && pw[3].rpeTarget > pw[0].rpeTarget && pw[3].rpeTarget <= 9 && /^6 reps a set, not 7: effort climbs set by set/.test(plan0.note || ''), 'Build week 4 squat for a 365 max: 4 x 6, not 4 x 7, the last set at RPE 9 or under, and a note says why', [pw.map(x => [x.reps, x.rpeTarget]), plan0.note]);
  expect(new RegExp(`RPE ~${pw[0].rpeTarget} rising to ${pw[3].rpeTarget}`).test(txtOf(p.$('#main .pv-list'))), 'Today\'s preview gives the first and the last target', txtOf(p.$('#main .pv-list')).slice(0, 200));
  await start(p, 'green');
  const ex = () => cur(w).exercises[0], wi = () => workIdx(ex()), sets = () => wi().map(i => ex().sets[i]);
  const shown = () => [...p.$$('#main .ex[data-ei="0"] button.rpe')].map(txtOf);
  expect(JSON.stringify(shown()) === JSON.stringify(pw.map(x => `~${x.rpeTarget}`)) && new RegExp(`aim RPE ${pw[0].rpeTarget} rising to ${pw[3].rpeTarget}`).test(txtOf(p.$('#main .ex[data-ei="0"] .meta'))) && /6 reps a set, not 7/.test(txtOf(p.$('#main .ex[data-ei="0"]'))), 'the session shows each set\'s own target, the range in the header and the note', [shown(), txtOf(p.$('#main .ex[data-ei="0"] .meta'))]);
  expect(JSON.stringify(sets().map(x => x.rise || 0)) === '[0,0.5,1,1.5]', 'each work set is stored with the rise it is read against', sets().map(x => x.rise));
  const w0 = sets()[0].w;
  await logSet(p, 0, wi()[0], { rpe: pw[0].rpeTarget }); await logSet(p, 0, wi()[1], { rpe: pw[1].rpeTarget });
  expect(sets().slice(2).every(x => (x.actualW != null ? x.actualW : x.w) === w0) && /^On target/.test(ex().adjNote || ''), 'two sets rated on their own targets leave the weight alone and read "On target"', [ex().adjNote, sets().map(x => x.actualW)]);
  // remove the third set: the fourth becomes the third, with the third's rise and target; Undo puts both back
  await p.click(`#main .ex[data-ei="0"] [data-action="edit-sets"]`);
  await p.click(`#main button.del[data-action="del-set"][data-ei="0"][data-si="${wi()[2]}"]`);
  expect(sets().length === 3 && sets()[2].rise === 1 && sets()[2].rpeTarget === pw[2].rpeTarget, 'after a set is removed the next one takes its place in the count: its rise and its target', sets().map(x => [x.rise, x.rpeTarget]));
  await p.click('#main [data-action="undo-del"][data-ei="0"]');
  expect(JSON.stringify(sets().map(x => x.rise || 0)) === '[0,0.5,1,1.5]' && sets()[3].rpeTarget === pw[3].rpeTarget && sets()[2].rpeTarget === pw[2].rpeTarget, 'Undo puts the set back and the count with it', sets().map(x => [x.rise, x.rpeTarget]));
});
test('RAT: a missed overhead press lowers its own ratio, the session keeps the multiplier it was read with, and Program says so', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 3, macroPos: 0 }); const p = await w.tab('A').open();
  await p.click('#tabbar [data-view="program"]');
  expect(!p.$('.ratio-note'), 'with every variation on the table\'s share, Program lists none');
  await p.click('#tabbar [data-view="today"]');
  await start(p, 'green');
  const ei = cur(w).exercises.findIndex(e => e.ex === 'ohp'), wi = workIdx(cur(w).exercises[ei]), x0 = cur(w).exercises[ei].sets[wi[0]], wBefore = x0.w;
  expect(ei >= 0 && wi.length >= 3 && cur(w).exercises[ei].mult === undefined, 'the overhead press opens on the catalog\'s multiplier', [ei, wi.length]);
  for (const e2 of cur(w).exercises.map((e, i) => i).filter(i => i !== ei && cur(w).exercises[i].lift)) for (const si of workIdx(cur(w).exercises[e2])) await logSet(p, e2, si, { rpe: cur(w).exercises[e2].sets[si].rpeTarget });
  await logSet(p, ei, wi[0], { rpe: x0.rpeTarget });
  await logSet(p, ei, wi[1], { r: x0.reps - 1, rpe: 10 });
  expect(cur(w).exercises[ei].autoStopped === true, 'the missed second set stops the exercise, as before', cur(w).exercises[ei].adjNote);
  await finish(p, 2);
  const S = w.stored(), last = S.sessions[S.sessions.length - 1], oe = last.exercises.find(e => e.ex === 'ohp'), f = S.ratio && S.ratio.ohp && S.ratio.ohp.f;
  expect(f < 1 && f >= 0.95 && S.lifts.bench.oneRM === 255, 'saving the session lowers the overhead press\'s own ratio (5% at most) and leaves the bench max alone', [S.ratio, S.lifts.bench.oneRM]);
  expect(oe.mult === Math.round(0.62 * f * 10000) / 10000 && (last.calibLines || []).some(l => /^Overhead Press: now loaded as \d+% of your bench, was 62%/.test(l)) && S.log.some(l => /^Overhead Press: now loaded as/.test(l.msg)), 'the session keeps the multiplier it was read with, and the log says what changed', [oe.mult, last.calibLines]);
  await p.click('#tabbar [data-view="program"]');
  expect(/^Loaded from your own sets: Overhead Press \d+% of your bench \(the table says 62%\)\./.test(txtOf(p.$('.ratio-note'))), 'Program\'s Exercise choices card lists the ratio that differs from the table', txtOf(p.$('.ratio-note')));
  const st2 = E.sanitizeState(JSON.parse(JSON.stringify(S)), { trusted: true }); Object.assign(st2.program, { week: 3, dayIdx: 3 });
  const next = E.buildSession(st2, 'full').exercises.find(e => e.ex === 'ohp');
  expect(next.sets.find(x => x.kind === 'work').w < wBefore && JSON.stringify(st2.ratio) === JSON.stringify(S.ratio), 'the same day planned again is lighter, and the stored ratio survives a reload', [wBefore, next.sets.find(x => x.kind === 'work').w]);
});
test('SUS: the bonus-rep mark follows the last set into the plan tables and the check-in', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open();
  const pw = E.buildSession(w.stored(), 'full').exercises[0].sets.filter(x => x.kind === 'work');
  expect(pw[pw.length - 1].plus > 0 && !pw[0].plus && /3 × 8\+/.test(txtOf(p.$('#main .pv-list .pv-row'))), 'Build week 1: the + is on the last set, and Today\'s preview still shows 3 × 8+', txtOf(p.$('#main .pv-list .pv-row')));
  await p.click('#tabbar [data-view="program"]');
  expect(/3×8\+/.test(txtOf([...p.$$('[data-fold="prog-week"] details')][0].querySelector('tr'))), 'the Program tab\'s week plan shows it too', txtOf([...p.$$('[data-fold="prog-week"] details')][0].querySelector('tr')));
  await p.click('#tabbar [data-view="today"]');
  await checkin(p, 'green');
  expect(/A \+ on the last set means bonus reps if it still moves well\./.test(txtOf(p.$('#main'))), 'a green check-in says where the bonus reps are', txtOf(p.$('#main .card p')));
  await p.click('[data-action="start-session"]');
  const si = cur(w).exercises[0].sets.findIndex(x => x.plus > 0), lastWork = workIdx(cur(w).exercises[0]).slice(-1)[0];
  expect(si === lastWork && /bonus reps/.test(p.$(`#main .ex[data-ei="0"] .set[data-si="${si}"]`).innerHTML) && p.$(`#r-0-${si}`).getAttribute('placeholder') === `${pw[0].reps}+`, 'in the session the last work set is the bonus set, its reps field reading "8+"', [si, lastWork]);
});
test('RAT: editing the session that moved a ratio re-reads it from where the block began (no second helping)', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 3, macroPos: 0 }); const p = await w.tab('A').open();
  await start(p, 'green');
  const ei = cur(w).exercises.findIndex(e => e.ex === 'ohp'), wi = workIdx(cur(w).exercises[ei]), x0 = cur(w).exercises[ei].sets[wi[0]], t1 = cur(w).exercises[ei].sets[wi[1]].rpeTarget;
  await logSet(p, ei, wi[0], { rpe: x0.rpeTarget });
  await logSet(p, ei, wi[1], { r: x0.reps - 2, rpe: 10 });
  await finish(p, 2);
  if (p.$('[data-action="dismiss-report"]')) await p.click('[data-action="dismiss-report"]');
  const S = w.stored(), id = S.sessions[S.sessions.length - 1].id, f = S.ratio.ohp && S.ratio.ohp.f;
  expect(f < 1 && S.ratio.ohp.base === undefined, 'the missed overhead press lowered its ratio inside this block', S.ratio);
  // the second set was a typo: all its reps were done, at the planned effort
  await p.click('#tabbar [data-view="history"]');
  await openRow(p, id);
  await p.click(`[data-action="edit-session"][data-id="${id}"]`);
  await p.change(`#r-${ei}-${wi[1]}`, String(x0.reps));
  await p.click(`#main button[data-action="rpe"][data-ei="${ei}"][data-si="${wi[1]}"]`);
  await p.click(p.sheet().querySelector(`[data-action="rpe-pick"][data-v="${t1}"]`));
  await p.click('[data-action="edit-save"]');
  if (p.$('#overlay [data-action="check-keep"]')) { await p.click('#overlay [data-action="check-keep"]'); await p.click('[data-action="edit-save"]'); }
  const T = w.stored(), es = T.sessions.find(x => x.id === id), oe = es.exercises.find(e => e.ex === 'ohp');
  expect(es.edited && !(T.ratio && T.ratio.ohp) && oe.mult === undefined, 'with the miss corrected the replay starts from the block\'s own ratios: the overhead press is back on the table\'s share, and the session says so', [T.ratio, oe.mult]);
});
test('REV: a Peak session gets no rise when a set is removed, the post screen previews through the ratios, and Undo takes a ratio back', async () => {
  // Peak week 1: three triples on one target. Removing the last set and putting it back leaves them flat.
  const w = new World(); seed(w, { blockIdx: 2, week: 1, dayIdx: 0, macroPos: 4 }); const p = await w.tab('A').open();
  await start(p, 'green');
  const sets = () => workIdx(cur(w).exercises[0]).map(i => cur(w).exercises[0].sets[i]), t0 = sets().map(x => x.rpeTarget);
  expect(sets().length >= 2 && sets().every(x => !(x.rise > 0)) && new Set(t0).size === 1, 'Peak sets open flat: one target, no rise', sets().map(x => [x.rpeTarget, x.rise]));
  await p.click(`#main .ex[data-ei="0"] [data-action="edit-sets"]`);
  await p.click(`#main button.del[data-action="del-set"][data-ei="0"][data-si="${workIdx(cur(w).exercises[0]).slice(-1)[0]}"]`);
  await p.click('#main [data-action="undo-del"][data-ei="0"]');
  expect(JSON.stringify(sets().map(x => x.rpeTarget)) === JSON.stringify(t0) && sets().every(x => !(x.rise > 0)) && !/rising to/.test(txtOf(p.$('#main .ex[data-ei="0"] .meta'))), 'after a delete and its Undo they are still flat (the app used to give them a rise the plan never had)', sets().map(x => [x.rpeTarget, x.rise]));
  // A lifter whose close-grip runs at 90% of the table: a day lifted on target previews no max change, as saving then does.
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 3, dayIdx: 3, macroPos: 0 }, null, { ratio: { close_grip: { f: 0.9, n: 3, base: 0.9 } } }); const q = await w2.tab('A').open();
  await start(q, 'green');
  expect(cur(w2).exercises[0].ex === 'close_grip' && cur(w2).exercises[0].mult === Math.round(0.9 * 0.9 * 10000) / 10000, 'the close-grip opens on the lifter\'s own multiplier', cur(w2).exercises[0].mult);
  for (const ei of [0, 1]) for (const si of workIdx(cur(w2).exercises[ei])) await logSet(q, ei, si, { rpe: cur(w2).exercises[ei].sets[si].rpeTarget });
  await q.click('[data-action="finish-lifting"]'); if (q.$('[data-action="finish-confirm"]')) await q.click('[data-action="finish-confirm"]');
  await q.click('[data-action="post-diff"][data-v="2"]');
  expect(!q.$('#main .post-move'), 'the post screen shows no arrow to a lower bench max (it used to preview 255 down to 242.5)', txtOf(q.$('#main')).slice(0, 300));
  await q.click('[data-action="post-next"]');
  expect(w2.stored().lifts.bench.oneRM === 255 && w2.stored().ratio.close_grip.f === 0.9, 'and saving leaves the bench max and the ratio where they were', [w2.stored().lifts.bench.oneRM, w2.stored().ratio]);
  // A past session logged with missed overhead press reps moves the ratio; Undo takes the session and the ratio back.
  const w3 = new World(); seed(w3, { blockIdx: 0, week: 3, dayIdx: 3, macroPos: 0 }); const r = await w3.tab('A').open();
  await r.click('[data-action="backfill-open"]'); await r.change('#bf-date', iso(w3.now - 2 * 864e5)); await r.click('[data-action="backfill-start"]');
  const ei = cur(w3).exercises.findIndex(e => e.ex === 'ohp'), wi = workIdx(cur(w3).exercises[ei]), x0 = cur(w3).exercises[ei].sets[wi[0]];
  await logSet(r, ei, wi[0], { rpe: x0.rpeTarget }); await logSet(r, ei, wi[1], { r: x0.reps - 2, rpe: 10 });
  await finish(r, 2);
  expect(w3.stored().sessions.length === 1 && w3.stored().ratio.ohp && w3.stored().ratio.ohp.f < 1, 'the past session lowered the overhead press ratio', w3.stored().ratio);
  await r.click('[data-action="undo"]');
  expect(w3.stored().sessions.length === 0 && !w3.stored().ratio.ohp, 'Undo removes the session and what it taught the ratio', w3.stored().ratio);
});
// The plan wrote the bottom of an accessory's range every session and a tick logged just that, so a lifter who did what
// was written never earned more weight (the owner's log of 2026-12-18: every accessory set at 12). The reps now climb from session to session.
test('ACC: an accessory\'s planned reps climb its range', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, { acc: { lat_pulldown: { weight: 140, updated: iso(T0 - 3 * 864e5), reps: 12, goal: 14 }, leg_curl: { weight: 45, updated: iso(T0 - 3 * 864e5), reps: 12 } } });
  const p = await w.tab('A').open();
  expect(/Lat Pulldown\s*3 × 14–15/.test(txtOf(p.$('#main .hero .pv-list'))) && /Leg Curl\s*3 × 12–17/.test(txtOf(p.$('#main .hero .pv-list'))), 'Today shows the reps to aim for and the reps that earn weight', txtOf(p.$('#main .hero .pv-list')).slice(0, 400));
  await start(p, 'green');
  const at = (ex) => cur(w).exercises.findIndex(e => e.ex === ex), lat = at('lat_pulldown'), curl = at('leg_curl');
  expect(p.$(`#r-${lat}-0`).getAttribute('placeholder') === '14' && /14–15 reps; all at 15 adds weight/.test(txtOf(p.$(`#main .ex[data-ei="${lat}"] .meta`))), 'the session plans them on the set', txtOf(p.$(`#main .ex[data-ei="${lat}"]`)).slice(0, 200));
  for (const si of workIdx(cur(w).exercises[lat])) await logSet(p, lat, si, { rpe: 8 });
  expect(cur(w).exercises[lat].sets.every(x => x.actualReps === 14), 'a tick logs them', cur(w).exercises[lat].sets.map(x => x.actualReps));
  for (const si of workIdx(cur(w).exercises[curl])) await logSet(p, curl, si);
  await p.click(`[data-action="rpe"][data-ei="${curl}"][data-si="1"]`); await p.click('[data-action="rpe-pick"][data-v="9"]'); // an accessory is rated from its own button
  await finish(p, 2);
  expect(w.stored().acc.lat_pulldown.goal === 15 && w.stored().acc.lat_pulldown.weight === 140, 'saving asks for one more next time', w.stored().acc.lat_pulldown);
  expect(w.stored().acc.leg_curl.weight === 45 && !('goal' in w.stored().acc.leg_curl), 'a set rated 9 keeps the reps where they were', w.stored().acc.leg_curl);
  // An edit re-reads the goal from the corrected set.
  const sid = w.stored().sessions[w.stored().sessions.length - 1].id;
  await p.click('#tabbar [data-view="history"]'); await openRow(p, sid);
  await p.click(`[data-action="edit-session"][data-id="${sid}"]`); await p.change(`#r-${lat}-1`, '13'); await p.click('[data-action="edit-save"]');
  expect(w.stored().acc.lat_pulldown.goal === 12 || !('goal' in w.stored().acc.lat_pulldown), 'a set corrected to one short takes the goal back under what it made', w.stored().acc.lat_pulldown);
});
// ---- 2026-12-22, the review of the app's side of the training rules (AP) ----
test('AP: a layoff card waits for its answer before a session opens', async () => {
  for (const act of ['layoff-ease', 'layoff-skip']) {
    const w = new World(); seed(w, { blockIdx: 0, week: 4, dayIdx: 1, macroPos: 0 }, null, { sessions: [pastSess('s_a', T0 - 16 * 864e5, 4, 0, { mode: 'full', readiness: null })] });
    const p = await w.tab('A').open();
    await p.click('[data-action="checkin"]');
    expect(!p.$('[data-action="ci-submit"]') && !!p.$('[data-action="layoff-ease"]') && !cur(w), `[${act}] the card stays and no check-in opens`, txtOf(p.$('#main')).slice(0, 120));
    await p.click(`[data-action="${act}"]`); await start(p, 'green');
    expect(!!cur(w) && cur(w).week === (act === 'layoff-ease' ? 1 : 4), `[${act}] once answered the session opens, as chosen`, cur(w) && cur(w).week);
  }
  const v = new World(); seed(v, { blockIdx: 0, week: 4, dayIdx: 1, macroPos: 0 }, null, { sessions: [pastSess('s_a', T0 - 16 * 864e5, 4, 0, { mode: 'full', readiness: null })] });
  const q = await v.tab('A').open(); await q.click('[data-action="backfill-open"]'); await q.click('[data-action="backfill-start"]');
  expect(!!cur(v) && cur(v).backfill, 'a past session can still be logged: it may be what closes the gap');
});
test('AP: an easy week put in by hand clears the fatigue window', async () => {
  const reds = [0, 1].map(d => pastSess('s_r' + d, T0 - (3 - d) * 864e5, 2, d, { mode: 'light' }));
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 2, macroPos: 0, flags: { squat: 2, bench: 0, deadlift: 0 }, readinessLowWeeks: 1, calibDrops: { squat: 1 } }, null, { sessions: reds });
  const p = await w.tab('A').open(); await p.click('#tabbar [data-view="program"]'); await p.click('[data-action="rest-now-confirm"]'); await p.click('[data-action="rest-now"]');
  const P = w.stored().program;
  expect(P.special.type === 'rest' && P.chronicSince > reds[1].ts && P.readinessLowWeeks === 0 && !Object.keys(P.calibDrops).length && P.flags.squat === 1 && P.blockClean !== false, 'the days before it are behind the window; the block stays clean', P);
  await p.click('#tabbar [data-view="today"]');
  for (let i = 0; i < 6; i++) { w.now += 864e5; await start(p, 'green'); await finish(p, 2); }
  expect(w.stored().program.week === 3 && !w.stored().program.pendingDeload, 'the two reds before it do not ask for a deload after it', { P: w.stored().program, log: w.stored().log.slice(0, 5) });
});
test('AP: Restore, then the typo fixed: the fatigue stop works again', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green');
  const e = () => cur(w).exercises[0], wi = () => workIdx(e()), n0 = wi().length, a = wi();
  await logSet(p, 0, a[0], { rpe: e().sets[a[0]].rpeTarget }); await logSet(p, 0, a[1], { r: 5, rpe: 10 });
  expect(e().autoStopped && wi().length === 2, 'the typo stops the exercise', wi().length);
  await p.click('[data-action="restore-sets"][data-ei="0"]');
  expect(wi().length === n0 && e().autoStopped, 'Restore brings the sets back, and the standing stop does not cut them again');
  await p.change(`#r-0-${a[1]}`, String(e().sets[a[1]].reps)); await p.click(`[data-action="rpe"][data-ei="0"][data-si="${a[1]}"]`); await p.click(`[data-action="rpe-pick"][data-v="${e().sets[a[1]].rpeTarget}"]`);
  expect(!e().autoStopped && wi().length === n0, 'fixed: no stop stands', e().autoStopped);
  await logSet(p, 0, a[2], { r: 4, rpe: 10 });
  expect(e().autoStopped && wi().length === 3, 'a real miss on the next set stops it', wi().length);
});
test('AP: a Training Max or max raised mid-session keeps the last set under its cap', async () => {
  for (const [what, sel, val] of [['TM 92.5%', '[data-setting="tmPct"]', '0.925'], ['a max raised', '[data-setting="1rm:squat"]', '385']]) {
    const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0, setAdj: { squat: 1, bench: 0, deadlift: 0, acc: 0 } }); const p = await w.tab('A').open(); await start(p, 'green');
    const before = cur(w).exercises[0].plannedW;
    await p.click('#tabbar [data-view="settings"]'); await p.change(sel, val);
    const s = cur(w), plan = E.buildSession(w.stored(), 'full').exercises;
    const pick = (e) => e.sets.filter(x => x.kind === 'work').map(x => [x.w, x.reps, x.rpeTarget, x.rise || 0, x.plus || 0].join('/')).join(' ');
    expect(s.exercises[0].plannedW > before && pick(s.exercises[0]) === pick(plan[0]), `${what}: an exercise not started is the plan's own, reps and targets with the weight`, [pick(s.exercises[0]), pick(plan[0])]);
    expect(s.exercises.filter(e => e.lift).every(e => e.sets.filter(x => x.kind === 'work').every(x => x.rpeTarget <= 9)), `${what}: no set is planned past RPE 9`, s.exercises.filter(e => e.lift).map(pick));
  }
});
test('AP: a max changed mid-session that rounds to the same bar weight still takes the plan\'s reps', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 4, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green');
  const pick = (e) => e.sets.filter(x => x.kind === 'work').map(x => [x.w, x.reps, x.rpeTarget, x.rise || 0].join('/')).join(' '); let hit = 0, bad = null;
  await p.click('#tabbar [data-view="settings"]');
  for (let v = 255; v >= 240; v -= 2.5) { const was = cur(w).exercises[1]; await p.change('[data-setting="1rm:bench"]', String(v)); const now = cur(w).exercises[1], plan = E.buildSession(w.stored(), 'full').exercises[1];
    if (now.plannedW === was.plannedW && now.sets.slice(-1)[0].reps !== was.sets.slice(-1)[0].reps) hit++; if (pick(now) !== pick(plan)) bad = bad || [v, pick(now), pick(plan)]; }
  expect(!bad && hit > 0, 'the open session follows the plan at every max, the ones that move only the reps included', bad || hit);
});
test('AP: sets that come back are the plan\'s own, the bonus set included', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green');
  const e = () => cur(w).exercises[0], sig = () => e().sets.filter(x => x.kind === 'work').map(x => [x.w, x.reps, x.rpeTarget, x.rise || 0, x.plus || 0, !!x.ind].join('/')).join(' '), plan = sig(), a = workIdx(e());
  expect(/\/[12]\/true$/.test(plan), 'the fixture: a bonus set last', plan);
  await logSet(p, 0, a[0], { r: 5, rpe: 10 }); expect(workIdx(e()).length === 1, 'a typo cuts the rest');
  await p.change(`#r-0-${a[0]}`, String(e().sets[a[0]].reps)); await p.click(`[data-action="rpe"][data-ei="0"][data-si="${a[0]}"]`); await p.click(`[data-action="rpe-pick"][data-v="${e().sets[a[0]].rpeTarget}"]`);
  expect(sig() === plan, 'corrected: every set is back as planned', { got: sig(), plan });
  await p.click('[data-action="edit-sets"][data-ei="0"]'); await p.click(`button.del[data-action="del-set"][data-ei="0"][data-si="${a[2]}"]`); await p.click('[data-action="undo-del"][data-ei="0"]');
  expect(sig() === plan, 'a set taken out and put back too', { got: sig(), plan });
});
test('AP: what the screens say matches the plan', async () => {
  // This week's sets, trimmed: no earned set is counted on the days still to come.
  const w = new World(); seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0, pendingDeload: true, setAdj: { squat: 1, bench: 1, deadlift: 1, acc: 0 } }); const p = await w.tab('A').open();
  const st = w.stored(), n = { squat: 0, bench: 0, deadlift: 0 }; for (let d = 0; d < 4; d++) { st.program.dayIdx = d; for (const e of E.buildSession(st, 'trim').exercises) if (e.lift && E.EX[e.ex].mult >= 0.8) n[e.lift] += e.sets.filter(x => x.kind === 'work').length; }
  const shown = Array.from(p.$$('[data-fold="today-week"] .kpi .v')).map(x => parseInt(txtOf(x), 10));
  expect(JSON.stringify(shown) === JSON.stringify([n.squat, n.bench, n.deadlift]), 'This week counts the trimmed sessions that will run', { shown, n });
  // A max set by hand moves that lift's own starting point only.
  const v = new World(); seed(v, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, null, (s) => { s.lifts.squat.beganRM = 355; s.lifts.squat.blockStartRM = 355; }); const q = await v.tab('A').open();
  await q.click('#tabbar [data-view="settings"]'); await q.change('[data-setting="1rm:bench"]', '260'); await q.click('#tabbar [data-view="program"]');
  expect(/Squat \+10 .* Bench level/.test(txtOf(q.$('.block-moves'))), 'Program still shows what the squat gained this block', txtOf(q.$('.block-moves')));
  // Undo of a skip leaves alone an accessory weight set by hand since.
  const u = new World(); seed(u, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, { acc: { lat_pulldown: { weight: 100, updated: null, reps: 12 } } }); const r = await u.tab('A').open(); await skipDay(r);
  await r.click('#tabbar [data-view="settings"]'); await r.change('#acc-lat_pulldown', '140'); await r.click('#tabbar [data-view="today"]');
  expect(!r.$('[data-action="undo"]') && u.stored().acc.lat_pulldown.weight === 140, 'the Undo that would have put 100 back is gone', u.stored().acc);
});
test('AP: odd orders of ticks, cuts and removals leave the exercise whole', async () => {
  // The last working set taken out while the opener stays: this threw halfway, with the set gone from the screen's state and not from storage.
  const w = new World(); seed(w, { blockIdx: 1, week: 3, dayIdx: 0, macroPos: 2 }); const p = await w.tab('A').open(); await start(p, 'green');
  const e = () => cur(w).exercises[0], op = e().sets.findIndex(x => x.kind === 'single'), a = workIdx(e());
  await logSet(p, 0, op, { rpe: 8 });
  for (let k = a.length - 1; k >= 0; k--) { p.world.perf += 5000; await p.click('[data-action="edit-sets"][data-ei="0"]'); await p.click(`button.del[data-action="del-set"][data-ei="0"][data-si="${a[k]}"]`); }
  expect(workIdx(e()).length === 0 && e().del === a.length && e().sets[op].done, 'every triple is taken out, and stored; the opener stays', e().sets.map(x => x.kind));
  // The bonus set lifted first, then a stop, then Restore: still one bonus set.
  const v = new World(); seed(v, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const q = await v.tab('A').open(); await start(q, 'green');
  const f = () => cur(v).exercises[0], b = workIdx(f());
  await logSet(q, 0, b[2], { rpe: 7 }); await logSet(q, 0, b[0], { r: 5, rpe: 10 }); await q.click('[data-action="restore-sets"][data-ei="0"]');
  const plus = f().sets.filter(x => x.kind === 'work' && x.ind);
  expect(workIdx(f()).length === 3 && plus.length === 1 && plus[0].done, 'one bonus set, the one already lifted', f().sets.filter(x => x.kind === 'work').map(x => [x.done, x.ind, x.plus]));
});
test('AP: the lines a mutation run found without a test', async () => {
  // The post screen reads the day through the ratios saving will leave, as History then does.
  let amber = null, seen = 0;
  for (const off of [1, 1.5]) for (const week of [2, 3]) {
    const w = new World(); seed(w, { blockIdx: 0, week, dayIdx: 3, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green');
    for (const ei of [0, 1]) for (const si of workIdx(cur(w).exercises[ei])) { const x = cur(w).exercises[ei].sets[si]; if (x && !x.done) await logSet(p, ei, si, { rpe: Math.min(9.5, x.rpeTarget + off) }); }
    await p.click('[data-action="finish-lifting"]'); if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]'); await p.click('[data-action="post-diff"][data-v="2"]');
    const box = p.$('#main .post-est'), was = w.stored().lifts.bench.oneRM; seen++;
    const shown = box ? Number((/~(\d+)/.exec(txtOf(box)) || [])[1]) : null;
    await p.click('[data-action="post-next"]'); const s = w.stored().sessions[0], est = E.sessionEstimate(s, 'bench', was); // History's reading of the logged session, with the multipliers saving left on it
    if (!est || Math.round(est.est) !== shown) amber = amber || { off, week, shown, est: est && est.est };
  }
  expect(!amber && seen === 4, 'the estimate shown before saving is the one History shows after it', amber);
  // Program: the week's sets and its plan table, trimmed while a deload suggestion stands; an accessory's goal in the table.
  const w1 = new World(); seed(w1, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0, pendingDeload: true, setAdj: { squat: 1, bench: 0, deadlift: 0, acc: 0 } }, null, { acc: { lat_pulldown: { weight: 140, updated: null, reps: 12, goal: 14 } } });
  const p1 = await w1.tab('A').open(); await p1.click('#tabbar [data-view="program"]');
  expect(/Squat pattern8 \/ 14 sets/.test(txtOf(p1.$('[data-fold="prog-sets"]')).replace(/\s*\/\s*/g, ' / ')), 'Program counts the trimmed week (8, not 9)', txtOf(p1.$('[data-fold="prog-sets"]')).slice(0, 120));
  expect(/Lat Pulldown\s*3×14–15/.test(txtOf(p1.$('#main'))), 'and its week plan shows the reps to aim for');
  // An edit that only changes an accessory's rating re-reads its goal; one of a session from before an easing back does not bring the goal back.
  for (const eased of [false, true]) {
    const w2 = new World(); seed(w2, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, { acc: { lat_pulldown: { weight: 140, updated: null, reps: 12, goal: 13 } } }); const p2 = await w2.tab('A').open(); await start(p2, 'green');
    const at = cur(w2).exercises.findIndex(e => e.ex === 'lat_pulldown'); for (const si of workIdx(cur(w2).exercises[at])) await logSet(p2, at, si); await finish(p2, 2);
    expect(w2.stored().acc.lat_pulldown.goal === 14, 'the fixture: 13s done, 14 next', w2.stored().acc.lat_pulldown);
    if (eased) { w2.now += 9 * 864e5; const q2 = await w2.tab('A').open(); await q2.click('[data-action="layoff-ease"]'); expect(!('goal' in w2.stored().acc.lat_pulldown), 'easing back in starts the range again'); await redo(q2); } else await redo(p2);
    async function redo(pg) { const sid = w2.stored().sessions[0].id; await pg.click('#tabbar [data-view="history"]'); await openRow(pg, sid); await pg.click(`[data-action="edit-session"][data-id="${sid}"]`); await pg.click(`[data-action="rpe"][data-ei="${at}"][data-si="0"]`); await pg.click('[data-action="rpe-pick"][data-v="9"]'); await pg.click('[data-action="edit-save"]'); }
    expect(eased ? !('goal' in w2.stored().acc.lat_pulldown) : w2.stored().acc.lat_pulldown.goal === 13, eased ? 'an edit of the session before it leaves it there' : 'a set corrected to RPE 9 keeps the reps where they were', w2.stored().acc.lat_pulldown);
  }
  // A max changed before the opener: its weight and target follow the plan with the triples.
  const w3 = new World(); seed(w3, { blockIdx: 1, week: 3, dayIdx: 0, macroPos: 2 }); const p3 = await w3.tab('A').open(); await start(p3, 'green');
  await p3.click('#tabbar [data-view="settings"]'); await p3.change('[data-setting="1rm:squat"]', '345');
  const op = (e) => { const x = e.sets.find(y => y.kind === 'single'); return [x.w, x.rpeTarget].join('@'); }, plan = E.buildSession(w3.stored(), 'full').exercises[0];
  expect(op(cur(w3).exercises[0]) === op(plan), 'the opener is the plan\'s own at the new max', [op(cur(w3).exercises[0]), op(plan)]);
  // The Eating setting changed with a session open: what a later change rebuilds still follows the setting the session opened under.
  const w4 = new World(); seed(w4, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }); const p4 = await w4.tab('A').open(); await start(p4, 'green'); const n4 = workIdx(cur(w4).exercises[0]).length;
  await p4.click('#tabbar [data-view="program"]'); await p4.change('#energy', 'deficit'); expect(w4.stored().settings.energy === 'deficit', 'the setting is changed'); await p4.click('#tabbar [data-view="settings"]'); await p4.change('[data-setting="1rm:squat"]', '375');
  const fed = E.buildSession(Object.assign({}, w4.stored(), { settings: Object.assign({}, w4.stored().settings, { energy: '' }) }), 'full').exercises[0], pick = (e) => e.sets.filter(x => x.kind === 'work').map(x => [x.w, x.reps, x.rpeTarget].join('/')).join(' ');
  expect(workIdx(cur(w4).exercises[0]).length === n4 && pick(cur(w4).exercises[0]) === pick(fed), 'the open session keeps its fed sets, reps and targets', [pick(cur(w4).exercises[0]), pick(fed)]);
});
test('AP: an easy week in Peak, one with calibration off, and the folded set counts', async () => {
  // Peak week 1: two reds, an easy week, two good days: no second easy week is asked for.
  const w = new World(); seed(w, { blockIdx: 2, week: 1, dayIdx: 2, macroPos: 4 }, null, { sessions: [0, 1].map(d => pastSess('s_r' + d, T0 - (3 - d) * 864e5, 1, d, { mode: 'light', blockIdx: 2 })) });
  const p = await w.tab('A').open(); await p.click('#tabbar [data-view="program"]'); await p.click('[data-action="rest-now-confirm"]'); await p.click('[data-action="rest-now"]'); await p.click('#tabbar [data-view="today"]');
  for (let i = 0; i < 6; i++) { w.now += 864e5; await start(p, 'green'); await finish(p, 2); }
  expect(w.stored().program.week === 2 && !w.stored().program.pendingDeload && w.stored().program.blockClean !== false, 'Peak: the reds before the easy week are behind it', w.stored().log.slice(0, 4));
  // Calibration off: the block-end review still reads the weeks before an easy week put in late in the block.
  const work = (wk, d) => { const st = E.sanitizeState({ setupDone: true, lifts: { squat: { oneRM: 365 }, bench: { oneRM: 255 }, deadlift: { oneRM: 425 } }, program: { week: wk, dayIdx: d } }), s = E.buildSession(st, 'full'); for (const e of s.exercises) for (const x of e.sets) { x.done = true; x.actualW = x.w; x.actualReps = x.reps; if (x.kind !== 'warm' && e.lift) x.rpe = x.rpeTarget; } return s; };
  const v = new World(); seed(v, { blockIdx: 0, week: 4, dayIdx: 3, macroPos: 0 }, { autoCalibrate: false }, { sessions: [0, 1, 2].map(d => Object.assign(work(4, d), { id: 's_w' + d, ts: T0 - (4 - d) * 864e5, date: iso(T0 - (4 - d) * 864e5), mesoCount: 0, blockIdx: 0, dayIdx: d, readiness: { score: 75, color: 'green' }, soreness: { legs: 1, push: 1, hinge: 1 }, post: { difficulty: 2 }, skippedSlots: [] })) });
  const q = await v.tab('A').open(); await q.click('#tabbar [data-view="program"]'); await q.click('[data-action="rest-now-confirm"]'); await q.click('[data-action="rest-now"]'); await q.click('#tabbar [data-view="today"]');
  for (let i = 0; i < 9; i++) { v.now += 864e5; await start(q, 'green'); await finish(q, 2); }
  expect(v.stored().program.blockIdx === 0 && v.stored().program.mesoCount === 1 && !v.stored().log.some(l => /no data this block/.test(l.msg)) && v.stored().lifts.squat.oneRM > 365, 'calibration off: the block is read whole, and a clean one raises the max', [v.stored().lifts.squat.oneRM, v.stored().log.slice(0, 8).map(l => l.msg)]);
  // Program's folded header counts what its body counts.
  const u = new World(); seed(u, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0, lightRestOfWeek: true }); const r = await u.tab('A').open(); await r.click('#tabbar [data-view="program"]');
  const t = txtOf(r.$('[data-fold="prog-sets"]')), body = [...t.matchAll(/pattern\s*(\d+)\s*\//g)].map(m => m[1]).join(), head = ['Squat', 'Bench', 'Deadlift'].map(l => (new RegExp(l + ' (\\d+)/').exec(t) || [])[1]).join();
  expect(body && body === head, 'the folded header and the body give the same counts in a light week', { head, body, t: t.slice(0, 160) });
  // A session opened in a deficit keeps its deficit plan when a max changes, whatever the setting says by then.
  const z = new World(); seed(z, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, { energy: 'deficit' }); const s = await z.tab('A').open(); await start(s, 'green');
  await s.click('#tabbar [data-view="program"]'); await s.change('#energy', ''); await s.click('#tabbar [data-view="settings"]'); await s.change('[data-setting="1rm:squat"]', '375');
  const cut = E.buildSession(Object.assign({}, z.stored(), { settings: Object.assign({}, z.stored().settings, { energy: 'deficit' }) }), 'full').exercises[0], pick = (e) => e.sets.filter(x => x.kind === 'work').map(x => [x.w, x.reps, x.rpeTarget].join('/')).join(' ');
  expect(pick(cur(z).exercises[0]) === pick(cut), 'opened in a deficit: the deficit\'s sets and cap stay', [pick(cur(z).exercises[0]), pick(cut)]);
});
// ---------- The skippable deload and the best sets (2026-12-23; tests named SKIP and BEST) ----------
const RECOVERED = (to, extra) => Object.assign(to === 'easy' ? { blockIdx: 1, macroPos: 3, variantSet: 'B', week: 4 } : { blockIdx: 0, macroPos: 0, variantSet: 'A', week: 5 }, { dayIdx: 0, mesoCount: 4, cleanRun: 3, deloadOffer: { to, ready: 66 } }, extra || {});
const EARNED = (w, to, day) => (st) => { const b = to === 'easy' ? 1 : 0, B = E.BLOCKS[b]; for (let wk = 1; wk <= B.weeks; wk++) for (let d = 0; d < 4; d++) { const ago = (day || 1) + (B.weeks * 4 - 1 - ((wk - 1) * 4 + d)); st.sessions.push(E.sanitizeSession({ id: `e${wk}${d}`, ts: w.now - ago * 864e5, date: iso(w.now - ago * 864e5), mesoCount: 4, blockIdx: b, block: B.id, week: wk, dayIdx: d, mode: 'full', readiness: { score: 66, color: 'green' }, post: { difficulty: 2 }, soreness: { legs: 1, push: 1, hinge: 1 }, exercises: [] }, st)); } };
const offerCard = (p) => [...p.$$('#main .card')].find(c => /You may skip this deload/.test(txtOf(c))) || null;
test('SKIP: the offer stands on Today on the deload\'s first day; skipping ends the block, Undo brings the deload back, keeping it ends the asking', async () => {
  const w = new World(); seed(w, RECOVERED('next'), { includePeak: false }, null, EARNED(w, 'next')); let p = await w.tab('A').open();
  const card = offerCard(p); expect(card && /readiness averaged 66 over the last two weeks/.test(txtOf(card)) && /in 4 blocks/.test(txtOf(card)) && /Build B can start now; its own deload stays/.test(txtOf(card)) && /Skip to Build B/.test(txtOf(card)), 'the card says why, what comes next and that the next deload stays', card && txtOf(card));
  expect(card && /primary/.test(p.$('[data-action="offer-keep"]').getAttribute('class')) && !/primary/.test(p.$('[data-action="offer-skip"]').getAttribute('class')), 'keeping the deload is the marked choice');
  const was = canon(w.stored().program);
  await p.click('[data-action="offer-skip"]'); let S = w.stored();
  expect(S.program.week === 1 && S.program.blockIdx === 0 && S.program.variantSet === 'B' && S.program.mesoCount === 5 && !S.program.deloadOffer && !offerCard(p), 'Build B starts at week 1 and the card is gone', S.program);
  expect(/^Deload skipped: recovered, readiness 66 over two weeks\. Build B starts\./.test(S.log.map(l => l.msg).find(m => /skipped/.test(m)) || '') && S.lastReport && S.lastReport.title === 'Build block complete' && S.lastReport.lines.some(l => /^Next up: Build block .*variation set B/.test(l)), 'the log and the report say so', [S.log.slice(0, 3), S.lastReport]);
  p.unload(); p = await w.tab('A').open(); await p.click('[data-action="undo"]'); S = w.stored();
  expect(canon(S.program) === was && offerCard(p) && !S.log.some(l => /Deload skipped/.test(l.msg)), 'Undo (after a reload) puts the deload and the offer back', S.program);
  await p.click('[data-action="offer-keep"]'); expect(!offerCard(p) && !w.stored().program.deloadOffer && w.stored().program.week === 5, 'kept: the deload runs and nothing asks again');
  p.unload(); p = await w.tab('A').open(); expect(!offerCard(p), 'nor after a reload');
});
test('SKIP: starting the deload answers it; no offer beside a layoff card or in a session; at the macro\'s end the easy week comes', async () => {
  let w = new World(); seed(w, RECOVERED('next'), { includePeak: false }, null, EARNED(w, 'next')); let p = await w.tab('A').open(); expect(offerCard(p), 'the fixture: an offer stands');
  await start(p, 'green'); expect(!offerCard(p) && cur(w).isDeload, 'the deload session opens as planned');
  await finish(p, 1); expect(!offerCard(p) && !w.stored().program.deloadOffer && w.stored().program.dayIdx === 1, 'one deload day done: the offer is gone', w.stored().program);
  w = new World(); seed(w, RECOVERED('next'), { includePeak: false }, null, EARNED(w, 'next', 15)); p = await w.tab('A').open();
  expect(/15 days since your last session/.test(txtOf(p.$('#main'))) && !offerCard(p), 'a gap the layoff rule asks about comes first', txtOf(p.$('#main')).slice(0, 200));
  await p.click('[data-action="layoff-skip"]'); expect(!offerCard(p) && !w.stored().program.deloadOffer, 'and carrying on after two weeks off brings no card about "the last two weeks"');
  for (const [name, act] of [['the next block chosen by hand', async (q) => { await q.click('#tabbar [data-view="program"]'); await q.change('#next-block', '2'); }], ['a deficit set', async (q) => { await q.click('#tabbar [data-view="program"]'); await q.change('#energy', 'deficit'); }], ['a max set by hand', async (q) => { await q.click('#tabbar [data-view="settings"]'); await q.change('#set-1rm-squat', '340'); }]]) { const v = new World(); seed(v, RECOVERED('next'), { includePeak: false }, null, EARNED(v, 'next')); const q = await v.tab('A').open(); expect(offerCard(q), 'the fixture: an offer stands'); await act(q); await q.click('#tabbar [data-view="today"]'); expect(!offerCard(q) && v.stored().program.week === 5, `${name} since: the card is gone and the deload stands`, v.stored().program); }
  { const v = new World(); seed(v, RECOVERED('easy'), { includePeak: false }, null, EARNED(v, 'easy')); const q = await v.tab('A').open(); expect(offerCard(q), 'the fixture: an offer stands'); await q.click('#tabbar [data-view="settings"]'); const c = q.el('#set-peak'); c.checked = true; q.fire(c, 'change', {}); await v.settle(); await q.click('#tabbar [data-view="today"]'); expect(!offerCard(q), 'nor is a deload skipped straight into a Peak switched on since'); }
  w = new World(); seed(w, RECOVERED('easy'), { includePeak: false }, null, EARNED(w, 'easy')); p = await w.tab('A').open(); expect(/The easy week that ends this macro clears the same fatigue/.test(txtOf(offerCard(p))) && /Skip to the easy week/.test(txtOf(offerCard(p))), 'the last deload of a macro names the easy week', txtOf(offerCard(p)));
  await p.click('[data-action="offer-skip"]'); const S = w.stored(); expect(S.program.special && S.program.special.type === 'rest' && S.program.special.macroEnd && S.lastReport.title === 'Strength block complete' && /^Macro complete: an easy week first/.test(S.lastReport.lines[0]) && S.log.some(l => /The easy week starts\./.test(l.msg)), 'and skipping it starts the easy week', [S.program, S.lastReport]);
});
test('SKIP: a block trained through in the app earns the offer, and an unclean one does not', async () => {
  for (const [name, over, want] of [['recovered', {}, true], ['a very hard last session', { diff: 3 }, false], ['two clean blocks behind', { cleanRun: 2 }, false]]) {
    const w = new World(); seed(w, { blockIdx: 1, macroPos: 2, variantSet: 'A', mesoCount: 4, week: 3, dayIdx: 3, cleanRun: over.cleanRun != null ? over.cleanRun : 3 }, { includePeak: false }, null, (st) => { for (let wk = 1; wk <= 3; wk++) for (let d = 0; d < (wk === 3 ? 3 : 4); d++) { const ago = 13 - ((wk - 1) * 4 + d); st.sessions.push(E.sanitizeSession({ id: `t${wk}${d}`, ts: w.now - ago * 864e5, date: iso(w.now - ago * 864e5), mesoCount: 4, blockIdx: 1, block: 'strength', week: wk, dayIdx: d, mode: 'full', readiness: { score: 70, color: 'green' }, post: { difficulty: 2 }, soreness: { legs: 1, push: 1, hinge: 1 }, exercises: [] }, st)); } });
    const p = await w.tab('A').open(); await start(p, 'green'); const s = cur(w); for (let ei = 0; ei < 2; ei++) for (const si of workIdx(s.exercises[ei])) await logSet(p, ei, si, { rpe: s.exercises[ei].sets[si].rpeTarget }); await finish(p, over.diff || 2);
    const S = w.stored(); expect(S.program.week === 4 && !!S.program.deloadOffer === want && !!offerCard(p) === want, `${name}: ${want ? 'offered' : 'not offered'} as the block's last week ends`, [S.program, S.lastReport]); if (want) expect(/Skip to Strength B/.test(txtOf(offerCard(p))), 'and it names Strength B', txtOf(offerCard(p)));
  }
});
test('BEST: History lists the heaviest sets made for 1, 3, 5 and 8 reps with their first day, and the post screen names a new best', async () => {
  const w = new World(); const day = (n) => iso(w.now - n * 864e5), set = (kind, ww, reps, o) => Object.assign({ kind, w: ww, reps, done: true, actualW: ww, actualReps: reps }, o || {});
  const ses = (n, sets, o) => Object.assign({ id: 'b' + n, ts: w.now - n * 864e5, date: day(n), mesoCount: 0, blockIdx: 0, week: 1, dayIdx: 0, mode: 'full', post: { difficulty: 2 }, skippedSlots: [], exercises: [{ ex: 'comp_squat', slotKey: 'squat_primary', role: 'primary', lift: 'squat', pctTM: 0.8, sets }] }, o || {});
  seed(w, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, null, null, (st) => { st.sessions = [ses(60, [set('work', 240, 8), set('warm', 400, 1), set('work', 300, 5, { done: false })]), ses(40, [set('work', 240, 8), set('work', 250, 8, { actualReps: 6 }), set('work', 250, 8, { actualW: 2000 })]), ses(5, [set('single', 330, 1)]), ses(3, [set('work', 500, 5)], { skipped: true }), ses(2, [set('work', 510, 5)], { skippedSlots: ['squat_primary'] })].map(x => E.sanitizeSession(x, st)); });
  const p = await w.tab('A').open(); await p.click('#tabbar [data-view="history"]');
  const rows = [...p.$$('.best-t tr')].map(r => [...r.querySelectorAll('td')].map(c => txtOf(c)));
  expect(rows[1] && rows[1][0] === 'Squat' && /^330/.test(rows[1][1]) && /^250/.test(rows[1][2]) && /^250/.test(rows[1][3]) && /^240/.test(rows[1][4]) && rows[2].slice(1).every(c => c === '\u2013'), 'made reps only: no warm-up, undone set, typo, skipped day or skipped exercise; a lift never done has dashes', rows);
  const cells = [...p.$$('.best-t td.num')].slice(0, 4); expect(/\bnew\b/.test(cells[0].getAttribute('class')) && !/\bnew\b/.test(cells[1].getAttribute('class')), 'a best from the last two weeks is marked', cells.map(c => c.getAttribute('class')));
  const fold = p.$('[data-fold="hist-best"] .fold-sum'); expect(fold && /Squat 330/.test(txtOf(fold)), 'the folded card names the heaviest', fold && txtOf(fold));
  await p.click('#tabbar [data-view="today"]'); await start(p, 'green'); const e = cur(w).exercises[0], si = workIdx(e);
  await logSet(p, 0, si[0], { w: e.sets[si[0]].w, r: 7, rpe: 8 }); const lifted = e.sets[si[0]].w;
  await p.click('[data-action="finish-lifting"]'); if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]');
  const good = [...p.$$('#main .callout.good')].map(txtOf).join('|'); expect(lifted > 240 && good === `New best: Squat ${lifted} × 7 (was 240)`, 'the post screen names the set and what it beat (for as many reps)', [good, lifted]);
  await p.click('[data-action="post-back"]'); const e1 = cur(w).exercises[0], left = workIdx(e1).filter(i => !e1.sets[i].done); await logSet(p, 0, left[0], { w: lifted + 5, r: 7, rpe: 8 }); if (p.$('#overlay [data-action="check-keep"]')) await p.click('#overlay [data-action="check-keep"]'); await p.click('[data-action="finish-lifting"]'); if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]');
  const two = [...p.$$('#main .callout.good')].map(txtOf).join('|'); expect(two === `New best: Squat ${lifted + 5} × 7 (was 240)`, 'of two sets that beat it, the better one is named', two);
  { const v = new World(), D = (n) => iso(v.now - n * 864e5); seed(v, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0 }, null, null, (st) => { const S = (n, ww) => E.sanitizeSession({ id: 'q' + n, ts: v.now - n * 864e5, date: D(n), mesoCount: 0, blockIdx: 0, week: 1, dayIdx: 0, mode: 'full', post: { difficulty: 2 }, skippedSlots: [], exercises: [{ ex: 'comp_squat', slotKey: 'squat_primary', role: 'primary', lift: 'squat', pctTM: 0.8, sets: [set('work', ww, 7)] }] }, st); st.sessions = [S(50, 250), S(3, 250)]; }); const q = await v.tab('A').open(); await q.click('#tabbar [data-view="history"]'); const c = txtOf(q.$$('.best-t tr')[1].querySelectorAll('td')[1]), f = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(D(50) + 'T00:00:00Z')); expect(c.startsWith('250') && c.includes(f), 'the day shown is the first one it was lifted', [c, f]);
    await q.click('#tabbar [data-view="today"]'); await start(q, 'green'); const x = cur(v).exercises[0]; await logSet(q, 0, workIdx(x)[0], { w: 250, r: 7, rpe: 8 }); await q.click('[data-action="finish-lifting"]'); if (q.$('[data-action="finish-confirm"]')) await q.click('[data-action="finish-confirm"]'); expect(!/New best/.test(txtOf(q.$('#main'))), 'matching a best is not beating it'); }
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const q = await w2.tab('A').open(); await start(q, 'green'); await logSet(q, 0, workIdx(cur(w2).exercises[0])[0], { rpe: 7 }); await q.click('[data-action="finish-lifting"]'); if (q.$('[data-action="finish-confirm"]')) await q.click('[data-action="finish-confirm"]');
  expect(!/New best/.test(txtOf(q.$('#main'))), 'a first session beats nothing, so nothing is claimed');
});
// ---------- App fixes of 2026-12-23 (tests named AF) ----------
test('AF: Program\'s week plan follows the way back from a deficit day by day, as the weekly counts and the sessions do', async () => {
  const w = new World(); seed(w, { blockIdx: 1, week: 2, dayIdx: 0, macroPos: 2, easeBack: 2 }, { includePeak: false }); const p = await w.tab('A').open(); await p.click('#tabbar [data-view="program"]');
  const S = w.stored(), days = [...p.$$('[data-fold="prog-week"] details')], bad = [];
  for (let d = 0; d < 4; d++) { const st = E.sanitizeState(JSON.parse(JSON.stringify(S))); st.program.dayIdx = d; st.program.easeBack = Math.max(0, 2 - d); const plan = E.buildSession(st, 'full'); [...days[d].querySelectorAll('tr')].forEach((r, i) => { const e = plan.exercises[i]; if (!e.lift) return; const n = e.sets.filter(x => x.kind === 'work').length, shown = txtOf(r.querySelectorAll('td')[1]); if (!shown.startsWith(`${n}×`)) bad.push([d, e.ex, n, shown]); }); }
  expect(days.length === 4 && !bad.length, 'every barbell row shows the sets that day will run', bad);
  expect(w.stored().program.easeBack === 2, 'and drawing it changes nothing', w.stored().program.easeBack);
});
test('AF: a number typed in Settings is kept when the next tap is a chip or a checkbox (iPhone: a tap does not leave the field)', async () => {
  const put = async (p, sel, v) => { const f = p.el(sel); f.focus(); f.value = v; p.fire(f, 'input', {}); await p.world.settle(); };
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, null, { acc: { lat_pulldown: { weight: 140 }, leg_curl: { weight: 90 } } }); const p = await w.tab('A').open(); await p.click('#tabbar [data-view="settings"]');
  for (const id of ['set-equip', 'set-maxes', 'set-session', 'set-rest']) { const h = p.$(`[data-fold="${id}"].closed .fold-head`); if (h) await p.click(h); }
  await put(p, '#set-bar', '35'); p.el('[data-action="set-plate"][data-p="1.25"]').click(); await w.settle(); expect(w.stored().settings.barWeight === 35 && w.stored().settings.plates.includes(1.25), 'the bar weight, then a plate: both are stored', [w.stored().settings.barWeight, w.stored().settings.plates]);
  await put(p, '#acc-lat_pulldown', '155'); p.el('[data-action="set-plate"][data-p="55"]').click(); await w.settle(); expect(w.stored().acc.lat_pulldown.weight === 155, 'an accessory weight, then a plate', w.stored().acc.lat_pulldown);
  await put(p, '#set-1rm-squat', '380'); const box = p.el('#set-cal'); box.checked = false; p.fire(box, 'change', {}); await w.settle(); expect(w.stored().lifts.squat.oneRM === 380 && w.stored().settings.autoCalibrate === false, 'a max, then a checkbox: both are stored', [w.stored().lifts.squat.oneRM, w.stored().settings.autoCalibrate]);
  const n = w.stored().log.filter(l => /Squat 1RM set to 380/.test(l.msg)).length; expect(n === 1, 'and the max is set once, not twice', n);
  await p.change('#acc-leg_curl', '0'); expect(!w.stored().acc.leg_curl, 'an accessory weight of 0 clears it: the next session asks for a starting weight', w.stored().acc);
});
test('AF: a second max typed while the first waits for its confirm says what happened to the first', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await p.click('#tabbar [data-view="settings"]');
  await p.change('#set-1rm-squat', '430'); expect(p.$('[data-action="max-apply"]'), 'a jump over 15% asks'); await p.change('#set-1rm-bench', '260');
  expect(w.stored().lifts.squat.oneRM === 365 && w.stored().lifts.bench.oneRM === 260 && p.toasted(/^Squat 1RM not changed \(it needed a confirm\)$/), 'the bench is stored, and the squat is said to be unchanged', p.toasts.slice(-3));
});
test('AF: a max moved under an old review still on Today puts that card above the next plan the same day', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, null, (st) => { st.lastReport = { title: 'Week 1 review', lines: ['Squat: +1 set next week (main sets on target).'], sessionId: 'gone' }; }); const p = await w.tab('A').open(); await start(p, 'green');
  const e = cur(w).exercises[0]; for (const si of workIdx(e).slice(0, 2)) if (cur(w).exercises[0].sets[si]) await logSet(p, 0, si, { rpe: 10 }); await finish(p, 3);
  const order = [...p.$$('#main [data-fold]')].map(c => c.getAttribute('data-fold')); expect(w.stored().lifts.squat.oneRM < 365 && order.indexOf('today-report') >= 0 && order.indexOf('today-report') < order.indexOf('today-plan'), 'the report leads', order);
});
test('AF: "Last time" is the same slot\'s, not the light second bench of the day before; a note left on that day comes back', async () => {
  const w = new World(); const ago = (n) => ({ ts: w.now - n * 864e5, date: iso(w.now - n * 864e5) }), ex = (slot, role, ww, reps) => ({ ex: 'comp_bench', slotKey: slot, role, lift: 'bench', pctTM: 0.8, sets: [{ kind: 'work', w: ww, reps, done: true, actualW: ww, actualReps: reps }] });
  seed(w, { blockIdx: 0, week: 3, dayIdx: 1, macroPos: 0 }, null, null, (st) => { const S = (id, n, dayIdx, exs, notes) => E.sanitizeSession(Object.assign({ id, mesoCount: 0, blockIdx: 0, week: 2, dayIdx, mode: 'full', post: { difficulty: 2 }, skippedSlots: [], exercises: exs, notes: notes || '' }, ago(n)), st); st.sessions = [S('m1', 8, 1, [ex('bench_primary', 'primary', 200, 7)], 'Left shoulder: <b>narrower</b> grip helped'), S('m2', 1, 0, [ex('bench_secondary', 'secondary', 180, 8)], 'Not this one')]; });
  const p = await w.tab('A').open(); await start(p, 'green'); const card = txtOf(p.$('#main .ex[data-ei="0"]')), all = txtOf(p.$('#main'));
  expect(/Last time, [^:]+: 200 × 7/.test(card) && !/180/.test(card.slice(0, 200)), 'bench day shows last bench day', card.slice(0, 200)); expect(/Your note, [^:]+: Left shoulder: <b>narrower<\/b> grip helped/.test(all) && !/Not this one/.test(all), 'with the note from last bench day, as typed', all.slice(0, 400));
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 3, dayIdx: 1, macroPos: 0 }, null, null, (st) => { st.sessions = [E.sanitizeSession(Object.assign({ id: 'm3', mesoCount: 0, blockIdx: 0, week: 2, dayIdx: 0, mode: 'full', post: { difficulty: 2 }, skippedSlots: [], exercises: [ex('bench_secondary', 'secondary', 180, 8)] }, { ts: w2.now - 864e5, date: iso(w2.now - 864e5) }), st)]; }); const q = await w2.tab('A').open(); await start(q, 'green'); expect(/Last time, [^:]+: 180 × 8/.test(txtOf(q.$('#main .ex[data-ei="0"]'))) && !/Your note/.test(txtOf(q.$('#main'))), 'with no session of that slot, the newest one of the lift stands in');
});
test('AF: a style change and a reload leave the open session\'s lift as it opened; a max changed on the rating screen re-aims the sets on the way back', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); let p = await w.tab('A').open(); await start(p, 'green'); await p.click('#tabbar [data-view="settings"]'); await p.change('#set-sq', 'highbar'); p.unload(); p = await w.tab('A').open();
  expect(/low-bar/.test(cur(w).exercises[0].name) && w.stored().settings.squatStyle === 'highbar', 'still the low-bar squat it opened with', cur(w).exercises[0].name);
  await p.click('#tabbar [data-view="today"]'); await logSet(p, 0, workIdx(cur(w).exercises[0])[0], { rpe: 7 }); await p.click('[data-action="finish-lifting"]'); if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]');
  const was = cur(w).exercises[1].sets.find(x => x.kind === 'work').w; await p.click('#tabbar [data-view="settings"]'); await p.change('#set-1rm-bench', '230'); await p.click('#tabbar [data-view="today"]'); await p.click('[data-action="post-back"]');
  const now = cur(w).exercises[1].sets.find(x => x.kind === 'work').w; expect(now < was && now === E.buildSession(Object.assign({}, w.stored(), { current: null }), 'full').exercises[1].sets.find(x => x.kind === 'work').w, 'the bench sets not lifted yet follow the new max', [was, now]);
});
test('AF: sets restored in an edit are that session\'s own plan; a knee raise with weight added keeps no working weight', async () => {
  const w = new World(); seed(w, { blockIdx: 1, week: 3, dayIdx: 0, macroPos: 2 }, { includePeak: false }); const p = await w.tab('A').open(); await start(p, 'green'); let e = cur(w).exercises[0]; const op = e.sets.findIndex(x => x.kind === 'single');
  await logSet(p, 0, op, { r: 0 }); if (p.sheet()) { const b = p.sheet().querySelector('[data-action="rpe-pick"][data-v="10"]'); if (b) await p.click(b); } expect(workIdx(cur(w).exercises[0]).length === 0, 'the fixture: a missed opener cut every triple');
  const kr = cur(w).exercises.findIndex(x => x.ex === 'hanging_raise'); if (kr >= 0) await logSet(p, kr, 0, { w: 10, r: 12 }); await finish(p, 3); expect(kr >= 0 && !w.stored().acc.hanging_raise, 'no working weight is kept for a bodyweight exercise', w.stored().acc);
  await p.click('#tabbar [data-view="history"]'); const row = p.$('.session-item summary'); await p.click(row); await p.click('[data-action="edit-session"]'); await p.click('[data-action="restore-sets"][data-ei="0"]'); e = cur(w).exercises[0]; expect(workIdx(e).length === 3 && workIdx(e).every(i => e.sets[i].reps === 3), 'the triples come back as triples, though the program has moved on a day', e.sets.map(x => [x.kind, x.w, x.reps]));
});
test('AF: a message is put in the live region that is always on the page', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); const live = p.$('#live'); if (!live) return; // the fake page may leave the region out
  await p.click('[data-action="skip-session"]'); expect(/Tap again to skip/.test(live.textContent), 'the skip question is read out', live.textContent);
});
test('AF: sets clearly over target that the plates cannot answer say so, not "On target"; an edit before an early deload keeps the accessory goals', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 3, macroPos: 0 }, { plates: [45, 25, 10] }); const p = await w.tab('A').open(); await start(p, 'green'); const ei = cur(w).exercises.findIndex(e => e.ex === 'ohp'), e = cur(w).exercises[ei], si = workIdx(e);
  await logSet(p, ei, si[0], { rpe: Math.min(10, e.sets[si[0]].rpeTarget + 1) }); const f = cur(w).exercises[ei]; const note = f.adjNote || '', stayed = f.sets[si[1]].actualW == null || f.sets[si[1]].actualW === f.sets[si[0]].actualW;
  expect(stayed && /^Harder than planned \(estimate ~\d+\): the weight stays, since your plates have no step that small/.test(note), 'the note says harder than planned', [note, stayed]);
  const v = new World(), at = (n) => ({ ts: v.now - n * 864e5, date: iso(v.now - n * 864e5) }); seed(v, { blockIdx: 0, week: 3, dayIdx: 0, macroPos: 0, special: { type: 'deload', weeksLeft: 1, resumeDayIdx: 0 }, chronicSince: v.now - 864e5, calibBaseTs: v.now - 864e5 }, null, null, (st) => { const D = at(2); st.acc = { leg_curl: { weight: 90, updated: D.date, reps: 12, goal: 14 } }; st.sessions = [E.sanitizeSession(Object.assign({ id: 'g1', mesoCount: 0, blockIdx: 0, week: 2, dayIdx: 0, mode: 'full', post: { difficulty: 2 }, skippedSlots: [], exercises: [{ ex: 'comp_squat', slotKey: 'squat_primary', role: 'primary', lift: 'squat', pctTM: 0.8, rpeTarget: 6.5, sets: [{ kind: 'work', w: 265, reps: 7, done: true, actualW: 265, actualReps: 7, rpe: 7 }] }, { ex: 'leg_curl', slotKey: 'hamstrings', role: 'accessory', repRange: [12, 15], sets: [0, 1, 2].map(() => ({ kind: 'work', w: 90, reps: 13, done: true, actualW: 90, actualReps: 13, rpe: 8 })) }] }, D), st)]; });
  const q = await v.tab('A').open(); await q.click('#tabbar [data-view="history"]'); await q.click(q.$('.session-item summary')); await q.click('[data-action="edit-session"]'); await q.click('#main button[data-action="rpe"][data-ei="0"][data-si="0"]'); await q.click('[data-action="rpe-pick"][data-v="7.5"]'); await q.click('[data-action="edit-save"]');
  expect(v.stored().acc.leg_curl && v.stored().acc.leg_curl.goal === 14, 'a squat rating corrected leaves the leg curl aiming where it was', v.stored().acc.leg_curl);
});
test('LR: the floor stop holds still: the same rating again, a max changed elsewhere and the order of taps change nothing; only Restore lets the floor step down', async () => {
  const open = async () => { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green'); return { w, p }; }, B = (w) => cur(w).exercises[1], view = (w) => JSON.stringify(B(w).sets.filter(x => x.kind === 'work').map(x => [x.done, x.actualW, x.actualReps, x.rpe])) + B(w).cut + B(w).autoStopped;
  const go = async (o) => { const { w, p } = await open(), si = workIdx(B(w)); await logSet(p, 1, si[0], { r: 6, rpe: 8 }); await logSet(p, 1, si[1], Object.assign({ w: 150, rpe: 8 }, o || {})); return { w, p, si }; };
  const { w, p, si } = await go(); const stopped = B(w).cut === 1 && B(w).autoStopped; expect(stopped, 'the fixture: a second hard set at the floor stops the exercise', view(w)); const was = view(w);
  for (let i = 0; i < 2; i++) { await p.click(`#main button[data-action="rpe"][data-ei="1"][data-si="${si[1]}"]`); await p.click('[data-action="rpe-pick"][data-v="8"]'); expect(view(w) === was, 'the same rating tapped again changes nothing', [was, view(w)]); }
  await p.click('#tabbar [data-view="settings"]'); await p.change('#set-1rm-squat', '370'); await p.click('#tabbar [data-view="today"]'); expect(view(w) === was, 'nor does another lift\'s max', [was, view(w)]);
  await p.click('[data-action="restore-sets"][data-ei="1"]'); expect(B(w).overruled === true && workIdx(B(w)).length === 3 && !(B(w).cut > 0), 'Restore overrules it', B(w).overruled); const next = B(w).sets[workIdx(B(w))[2]], at = next.actualW != null ? next.actualW : next.w; p.unload(); const p2 = await w.tab('A').open(); expect(B(w).overruled === true && at < 150, 'the floor steps down for what is left, and a reload keeps that', [at, B(w).overruled]);
  await p2.click('#tabbar [data-view="settings"]'); await p2.change('#set-1rm-squat', '365'); const n2 = B(w).sets[workIdx(B(w))[2]]; expect((n2.actualW != null ? n2.actualW : n2.w) === at, 'and a max changed elsewhere does not raise it again', [at, n2.actualW]);
});
test('LR: a number typed in Settings is kept when the next tap is a tab, once, and a refused one is not tried twice', async () => {
  const put = async (p, sel, v) => { const f = p.el(sel); f.focus(); f.value = v; p.fire(f, 'input', {}); await p.world.settle(); };
  for (const touch of [false, true]) { const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await p.click('#tabbar [data-view="settings"]'); await put(p, '#set-1rm-squat', '375'); const tab = p.el('#tabbar [data-view="today"]'); if (touch) await p.fastTap('#tabbar [data-view="today"]', [40, 740]); else { tab.click(); await w.settle(); }
    expect(w.stored().lifts.squat.oneRM === 375 && w.stored().log.filter(l => /Squat 1RM set to 375/.test(l.msg)).length === 1, `${touch ? 'a touch on' : 'a click on'} a tab keeps the max, set once`, [w.stored().lifts.squat.oneRM, w.stored().log.slice(0, 3)]); }
  const v = new World(); seed(v, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const q = await v.tab('A').open(); await q.click('#tabbar [data-view="settings"]'); { const h = q.$('[data-fold="set-equip"].closed .fold-head'); if (h) await q.click(h); } await put(q, '#set-1rm-squat', '5'); const n = q.toasts.length; q.el('[data-action="set-plate"][data-p="55"]').click(); await v.settle(); expect(v.stored().lifts.squat.oneRM === 365 && q.toasts.slice(n).filter(t => /A 1RM between/.test(t)).length === 1, 'a max out of range is refused and said once', q.toasts.slice(n));
});
test('LR: "Last time" falls back to another slot only for four weeks; a rating screen reloaded still follows a changed max', async () => {
  const w = new World(), S = (st, id, n, slot, ww) => E.sanitizeSession({ id, ts: w.now - n * 864e5, date: iso(w.now - n * 864e5), mesoCount: 0, blockIdx: 0, week: 2, dayIdx: slot === 'bench_primary' ? 1 : 0, mode: 'full', post: { difficulty: 2 }, skippedSlots: [], exercises: [{ ex: 'comp_bench', slotKey: slot, role: slot === 'bench_primary' ? 'primary' : 'secondary', lift: 'bench', pctTM: 0.8, sets: [{ kind: 'work', w: ww, reps: 7, done: true, actualW: ww, actualReps: 7 }] }] }, st);
  seed(w, { blockIdx: 0, week: 3, dayIdx: 1, macroPos: 0 }, null, null, (st) => { st.sessions = [S(st, 'o1', 60, 'bench_primary', 230), S(st, 'o2', 1, 'bench_secondary', 185)]; }); const p = await w.tab('A').open(); await start(p, 'green'); expect(/Last time, [^:]+: 185 × 7/.test(txtOf(p.$('#main .ex[data-ei="0"]'))), 'a bench day two months ago is not "last time"', txtOf(p.$('#main .ex[data-ei="0"]')).slice(0, 160));
  await logSet(p, 0, workIdx(cur(w).exercises[0])[0], { rpe: 7.5 }); await p.click('[data-action="finish-lifting"]'); if (p.$('[data-action="finish-confirm"]')) await p.click('[data-action="finish-confirm"]'); p.unload(); const q = await w.tab('A').open(); const x0 = cur(w).exercises[1].sets.find(x => x.kind === 'work').w;
  await q.click('#tabbar [data-view="settings"]'); await q.change('#set-1rm-deadlift', '380'); await q.click('#tabbar [data-view="today"]'); await q.click('[data-action="post-back"]'); expect(cur(w).exercises[1].sets.find(x => x.kind === 'work').w < x0, 'the hinge sets not lifted yet follow the new deadlift max', [x0, cur(w).exercises[1].sets.find(x => x.kind === 'work').w]);
});
// ---- 2026-12-30: a day done as planned moves nothing, and the session screen shows what is stored (tests OT) ----
test('OT: an opener rated on its target leaves the triples as planned; rated over it, they come down', async () => {
  for (const [bench, up] of [[260, 0], [257.5, 0], [255, 0], [250, 0], [260, 1.5]]) {
    const w = new World(); seed(w, { blockIdx: 1, week: 3, dayIdx: 1, macroPos: 2, mesoCount: 2 }, null, null, (st) => { E.applyTM(st, 'bench', bench); }); const p = await w.tab('A').open(); await checkin(p, 'green'); await p.click('[data-action="start-session"]');
    const e = cur(w).exercises[0], op = e.sets.findIndex(x => x.kind === 'single'), was = e.sets.filter(x => x.kind === 'work').map(x => x.w);
    await logSet(p, 0, op, { rpe: Math.min(10, e.sets[op].rpeTarget + up) }); const now = cur(w).exercises[0].sets.filter(x => x.kind === 'work').map(x => (x.actualW != null ? x.actualW : x.w)), note = txtOf(p.$('#main .ex[data-ei="0"] .ex-note.adj'));
    if (!up) expect(now.join() === was.join() && /^On target/.test(note), `bench ${bench}: on target, the triples stay`, [was, now, note]); else expect(now[0] < was[0], 'a point and a half over: they come down', [was, now, note]);
  }
});
test('OT: a bodyweight exercise promises no weight, and a deload shows the range it plans', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, null, (st) => { st.acc = { leg_curl: { weight: 50, reps: 12, updated: null }, lat_pulldown: { weight: 50, reps: 12, updated: null } }; }); const p = await w.tab('A').open(); await start(p, 'green');
  const meta = (q, ex) => txtOf(q.$(`#main .ex[data-ei="${cur(q.world).exercises.findIndex(x => x.ex === ex)}"] .meta`)); expect(/12–15 reps$/.test(meta(p, 'hanging_raise')) && /all at 17 adds weight/.test(meta(p, 'leg_curl')), 'reps only for the knee raise; the leg curl names what adds weight', [meta(p, 'hanging_raise'), meta(p, 'leg_curl')]);
  const w2 = new World(); seed(w2, { blockIdx: 0, week: 5, dayIdx: 2, macroPos: 0 }, null, null, (st) => { st.acc = { leg_ext: { weight: 50, reps: 12, updated: null } }; }); const q = await w2.tab('A').open(); expect(/12–15/.test(txtOf(q.$('#main .hero'))) && !/12–1[6-9]|12–2/.test(txtOf(q.$('#main .hero'))), 'the preview of a deload day keeps to the planned range', txtOf(q.$('#main .hero')).slice(0, 400));
  await start(q, 'green'); const i = cur(w2).exercises.findIndex(x => x.ex === 'leg_ext'); expect(/12–15 reps/.test(meta(q, 'leg_ext')), 'and so does the session', meta(q, 'leg_ext')); await logSet(q, i, 0); expect(/12–15 reps/.test(meta(q, 'leg_ext')), 'after a tick too', meta(q, 'leg_ext'));
});
test('OT: a field you leave shows what was kept, the reps line follows the weight, and the next set the reps you corrected', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, null, null, (st) => { st.acc = { leg_curl: { weight: 50, reps: 12, updated: null } }; }); const p = await w.tab('A').open(); await start(p, 'green');
  const c = cur(w), li = c.exercises.findIndex(x => x.ex === 'leg_curl'), wi = workIdx(c.exercises[0]), plan = c.exercises[0].sets[wi[0]].w, val = (id) => p.$(id).value, meta = () => txtOf(p.$(`#main .ex[data-ei="${li}"] .meta`));
  await p.change(`#r-0-${wi[0]}`, '6.5'); expect(val(`#r-0-${wi[0]}`) === '7' && cur(w).exercises[0].sets[wi[0]].actualReps === 7, '6.5 reps are kept, and shown, as 7', val(`#r-0-${wi[0]}`));
  await p.change(`#w-0-${wi[1]}`, String(plan - 10)); await p.change(`#w-0-${wi[1]}`, ''); expect(val(`#w-0-${wi[1]}`) === String(plan) && cur(w).exercises[0].sets[wi[1]].actualW == null, "a weight cleared shows the plan's, which a tick would log", [val(`#w-0-${wi[1]}`), plan]);
  await p.change(`#w-0-${wi[1]}`, String(plan - 5)); await p.change(`#w-0-${wi[1]}`, String(plan)); expect(cur(w).exercises[0].sets[wi[1]].actualW === plan, 'the same number typed on purpose later still counts as typed', cur(w).exercises[0].sets[wi[1]]);
  expect(/all at 17 adds weight/.test(meta()), 'the fixture: 50 lb earns more at 17', meta()); await p.change(`#w-${li}-0`, '40'); expect(/all at 18 adds weight/.test(meta()), 'a lighter weight typed: the reps that earn more follow at once', meta());
  await logSet(p, li, 0, { r: 14 }); expect(p.$(`#r-${li}-1`).getAttribute('placeholder') === '14', 'the fixture: the next set offers 14'); await p.change(`#r-${li}-0`, '13'); const shown = p.$(`#r-${li}-1`).getAttribute('placeholder'); await logSet(p, li, 1); const got = cur(w).exercises[li].sets[1].actualReps;
  expect(shown === '13' && got === 13, 'reps corrected on a ticked set: the next one shows what its tick logs', [shown, got]);
});
// ---- 2026-12-30: from the review of the app (tests AR) ----
const arOpen = async (o) => { const w = new World(); seed(w, Object.assign({ blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }, (o && o.program) || {}), (o && o.settings) || null, null, (st) => { st.acc = (o && o.acc) || { leg_curl: { weight: 100, reps: 12, goal: 14, updated: '2026-11-10' } }; }); return { w, p: await w.tab('A').open() }; };
const arIdx = (w, ex) => cur(w).exercises.findIndex(x => x.ex === ex), arAcc = (w, ex) => w.stored().acc[ex || 'leg_curl'];
const arEdit = async (p, id) => { await p.click('#tabbar [data-view="history"]'); await openRow(p, id); await p.click(`[data-action="edit-session"][data-id="${id}"]`); };
test('AR: an accessory edited or deleted in History leads to the weight the log now earns', async () => {
  const day = async (w, p, reps, color) => { await start(p, color || 'green'); const i = arIdx(w, 'leg_curl'); if (reps) for (let si = 0; si < cur(w).exercises[i].sets.length; si++) await logSet(p, i, si, { r: reps }); await finish(p, 2); return w.stored().sessions.slice(-1)[0].id; };
  { const { w, p } = await arOpen(), id = await day(w, p, 0); expect(arAcc(w).weight === 100, 'left unticked: the weight stays'); await arEdit(p, id); const i = arIdx(w, 'leg_curl'); for (let si = 0; si < cur(w).exercises[i].sets.length; si++) await logSet(p, i, si, { r: 15 }); await p.click('[data-action="edit-save"]'); expect(arAcc(w).weight === 105, 'ticked 15s in the editor: 105, as logged live', arAcc(w));
    await arEdit(p, id); for (let si = 0; si < cur(w).exercises[i].sets.length; si++) await p.click(doneBtn(i, si)); await p.click('[data-action="edit-save"]'); expect(arAcc(w).weight === 100 && arAcc(w).goal === 14, 'all unticked: back to the weight and reps that day was planned with', arAcc(w));
    await arEdit(p, id); for (let si = 0; si < cur(w).exercises[i].sets.length; si++) await logSet(p, i, si, { r: 15 }); await p.click('[data-action="edit-save"]'); expect(arAcc(w).weight === 105, 'and ticked again: 105 again', arAcc(w)); }
  { const { w, p } = await arOpen({ acc: {} }), id = await day(w, p, 0); await arEdit(p, id); const i = arIdx(w, 'leg_curl'); await logSet(p, i, 0, { w: 90, r: 12 }); await p.click('[data-action="edit-save"]'); expect(arAcc(w) && arAcc(w).weight === 90, 'a first weight typed in the editor is kept for next time', arAcc(w)); }
  { const { w, p } = await arOpen(), id = await day(w, p, 15); expect(arAcc(w).weight === 105, 'the fixture: 15s earned 105'); for (let d = 1; d < 4; d++) { w.now += 864e5; await skipDay(p); } w.now += 864e5; await day(w, p, 12, 'red'); expect(w.stored().sessions.slice(-1)[0].mode === 'light' && arAcc(w).weight === 105, 'the fixture: then a light day'); await arEdit(p, id); const i = arIdx(w, 'leg_curl'); await p.change(`#r-${i}-0`, '12'); await p.click('[data-action="edit-save"]'); expect(arAcc(w).weight === 100, 'a light day since does not freeze the weight the edit takes back', arAcc(w)); }
  { const { w, p } = await arOpen(); await p.click('#tabbar [data-view="settings"]'); await p.change('#acc-leg_curl', '80'); await p.click('#tabbar [data-view="today"]'); const id = await day(w, p, 0); w.now += 0; await arEdit(p, id); await p.click('[data-action="post-diff"][data-v="1"]'); await p.click('[data-action="edit-save"]'); expect(arAcc(w).weight === 80 && !arAcc(w).updated, 'a weight set by hand is not touched by an edit elsewhere in the session', arAcc(w)); }
});
test('AR: an accessory weight set in Settings during a session is used, and not lost on saving', async () => {
  const set = async (p, v) => { await p.click('#tabbar [data-view="settings"]'); await p.change('#acc-leg_curl', v); await p.click('#tabbar [data-view="today"]'); };
  { const { w, p } = await arOpen(); await start(p, 'green'); await set(p, '85'); const i = arIdx(w, 'leg_curl'); expect(p.$(`#w-${i}-0`).value === '85', 'sets not done yet take it', p.$(`#w-${i}-0`).value); for (let si = 0; si < cur(w).exercises[i].sets.length; si++) await logSet(p, i, si); await finish(p, 2); expect(arAcc(w).weight === 85 && arAcc(w).updated, 'and next time goes on from it', arAcc(w)); }
  { const { w, p } = await arOpen(); await start(p, 'green'); const i = arIdx(w, 'leg_curl'); for (let si = 0; si < cur(w).exercises[i].sets.length; si++) await logSet(p, i, si); await set(p, '85'); expect(cur(w).exercises[i].sets.every(x => x.actualW === 100), 'sets already done stay as lifted'); await finish(p, 2); expect(arAcc(w).weight === 85, 'saving leaves the weight you set for next time', arAcc(w)); }
  { const { w, p } = await arOpen(); await start(p, 'green'); await set(p, '0'); const i = arIdx(w, 'leg_curl'); expect(p.$(`#w-${i}-0`).value === '' && cur(w).exercises[i].needsWeight, 'cleared before its sets: this session asks for one', cur(w).exercises[i].sets[0]); }
});
test('AR: a restore on a phone that was never asked leaves the rest alerts off', async () => {
  for (const permission of ['default', 'granted']) { const w = new World(); const p = await w.tab('A', { globals: () => ({ Notification: { permission, requestPermission: () => Promise.resolve(permission) } }) }).open(); const other = new World(); const st = seed(other, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }, { notify: true });
    await p.click('[data-action="setup-restore"]'); p.el('#import-text').value = JSON.stringify(st); await p.click('[data-action="import"]'); expect(w.stored() && w.stored().setupDone && w.stored().settings.notify === (permission === 'granted'), `permission ${permission}`, w.stored() && w.stored().settings.notify); }
});
test('AR: a pinned bar position follows "Your squat", a swap ends the typo check, a cleared rep count reads as planned', async () => {
  { const { w, p } = await arOpen({ program: { dayIdx: 2, swaps: { squat_variation: 'high_bar_squat' } }, settings: { squatStyle: 'highbar' } }); expect(E.buildSession(w.stored(), 'full').exercises[1].ex === 'low_bar_squat', 'the fixture: the engine runs the low bar'); await p.click('#tabbar [data-view="program"]'); const h = p.$('[data-fold="prog-swaps"].closed .fold-head'); if (h) await p.click(h); expect(p.$('#swap-squat_variation').value === 'low_bar_squat', 'and Program shows it as the pin', p.$('#swap-squat_variation').value); await p.change('#swap-squat_variation', ''); expect(!w.stored().program.swaps.squat_variation, '(auto) takes it off'); }
  { const { w, p } = await arOpen(); await start(p, 'green'); const si = workIdx(cur(w).exercises[1])[0]; await p.change(`#w-1-${si}`, '1750'); expect(p.sheet() && /Check this weight/.test(txtOf(p.sheet())), 'the fixture: the check is open'); const s = p.el('select[data-action="swap"][data-ei="1"]'); s.value = 'spoto_press'; p.fire(s, 'change', {}); await w.settle(); expect(!p.sheet() && cur(w).exercises[1].ex === 'spoto_press' && cur(w).exercises[1].sets.every(x => x.actualW == null), 'the swap closes it, and nothing of it reaches the new exercise', cur(w).exercises[1].sets.map(x => x.actualW)); }
  { const { w, p } = await arOpen(); await start(p, 'green'); const i = arIdx(w, 'leg_curl'); await logSet(p, i, 0, { r: 15 }); await logSet(p, i, 1); await p.change(`#r-${i}-1`, ''); expect(p.$(`#r-${i}-1`).getAttribute('placeholder') === '14' && cur(w).exercises[i].sets[1].actualReps == null, "a ticked set's cleared reps show the plan's, as History reads them", p.$(`#r-${i}-1`).getAttribute('placeholder')); }
});
test('AR: what a rating does is said as it is in light and test weeks; a second red day discarded after midnight takes its log line along', async () => {
  const say = async (program, ei, kind) => { const { w, p } = await arOpen({ program }); await start(p, 'green'); await p.click(doneBtn(ei || 0, cur(w).exercises[ei || 0].sets.findIndex(x => x.kind === (kind || 'work')))); const t = txtOf(p.sheet()); await p.click('#overlay [data-action="rpe-pick"][data-v="skip"]'); await p.click('[data-action="finish-lifting"]'); await p.click('[data-action="finish-confirm"]'); return [t, txtOf(p.$('#main'))]; };
  const a = await say({}), b = await say({ week: 5 }), c = await say({ blockIdx: 2, week: 3, macroPos: 4 }, 1), d = await say({ blockIdx: 2, week: 3, macroPos: 4 }, 0, 'test');
  expect(/adjusts the next sets and feeds your max/.test(a[0]) && /set next week's sets/.test(a[1]), 'a training week: both', a[0]); expect(/only noted in a week like this/.test(b[0]) && !/set next week's sets/.test(b[1]), 'a deload: neither', b[0]); expect(/only noted in a week like this/.test(c[0]) && !/set next week's sets/.test(c[1]), "a test week's second lift: neither", c[0]); expect(/helps set your new max/.test(d[0]), 'a test single: the new max', d[0]);
  const { w, p } = await arOpen(); await start(p, 'red', 'light'); await finish(p, 3); w.now = new Date(2026, 10, 17, 22, 30).getTime(); await start(p, 'red', 'light'); expect(w.stored().program.lightRestOfWeek, 'the fixture: the week runs light'); w.now += 2 * 3600e3; await p.click('[data-action="abandon"]'); await p.click('[data-action="abandon-confirm"]'); expect(!w.stored().program.lightRestOfWeek && !w.stored().log.some(l => /Second red check-in/.test(l.msg)), 'the line goes with the light week', w.stored().log.slice(0, 2));
});
test('AR: accessory weights, from the review of those fixes: by hand between sets, two slots, a light day on the same date, a deload day kept, a hand-set plan', async () => {
  const set = async (p, v) => { await p.click('#tabbar [data-view="settings"]'); await p.change('#acc-leg_curl', v); await p.click('#tabbar [data-view="today"]'); }, rate = async (p, id, v) => { await arEdit(p, id); await p.click(`[data-action="post-diff"][data-v="${v}"]`); await p.click('[data-action="edit-save"]'); }, last = (w) => w.stored().sessions.slice(-1)[0].id;
  const lift = async (w, p, reps, ex) => { const i = arIdx(w, ex || 'leg_curl'); for (let si = 0; si < cur(w).exercises[i].sets.length; si++) await logSet(p, i, si, { r: reps }); };
  for (const third of [false, true]) { const { w, p } = await arOpen(); await start(p, 'green'); const i = arIdx(w, 'leg_curl'); await logSet(p, i, 0); await logSet(p, i, 1); await set(p, '85'); if (third) await logSet(p, i, 2); await finish(p, 2); expect(arAcc(w).weight === 85, `85 set after two sets at 100 stays${third ? ', the third done at 85 too' : ''}`, arAcc(w)); }
  { const { w, p } = await arOpen(); await start(p, 'green'); await lift(w, p, 15); await finish(p, 2); expect(arAcc(w).weight === 105, 'the fixture: a full day earned 105'); for (let d = 1; d < 4; d++) await skipDay(p); await start(p, 'red', 'light'); await lift(w, p, 12); await finish(p, 2); await rate(p, last(w), 1); expect(arAcc(w).weight === 105, 'the rating of a light day on the same date moves no weight', arAcc(w)); }
  { const { w, p } = await arOpen({ program: { dayIdx: 2, swaps: { squat_variation: 'belt_squat', quads: 'belt_squat' } }, acc: { belt_squat: { weight: 200, reps: 10, updated: null } } }); await start(p, 'green'); const i = arIdx(w, 'belt_squat'), top = cur(w).exercises[i].repRange[1]; await lift(w, p, top, 'belt_squat'); await finish(p, 2); const was = arAcc(w, 'belt_squat').weight; expect(was > 200, 'the fixture: the slot done earned more', was); await rate(p, last(w), 1); expect(arAcc(w, 'belt_squat').weight === was, 'an edit of the rating keeps it, the slot not done says nothing', arAcc(w, 'belt_squat')); }
  { const { w, p } = await arOpen({ acc: { leg_curl: { weight: 80, updated: null } } }); await start(p, 'green'); await finish(p, 2); await arEdit(p, last(w)); await lift(w, p, 15); await p.click('[data-action="edit-save"]'); expect(arAcc(w).weight === 85, 'a day planned with a weight set by hand, its sets ticked later in the editor: as live', arAcc(w)); }
  { const { w, p } = await arOpen({ program: { week: 5 }, acc: { leg_curl: { weight: 120, updated: null } } }); await start(p, 'green'); await lift(w, p, 12); await finish(p, 2); const light = last(w); for (let d = 1; d < 4; d++) await skipDay(p); await start(p, 'green'); await lift(w, p, 15); await finish(p, 2); const full = last(w); expect(w.stored().sessions.find(s => s.id === light).isDeload && arAcc(w).weight === 125, 'the fixture: a deload day, then a full day that earned 125', arAcc(w));
    const del = async (id) => { await p.click('#tabbar [data-view="history"]'); await openRow(p, id); await p.click(`[data-action="delete-session"][data-id="${id}"]`); await p.click(`[data-action="delete-session"][data-id="${id}"][data-sure="1"]`); }; await del(full); expect(arAcc(w) && arAcc(w).weight === 120, 'the full day deleted: 120 again', arAcc(w)); await del(light); expect(arAcc(w) && arAcc(w).weight === 120, 'and the deload day deleted too: still 120', arAcc(w)); }
});
test('Check for updates names the build and the day it was built', async () => {
  const fetch = (u) => Promise.resolve({ ok: true, text: () => Promise.resolve(u.includes('version.txt') ? 'aaaaaa000001\n' : '') });
  for (const [built, said] of [['2026-12-30', 'You have the latest version (build aaaaaa0 from Dec 30, 2026)'], ['2027-01-01', 'You have the latest version (build aaaaaa0 from Jan 1, 2027)'], ['soon', 'You have the latest version (build aaaaaa0)'], [null, 'You have the latest version (build aaaaaa0)']]) {
    const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A', { build: 'aaaaaa000001', built, protocol: 'http:', fetch }).open(); await p.click('#tabbar [data-view="settings"]'); await p.click('[data-action="check-update"]'); await w.advance(100);
    expect(p.toasted(said), `built ${built}`, p.toasts.slice(-2)); }
});
// Typed weights and a check-in left open (2027-01-01). TW = typed weights.
const twW = (w, ei) => { const e = cur(w).exercises[ei]; return e.sets.filter(x => x.kind === 'work').map(x => (x.actualW != null ? x.actualW : x.w)); };
test('TW: a second typed weight reaches the later sets that only carry the first, by keyboard, by another tap and by the row\'s own tick', async () => {
  const open = async (set1) => { const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green'); const wi = workIdx(cur(w).exercises[0]); if (set1) await p.change(`#w-0-${wi[0]}`, String(set1)); return { w, p, wi, plan: cur(w).exercises[0].sets[wi[0]].w }; };
  const own = async (p, si, v) => { await p.type(`#w-0-${si}`, String(v)); await p.trustedTap(doneBtn(0, si), [340, 500], 1500); const k = p.$('#overlay [data-action="rpe-pick"][data-v="7"]'); if (k) await p.trustedTap(k, [100, 640], 800); };
  { const { w, p, wi, plan } = await open(); await p.change(`#w-0-${wi[0]}`, String(plan - 5)); await p.change(`#w-0-${wi[1]}`, String(plan - 20)); expect(canon(twW(w, 0)) === canon([plan - 5, plan - 20, plan - 20, plan - 20]), 'typed on set 1, then on set 2: sets 3 and 4 follow set 2', twW(w, 0));
    await p.change(`#w-0-${wi[0]}`, String(plan - 10)); expect(canon(twW(w, 0)) === canon([plan - 10, plan - 20, plan - 20, plan - 20]), 'set 1 typed again moves none of them: they are set 2\'s now', twW(w, 0)); }
  { const { w, p, wi, plan } = await open(); await p.change(`#w-0-${wi[0]}`, String(plan - 5)); await p.change(`#w-0-${wi[2]}`, String(plan + 5)); await p.change(`#w-0-${wi[1]}`, String(plan - 20)); expect(canon(twW(w, 0)) === canon([plan - 5, plan - 20, plan + 5, plan + 5]), 'a set typed into itself, and the one it carried to, stay', twW(w, 0));
    await p.change(`#w-0-${wi[1]}`, ''); expect(twW(w, 0)[2] === plan + 5 && twW(w, 0)[0] === plan - 5, 'clearing one set\'s weight takes none from another\'s', twW(w, 0)); }
  { const { w, p, wi, plan } = await open(); await p.change(`#w-0-${wi[0]}`, String(plan + 15)); await own(p, wi[0], plan - 15); expect(twW(w, 0).every(v => v === plan - 15) && cur(w).exercises[0].sets[wi[0]].done, 'set 1 typed again and ticked at once, with no change event: the sets that carry it follow', twW(w, 0)); }
  { const { w, p, wi, plan } = await open(); await p.change(`#w-0-${wi[0]}`, String(plan - 5)); for (const k of [0, 1, 2]) await logSet(p, 0, wi[k], { rpe: 7 }); await p.change(`#w-0-${wi[1]}`, String(plan - 30)); expect(canon(twW(w, 0)) === canon([plan - 5, plan - 30, plan - 5, plan - 5]), 'the record of a ticked set corrected moves no other set', twW(w, 0)); await p.change(`#w-0-${wi[0]}`, String(plan - 10)); expect(twW(w, 0)[3] === plan - 10, 'but the set the weight came from still does', twW(w, 0)); }
  { const { w, p, wi, plan } = await open(); await own(p, wi[0], plan - 20); expect(twW(w, 0)[0] === plan - 20 && cur(w).exercises[0].sets.filter(x => x.kind === 'work' && !x.done).every(x => p.blurChange || !x.manualW), 'the control: over the plan\'s own weights the correction still steers the rest', twW(w, 0)); }
  { const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green'); const ei = cur(w).exercises.findIndex(e => e.ex === 'leg_curl'); await logSet(p, ei, 0, { w: 50, rpe: 7 }); await logSet(p, ei, 1, { w: 70, rpe: 8 }); await logSet(p, ei, 2, { rpe: 8 }); expect(canon(twW(w, ei)) === canon([50, 70, 70]), 'an accessory\'s first session: 50, then 70, then 70', twW(w, ei)); await finish(p, 2); expect(w.stored().acc.leg_curl.weight === 70, 'and 70 is next time\'s weight', w.stored().acc.leg_curl); }
});
test('TW: sets the fatigue stop took off come back with the weight typed for them once its reading is corrected', async () => {
  const open = async () => { const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 1, macroPos: 0 }); const p = await w.tab('A').open(); await start(p, 'green'); const wi = workIdx(cur(w).exercises[0]), plan = cur(w).exercises[0].sets[wi[0]].w; return { w, p, wi, plan, n: wi.length }; };
  const same = (w, v, n) => canon(twW(w, 0)) === canon(Array(n).fill(v)), e0 = (w) => cur(w).exercises[0];
  const short = async (p, si, reps) => { await p.change(`#r-0-${si}`, String(reps)); await p.click(doneBtn(0, si)); };
  { const { w, p, wi, plan, n } = await open(); await p.change(`#w-0-${wi[0]}`, String(plan + 10)); await short(p, wi[0], e0(w).sets[wi[0]].reps - 1); expect(e0(w).autoCut === n - 1, 'the fixture: short and not yet rated, the rest is cut', e0(w).autoCut); await p.click('#overlay [data-action="rpe-pick"][data-v="8"]'); expect(same(w, plan + 10, n) && e0(w).sets.filter(x => x.kind === 'work' && !x.done).every(x => x.manualW), 'rated 8: the sets are back at the typed weight', twW(w, 0)); }
  { const { w, p, wi, plan, n } = await open(); await p.change(`#w-0-${wi[0]}`, String(plan + 10)); await short(p, wi[0], e0(w).sets[wi[0]].reps - 2); await p.click('#overlay [data-action="rpe-pick"][data-v="10"]'); await p.change(`#w-0-${wi[0]}`, String(plan - 10)); await p.change(`#r-0-${wi[0]}`, String(e0(w).sets[wi[0]].reps)); await p.click(`#main button[data-action="rpe"][data-ei="0"][data-si="${wi[0]}"]`); await p.click('#overlay [data-action="rpe-pick"][data-v="7"]'); expect(same(w, plan - 10, n), 'the set\'s own weight corrected while they were off: they come back at the corrected one', twW(w, 0));
    await p.change(`#w-0-${wi[0]}`, String(plan - 5)); expect(same(w, plan - 5, n), 'and still follow the set they carry', twW(w, 0)); }
  // Back at the plan's own number the sets are the plan's again, and a max lowered is no corrected reading: in both the correction sets the weight.
  const cutAt = async (v, rpe) => { const o = await open(), { w, p, wi, plan, n } = o; await p.change(`#w-0-${wi[0]}`, String(plan + v)); await short(p, wi[0], e0(w).sets[wi[0]].reps - 2); await p.click(`#overlay [data-action="rpe-pick"][data-v="${rpe}"]`); expect(e0(w).autoCut === n - 1, 'the fixture: the rest is cut', e0(w).autoCut); return o; }, rest = (w) => e0(w).sets.filter(x => x.kind === 'work' && !x.done);
  { const { w, p, wi, plan, n } = await cutAt(10, 10); await p.change(`#w-0-${wi[0]}`, String(plan)); await p.change(`#r-0-${wi[0]}`, String(e0(w).sets[wi[0]].reps)); await p.click(`#main button[data-action="rpe"][data-ei="0"][data-si="${wi[0]}"]`); await p.click('#overlay [data-action="rpe-pick"][data-v="9"]'); expect(rest(w).length === n - 1 && rest(w).every(x => !x.manualW && x.carriedFrom == null) && twW(w, 0)[1] === e0(w).target && e0(w).target < plan, 'corrected to the plan\'s weight and rated hard: the sets that come back take the aim', [twW(w, 0), e0(w).target]); }
  { const { w, p, wi, plan, n } = await open(); await p.change(`#w-0-${wi[0]}`, String(plan - 10)); await logSet(p, 0, wi[0], { rpe: 10 }); expect(e0(w).autoCut === n - 1, 'the fixture: under the floor, the rest is cut', e0(w).autoCut); await p.click('#tabbar [data-view="settings"]'); await p.change('#set-1rm-bench', '230'); await p.click('#tabbar [data-view="today"]'); expect(rest(w).length === n - 1 && rest(w).every(x => !x.manualW) && twW(w, 0)[1] === e0(w).target && twW(w, 0)[1] < plan - 10, 'a max lowered: they come back at the aim, not at the typed weight that was too hard', [twW(w, 0), e0(w).target]); }
  // Set 1 typed and done, set 2 short, unrated: sets 3 and 4 are off, both carried from set 1. What happens before set 2 is rated decides what they come back at.
  for (const [what, act, back] of [['a max changed meanwhile: a typed weight stays typed', async ({ p }) => { await p.click('#tabbar [data-view="settings"]'); await p.change('#set-1rm-bench', '265'); await p.click('#tabbar [data-view="today"]'); }, 10], ['another exercise cut meanwhile', async ({ w, p }) => { const e1 = cur(w).exercises[1], b = workIdx(e1); await p.change(`#r-1-${b[0]}`, '2'); await p.click(doneBtn(1, b[0])); await p.click('#overlay [data-action="rpe-pick"][data-v="10"]'); expect(cur(w).exercises[1].autoCut > 0, 'the fixture: the second exercise is cut too'); }, 10],
    ['the set they carried deleted: as any set that carries it, back to the plan', async ({ p, wi }) => { await p.click(`[data-action="edit-sets"][data-ei="0"]`); await p.click(`#main [data-action="del-set"][data-ei="0"][data-si="${wi[0]}"]`); await p.click(`[data-action="edit-sets"][data-ei="0"]`); }, 0]]) {
    const o = await open(), { w, p, wi, plan, n } = o; await p.change(`#w-0-${wi[0]}`, String(plan + 10)); await logSet(p, 0, wi[0], { rpe: 7 }); await p.change(`#r-0-${wi[1]}`, String(e0(w).sets[wi[1]].reps - 1)); await p.click(doneBtn(0, wi[1])); await p.click('#overlay [data-action="sheet-close"]'); expect(e0(w).autoCut === n - 2, 'the fixture: two sets off', e0(w).autoCut);
    await act(o); const at = e0(w).sets.findIndex(x => x.done && x.rpe == null); if (!p.$(`#main button[data-action="rpe"][data-ei="0"]`)) await p.click('#main [data-action="ex-fold"][data-ei="0"]'); await p.click(`#main button[data-action="rpe"][data-ei="0"][data-si="${at}"]`); await p.click('#overlay [data-action="rpe-pick"][data-v="8"]'); const left = e0(w).sets.filter(x => x.kind === 'work' && !x.done); expect(left.length === n - 2 && left.every(x => (back ? x.manualW && x.actualW === plan + back : !x.manualW)), what, left.map(x => [x.w, x.actualW, x.manualW])); }
  { const { w, p, wi, plan, n } = await open(); await short(p, wi[0], e0(w).sets[wi[0]].reps - 1); await p.click('#overlay [data-action="rpe-pick"][data-v="7"]'); expect(twW(w, 0).length === n && e0(w).sets.every(x => !x.manualW), 'the control: sets you typed nothing for come back as the plan\'s', twW(w, 0)); }
  { const { w, p, wi, plan, n } = await open(); await p.change(`#w-0-${wi[0]}`, String(plan + 10)); await short(p, wi[0], 1); await p.click('#overlay [data-action="rpe-pick"][data-v="10"]'); await p.click('[data-action="restore-sets"]'); expect(twW(w, 0).length === n && twW(w, 0)[1] < plan, 'the control: a real miss, then Restore: the corrected weight, not the one that was missed', twW(w, 0)); }
});
test('TW: deleting a session ends an open check-in, so the Undo it promises is there', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 1, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open();
  for (let i = 0; i < 2; i++) { await start(p, 'green'); await finish(p, 2); await w.advance(864e5); }
  await p.click('#tabbar [data-view="today"]'); await p.click('[data-action="checkin"]'); await p.click('[data-action="ci"][data-k="g:legs"][data-v="4"]');
  const before = canon(w.stored().sessions), id = w.stored().sessions.slice(-1)[0].id; await p.click('#tabbar [data-view="history"]'); await openRow(p, id); await p.click(`[data-action="delete-session"][data-id="${id}"]`); await p.click(`[data-action="delete-session"][data-id="${id}"][data-sure="1"]`);
  expect(w.stored().sessions.length === 1 && !!p.$('[data-action="undo"]'), 'the Undo is at the top of History, as the toast says'); await p.click('[data-action="undo"]'); expect(canon(w.stored().sessions) === before, 'and it brings the session back as it was');
});
test('UN: Undo takes the action\'s own log lines along, also when the action before it ended with the same line', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); const p = await w.tab('A').open(); await playDays(p, w, 3);
  const ids = w.stored().sessions.map(x => x.id), key = () => canon([w.stored().log, w.stored().lifts]), fix = async (id, r) => { await arEdit(p, id); for (const si of workIdx(cur(w).exercises[0])) { await p.change(`#r-0-${si}`, String(r)); const k = p.$('#overlay [data-action="check-keep"]'); if (k) await p.click(k); } await p.click('[data-action="edit-save"]'); };
  const del = async (id) => { await p.click('#tabbar [data-view="history"]'); await openRow(p, id); await p.click(`[data-action="delete-session"][data-id="${id}"]`); await p.click(`[data-action="delete-session"][data-id="${id}"][data-sure="1"]`); };
  await fix(ids[2], 7); const one = key(), n = w.stored().log.length; await fix(ids[0], 5); expect(w.stored().log.length > n && w.stored().log[0].msg === JSON.parse(one)[0][0].msg, 'the fixture: the second edit logged lines, the last one worded as the first edit\'s', w.stored().log.slice(0, 4)); await p.click('[data-action="undo"]'); expect(key() === one, 'the second edit undone: its lines are gone, the first one\'s stay', w.stored().log.slice(0, 5).map(l => l.msg));
  await del(ids[1]); const two = key(); await del(ids[0]); await p.click('[data-action="undo"]'); expect(key() === two, 'the same for two deletes', w.stored().log.slice(0, 5).map(l => l.msg));
  // A full log (200 lines) does not grow, so its length says nothing about how many lines are new.
  { const f = new World(); seed(f, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); let q = await f.tab('A').open(); await playDays(q, f, 3); q.unload(); const s = f.stored(); while (s.log.length < 200) s.log.push({ date: '2026-01-01', msg: 'old line ' + s.log.length }); s.updatedAt = f.now; f.local.set(KEY, JSON.stringify(s)); q = await f.tab('B').open(); const id = f.stored().sessions.map(x => x.id), note = async (i, t) => { await arEdit(q, i); const si = workIdx(cur(f).exercises[0])[0]; await q.change(`#r-0-${si}`, t); const k = q.$('#overlay [data-action="check-keep"]'); if (k) await q.click(k); await q.click('[data-action="edit-save"]'); };
    await note(id[2], '7'); const top = canon(f.stored().log.slice(0, 20)); expect(f.stored().log.length === 200, 'the fixture: the log is full', f.stored().log.length); await note(id[0], '5'); expect(canon(f.stored().log.slice(0, 20)) !== top, 'the fixture: the second edit logged lines'); await q.click('[data-action="undo"]'); expect(canon(f.stored().log.slice(0, 20)) === top, 'the log full: the same', f.stored().log.slice(0, 7).map(l => l.msg)); }
});
test('UN: Undo puts back the maxes as they were, also where the block\'s sessions read differently under this version', async () => {
  const w = new World(); seed(w, { blockIdx: 0, week: 2, dayIdx: 0, macroPos: 0 }); let p = await w.tab('A').open(); await playDays(p, w, 3); p.unload();
  const s = w.stored(); s.lifts.squat.oneRM += 7.5; s.lifts.squat.tm += 7.5; s.lifts.bench.est = 251; s.updatedAt = w.now; w.local.set(KEY, JSON.stringify(s)); p = await w.tab('B').open(); // as an older version read them
  const was = canon([w.stored().lifts, w.stored().program, w.stored().ratio]), id = w.stored().sessions[1].id; expect(w.stored().lifts.squat.oneRM === s.lifts.squat.oneRM, 'the fixture is kept');
  await arEdit(p, id); await p.change('#sess-notes', 'knee fine'); await p.click('[data-action="edit-save"]'); await p.click('[data-action="undo"]'); expect(canon([w.stored().lifts, w.stored().program, w.stored().ratio]) === was && !w.stored().sessions[1].notes, 'a note edited and undone moves no max', w.stored().lifts.squat);
  await p.click('#tabbar [data-view="history"]'); await openRow(p, id); await p.click(`[data-action="delete-session"][data-id="${id}"]`); await p.click(`[data-action="delete-session"][data-id="${id}"][data-sure="1"]`); await p.click('[data-action="undo"]'); expect(canon([w.stored().lifts, w.stored().program, w.stored().ratio]) === was && w.stored().sessions.length === 3, 'nor does a delete undone', w.stored().lifts.squat);
});
test('UN: a skipped test day stays in its test week on the volume card, and the longest Eating line is kept whole', async () => {
  const w = new World(); seed(w, { blockIdx: 2, week: 3, dayIdx: 0, macroPos: 4, mesoCount: 4 }); const p = await w.tab('A').open(); await start(p, 'green'); for (const si of workIdx(cur(w).exercises[1])) await logSet(p, 1, si, { rpe: 7 }); await finish(p, 2); await w.advance(864e5); await skipDay(p); await w.advance(864e5); await start(p, 'green'); for (const si of workIdx(cur(w).exercises[1])) await logSet(p, 1, si, { rpe: 7 }); await finish(p, 2);
  expect(w.stored().sessions.map(x => !!x.isTest).join() === 'true,true,true', 'the skipped day is marked as the test week\'s'); await p.click('#tabbar [data-view="history"]'); expect(/2 of 4 sessions/.test(p.$('#vol-card').textContent) && !/1 of 2/.test(p.$('#vol-card').textContent), 'one test week, two of its four sessions done', p.$('#vol-card').textContent.replace(/\s+/g, ' ').slice(0, 400));
  const st = E.sanitizeState({ log: [{ date: '2026-12-30', msg: 'x'.repeat(344) }, { date: '2026-12-30', msg: 'y'.repeat(900) }] }); expect(st.log[0].msg.length === 344 && st.log[1].msg.length === 400, 'a log line of 344 characters survives a reload; the limit holds', st.log.map(l => l.msg.length));
});
process.on('unhandledRejection', (e) => { fails++; checks++; console.log('FAIL', current + ': unhandled rejection', e && e.stack); });
// A test whose promise never settles empties the event loop: node then exits 0 with the later tests never run (C1P5-04).
let finished = false;
// A rejection nobody handled can arrive after the summary line: the exit code still says the run failed (C1P14-01).
process.on('exit', () => { if (!finished) { console.log(`FAIL the run stopped inside "${current}": it never settled, and the tests after it did not run`); process.exitCode = 1; } else if (fails) process.exitCode = 1; });
(async () => {
  let ran = 0;
  for (const t of TESTS) {
    if (process.env.ONLY && !t.name.includes(process.env.ONLY)) continue;
    current = t.name; WORLDS = []; ran++;
    try { await t.fn(); } catch (e) { fails++; checks++; console.log('FAIL', t.name + ': threw', e && e.stack); }
    const errs = []; for (const w of WORLDS) for (const pg of w.pages) { for (const x of pg.errors) errs.push(`${pg.name}: ${x && x.stack ? x.stack.split('\n').slice(0, 3).join(' | ') : x}`); }
    expect(!errs.length, 'no uncaught error in the app', errs);
  }
  if (process.env.ONLY && !ran) { fails++; checks++; console.log(`FAIL ONLY=${process.env.ONLY} matches no test's name: nothing ran (C1P14-02)`); }
  finished = true;
  console.log(`${checks} checks, ${fails} failures`);
  process.exitCode = fails ? 1 : 0;
})();
